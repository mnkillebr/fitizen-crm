import { z } from "zod"

import {
  buildProgramBlueprint,
  scheduleCardioDates,
  scheduleSessionDates,
  type BlueprintSession,
  type BlueprintSlot,
  type PlaneBias,
} from "~/lib/program-blueprint"
import type { GenerateProgressHandler } from "~/lib/program-generate-progress"
import {
  isCanonicalWeek,
  recurrenceVariant,
  slotCacheKey,
} from "~/lib/program-recurrence"
import {
  SPORT_TAG_HINTS,
  type ProgramQuestionnaire,
  type ProgramSport,
} from "~/lib/program-questionnaire"
import type { WorkoutBuilderPayload } from "~/lib/workout-builder"
import type { ExerciseSelect } from "../../models/exercise.server"
import {
  createDraftTrainingProgram,
  getPriorProgramExerciseIds,
  getPriorProgramPeakRpe,
  type ProgramDraftPayload,
  type ProgramDraftSession,
} from "../../models/training-program.server"
import type { ExercisePlaneOfMotionValue } from "../../db/schema"

type Candidate = {
  id: string
  name: string
  planeOfMotion: ExercisePlaneOfMotionValue
  movementRole: string
  movementPattern: string
  muscleGroup: string
  tags: string[]
  isBaseline: boolean
  score: number
}

const slotPickSchema = z.object({
  exerciseIds: z.array(z.string().uuid()).min(1),
})

function formatDateInput(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function planesForBias(bias: PlaneBias): ExercisePlaneOfMotionValue[] {
  return bias === "linear"
    ? ["sagittal", "frontal", "transverse"]
    : ["frontal", "transverse", "sagittal"]
}

function scoreExercise(
  exercise: ExerciseSelect,
  slot: BlueprintSlot,
  planeBias: PlaneBias,
  questionnaire: ProgramQuestionnaire
): number {
  let score = 0

  if (exercise.movementRole === slot.role) score += 40
  else return -100

  if (slot.patterns.includes(exercise.movementPattern)) score += 30

  const preferredPlanes = planesForBias(planeBias)
  const planeRank = preferredPlanes.indexOf(exercise.planeOfMotion)
  if (planeBias === "linear") {
    score += planeRank === 0 ? 20 : planeRank === 1 ? 5 : 0
  } else {
    score += planeRank === 0 || planeRank === 1 ? 20 : 5
  }

  const sport = questionnaire.sport as ProgramSport
  const sportTags = SPORT_TAG_HINTS[sport] ?? []
  for (const tag of sportTags) {
    if (exercise.tags?.includes(tag)) score += 8
  }

  if (exercise.isBaseline && questionnaire.experienceBand === "returning") {
    score += 5
  }

  if (slot.excludeExerciseIds.includes(exercise.id)) {
    score -= 1000
  }

  return score
}

export function buildCandidatePool(
  exercises: ExerciseSelect[],
  slot: BlueprintSlot,
  planeBias: PlaneBias,
  questionnaire: ProgramQuestionnaire,
  limit = 25
): Candidate[] {
  const scored = exercises
    .map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      planeOfMotion: exercise.planeOfMotion,
      movementRole: exercise.movementRole,
      movementPattern: exercise.movementPattern,
      muscleGroup: exercise.muscleGroup,
      tags: exercise.tags ?? [],
      isBaseline: exercise.isBaseline,
      score: scoreExercise(exercise, slot, planeBias, questionnaire),
    }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)

  // If exclusion wiped the pool, relax exclusion but keep role/pattern filter
  if (scored.length === 0 && slot.excludeExerciseIds.length) {
    const relaxedSlot = { ...slot, excludeExerciseIds: [] }
    return buildCandidatePool(
      exercises,
      relaxedSlot,
      planeBias,
      questionnaire,
      limit
    )
  }

  return scored.slice(0, limit)
}

function pickDeterministic(
  candidates: Candidate[],
  count: number,
  usedIds: Set<string>
): string[] {
  const picks: string[] = []
  for (const candidate of candidates) {
    if (usedIds.has(candidate.id)) continue
    picks.push(candidate.id)
    usedIds.add(candidate.id)
    if (picks.length >= count) break
  }

  // Fill remaining if catalog is thin
  if (picks.length < count) {
    for (const candidate of candidates) {
      if (picks.includes(candidate.id)) continue
      picks.push(candidate.id)
      if (picks.length >= count) break
    }
  }

  return picks
}

/** Groq model used for constrained exercise ID selection. */
const GROQ_SELECTION_MODEL = "openai/gpt-oss-120b"

type PickResult = {
  exerciseIds: string[]
  method: "llm" | "deterministic"
}

async function pickWithOptionalLlm(
  candidates: Candidate[],
  count: number,
  usedIds: Set<string>,
  context: { sessionTitle: string; role: string; planeBias: PlaneBias }
): Promise<PickResult> {
  const available = candidates.filter((c) => !usedIds.has(c.id))
  const pool = available.length ? available : candidates

  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey || pool.length === 0) {
    return {
      exerciseIds: pickDeterministic(pool, count, usedIds),
      method: "deterministic",
    }
  }

  try {
    const { generateText, Output } = await import("ai")
    const { groq } = await import("@ai-sdk/groq")

    const result = await generateText({
      model: groq(GROQ_SELECTION_MODEL),
      output: Output.object({ schema: slotPickSchema }),
      prompt: `You are a strength coach selecting exercises for a session.
Session: ${context.sessionTitle}
Block role: ${context.role}
Plane bias: ${context.planeBias} (linear = favor sagittal; multi = favor frontal/transverse)
Pick exactly ${count} exercise IDs from this candidate list. Prefer variety and match the plane bias.
Return only IDs from the list.

Candidates:
${pool
  .slice(0, 25)
  .map(
    (c) =>
      `- ${c.id} | ${c.name} | plane=${c.planeOfMotion} | pattern=${c.movementPattern} | tags=${c.tags.join(",")}`
  )
  .join("\n")}`,
    })

    const allowed = new Set(pool.map((c) => c.id))
    const chosen = (result.output?.exerciseIds ?? []).filter((id) =>
      allowed.has(id)
    )
    for (const id of chosen) usedIds.add(id)

    if (chosen.length >= count) {
      return {
        exerciseIds: chosen.slice(0, count),
        method: "llm",
      }
    }

    const filled = [
      ...chosen,
      ...pickDeterministic(
        pool.filter((c) => !chosen.includes(c.id)),
        count - chosen.length,
        usedIds
      ),
    ]
    return {
      exerciseIds: filled.slice(0, count),
      method: chosen.length > 0 ? "llm" : "deterministic",
    }
  } catch {
    return {
      exerciseIds: pickDeterministic(pool, count, usedIds),
      method: "deterministic",
    }
  }
}

type SlotPick = {
  slot: BlueprintSlot
  exerciseIds: string[]
}

function buildStrengthPayload(
  session: BlueprintSession,
  picks: SlotPick[],
  targetRpe: number
): WorkoutBuilderPayload {
  const blocks: WorkoutBuilderPayload["blocks"] = []
  let orderIndex = 0

  const prepPicks = picks.filter((p) => p.slot.role === "prep" && !p.slot.groupId)
  const prepIds = prepPicks.flatMap((p) => p.exerciseIds)
  if (prepIds.length) {
    blocks.push({
      blockType: "circuit",
      orderIndex: orderIndex++,
      name: "Movement prep",
      rounds: 1,
      restBetweenRoundsSeconds: 30,
      exercises: prepIds.map((exerciseId, i) => ({
        exerciseId,
        orderIndex: i,
        prescriptionMode: "time" as const,
        targetDurationSeconds: 45,
        targetRpe: Math.max(4, targetRpe - 2),
        restAfterSeconds: 15,
      })),
    })
  }

  const powerPicks = picks.filter((p) => p.slot.role === "power")
  const powerIds = powerPicks.flatMap((p) => p.exerciseIds)
  if (powerIds.length) {
    blocks.push({
      blockType: "circuit",
      orderIndex: orderIndex++,
      name: "Power / Agility",
      rounds: 2,
      restBetweenRoundsSeconds: 45,
      exercises: powerIds.map((exerciseId, i) => ({
        exerciseId,
        orderIndex: i,
        prescriptionMode: "reps" as const,
        targetReps: 5,
        targetRpe: Math.max(5, targetRpe - 1),
        restAfterSeconds: 30,
      })),
    })
  }

  const rounds = session.strengthRounds
  const grouped = new Map<string, SlotPick[]>()
  const ungroupedStrength: SlotPick[] = []

  for (const pick of picks) {
    if (pick.slot.role !== "strength" && !pick.slot.groupId) continue
    if (pick.slot.role === "prep" && !pick.slot.groupId) continue
    if (pick.slot.role === "power") continue

    if (pick.slot.groupId) {
      const list = grouped.get(pick.slot.groupId) ?? []
      list.push(pick)
      grouped.set(pick.slot.groupId, list)
    } else if (pick.slot.role === "strength") {
      ungroupedStrength.push(pick)
    }
  }

  for (const groupPicks of grouped.values()) {
    const first = groupPicks[0]?.slot
    const name = first?.groupLabel ?? "Resistance"
    const exercises = groupPicks.flatMap((pick, pickIndex) =>
      pick.exerciseIds.map((exerciseId, i) => {
        const isStretch = Boolean(pick.slot.isStretch)
        return {
          exerciseId,
          orderIndex: pickIndex + i,
          prescriptionMode: (isStretch ? "time" : "reps") as "time" | "reps",
          ...(isStretch
            ? { targetDurationSeconds: 30 }
            : { targetReps: 8 }),
          targetRpe: isStretch ? Math.max(3, targetRpe - 3) : targetRpe,
          restAfterSeconds: isStretch ? 0 : 45,
        }
      })
    )

    if (!exercises.length) continue

    blocks.push({
      blockType: "circuit",
      orderIndex: orderIndex++,
      name,
      rounds,
      restBetweenRoundsSeconds: first?.groupType === "pair" ? 75 : 90,
      exercises,
    })
  }

  const legacyIds = ungroupedStrength.flatMap((p) => p.exerciseIds)
  if (legacyIds.length) {
    blocks.push({
      blockType: "circuit",
      orderIndex: orderIndex++,
      name: "Resistance",
      rounds,
      restBetweenRoundsSeconds: 90,
      exercises: legacyIds.map((exerciseId, i) => ({
        exerciseId,
        orderIndex: i,
        prescriptionMode: "reps" as const,
        targetReps: 8,
        targetRpe,
        restAfterSeconds: 45,
      })),
    })
  }

  return {
    title: session.title,
    style: "strength_circuit",
    notes: `${session.theme} · ${session.planeBias} plane focus · ~${session.sessionMinutes} min`,
    blocks,
  }
}

function buildCardioPayload(
  title: string,
  minutes: number,
  cardioExerciseId: string | null
): WorkoutBuilderPayload {
  const exercises = cardioExerciseId
    ? [
        {
          exerciseId: cardioExerciseId,
          orderIndex: 0,
          prescriptionMode: "time" as const,
          targetDurationSeconds: minutes * 60,
          targetRpe: 5,
        },
      ]
    : []

  return {
    title,
    style: "cardio",
    notes: `Complete ${minutes} minutes of Zone 2 cardio this week (split as needed).`,
    blocks: [
      {
        blockType: "segment",
        orderIndex: 0,
        name: "Weekly cardio",
        targetDurationSeconds: minutes * 60,
        targetIntensity: "Zone 2",
        exercises,
      },
    ],
  }
}

export async function generateProgramDraft(input: {
  coachId: string
  memberId: string
  questionnaire: ProgramQuestionnaire
  exercises: ExerciseSelect[]
  onProgress?: GenerateProgressHandler
}): Promise<{ programId: string; draft: ProgramDraftPayload }> {
  const { questionnaire, exercises, onProgress } = input
  const emit = async (
    event: Parameters<NonNullable<GenerateProgressHandler>>[0]
  ) => {
    await onProgress?.(event)
  }

  const exerciseNameById = new Map(
    exercises.map((exercise) => [exercise.id, exercise.name])
  )

  await emit({
    type: "step",
    id: "prepare",
    title: "Preparing program preferences",
    status: "running",
  })

  let excludeExerciseIds: string[] = []
  let startingRpeOverride: number | undefined

  if (
    questionnaire.generationMode === "continue" &&
    questionnaire.priorProgramId
  ) {
    excludeExerciseIds = await getPriorProgramExerciseIds(
      questionnaire.priorProgramId
    )
    const peak = await getPriorProgramPeakRpe(questionnaire.priorProgramId)
    if (peak != null) {
      startingRpeOverride = Math.max(6, peak - 1)
    }
  }

  await emit({
    type: "step",
    id: "prepare",
    title: "Prepared program preferences",
    status: "done",
    description:
      excludeExerciseIds.length > 0
        ? `${excludeExerciseIds.length} prior exercises excluded`
        : undefined,
  })

  await emit({
    type: "step",
    id: "blueprint",
    title: "Building 4-week blueprint",
    status: "running",
  })

  const blueprint = buildProgramBlueprint({
    questionnaire,
    excludeExerciseIds,
    startingRpeOverride,
  })

  await emit({
    type: "step",
    id: "blueprint",
    title: "Built 4-week blueprint",
    status: "done",
    description: `${blueprint.sessions.length} sessions`,
  })

  const sessionDates = scheduleSessionDates(
    questionnaire.startDate,
    questionnaire.preferredWeekdays,
    questionnaire.frequency,
    blueprint.weeks
  )
  const cardioDates = scheduleCardioDates(
    questionnaire.startDate,
    blueprint.weeks
  )

  const cardioCandidates = exercises.filter((e) => e.movementRole === "cardio")
  const cardioExerciseId = cardioCandidates[0]?.id ?? null

  const cadence = questionnaire.recurrenceCadence
  const draftSessions: ProgramDraftSession[] = []
  /** Cache of slot exercise IDs keyed by variant:dayIndex:slotIndex */
  const pickCache = new Map<string, string[]>()

  await emit({
    type: "step",
    id: "select",
    title: `Selecting exercises (${cadence} recurrence)`,
    status: "running",
    description: `0 / ${blueprint.sessions.length}`,
  })

  for (let i = 0; i < blueprint.sessions.length; i += 1) {
    const session = blueprint.sessions[i]
    const sessionId = `session-${session.weekIndex}-${session.dayIndex}`
    const workoutDate = sessionDates[i] ?? sessionDates[sessionDates.length - 1]
    const variant = recurrenceVariant(cadence, session.weekIndex)
    const canonical = isCanonicalWeek(cadence, session.weekIndex)
    const usedInSession = new Set<string>()
    const slotPicks: SlotPick[] = []

    await emit({
      type: "step",
      id: sessionId,
      parentId: "select",
      title: canonical
        ? `Building ${session.title}`
        : `Locking ${session.title} from variant ${variant === 0 ? "A" : "B"}`,
      status: "running",
      description: session.planeBias,
    })

    if (canonical) {
      for (let slotIndex = 0; slotIndex < session.slots.length; slotIndex += 1) {
        const slot = session.slots[slotIndex]
        const slotLabel = slot.label ?? slot.role
        const slotId = `${sessionId}-slot-${slotIndex}`
        const pool = buildCandidatePool(
          exercises,
          slot,
          session.planeBias,
          questionnaire
        )

        await emit({
          type: "step",
          id: slotId,
          parentId: sessionId,
          title: `Selecting ${slotLabel}`,
          status: "running",
          description: `${pool.length} candidates`,
        })

        const { exerciseIds, method } = await pickWithOptionalLlm(
          pool,
          slot.slotCount,
          usedInSession,
          {
            sessionTitle: session.title,
            role: slotLabel,
            planeBias: session.planeBias,
          }
        )

        const names = exerciseIds
          .map((id) => exerciseNameById.get(id) ?? "Exercise")
          .join(", ")

        await emit({
          type: "step",
          id: slotId,
          parentId: sessionId,
          title:
            method === "llm"
              ? `Chose ${slotLabel} with LLM`
              : `Chose ${slotLabel} from catalog`,
          status: "done",
          description: method === "llm" ? "LLM" : "catalog",
          detail: names,
        })

        pickCache.set(
          slotCacheKey(variant, session.dayIndex, slotIndex),
          exerciseIds
        )
        slotPicks.push({ slot, exerciseIds })
      }
    } else {
      const sourceWeek = variant === 0 ? 1 : 2
      for (let slotIndex = 0; slotIndex < session.slots.length; slotIndex += 1) {
        const key = slotCacheKey(variant, session.dayIndex, slotIndex)
        const exerciseIds = pickCache.get(key) ?? []
        slotPicks.push({ slot: session.slots[slotIndex], exerciseIds })
      }

      await emit({
        type: "step",
        id: `${sessionId}-lock`,
        parentId: sessionId,
        title: `Locked ${session.title} from W${sourceWeek} (${cadence})`,
        status: "done",
        description: `${slotPicks.length} slots`,
      })
    }

    draftSessions.push({
      weekIndex: session.weekIndex,
      dayIndex: session.dayIndex,
      workoutDate: formatDateInput(workoutDate),
      title: session.title,
      theme: session.theme,
      planeBias: session.planeBias,
      kind: "strength",
      payload: buildStrengthPayload(session, slotPicks, session.targetRpe),
    })

    await emit({
      type: "step",
      id: sessionId,
      parentId: "select",
      title: canonical
        ? `Built ${session.title}`
        : `Mirrored ${session.title}`,
      status: "done",
      description: `${slotPicks.length} slots`,
    })

    await emit({
      type: "step",
      id: "select",
      title: `Selecting exercises (${cadence} recurrence)`,
      status: "running",
      description: `${i + 1} / ${blueprint.sessions.length}`,
    })
  }

  await emit({
    type: "step",
    id: "select",
    title: "Selected exercises for all sessions",
    status: "done",
    description: `${blueprint.sessions.length} sessions`,
  })

  for (let i = 0; i < blueprint.cardioWeeks.length; i += 1) {
    const cardio = blueprint.cardioWeeks[i]
    const workoutDate = cardioDates[i] ?? cardioDates[cardioDates.length - 1]
    draftSessions.push({
      weekIndex: cardio.weekIndex,
      dayIndex: 99,
      workoutDate: formatDateInput(workoutDate),
      title: cardio.title,
      theme: "cardio",
      planeBias: "linear",
      kind: "cardio",
      payload: buildCardioPayload(
        cardio.title,
        cardio.targetMinutes,
        cardioExerciseId
      ),
    })
  }

  draftSessions.sort((a, b) => a.workoutDate.localeCompare(b.workoutDate))

  const draft: ProgramDraftPayload = { sessions: draftSessions }

  await emit({
    type: "step",
    id: "save",
    title: "Saving draft program",
    status: "running",
  })

  const program = await createDraftTrainingProgram({
    coachId: input.coachId,
    memberId: input.memberId,
    startDate: new Date(`${questionnaire.startDate}T12:00:00`),
    generationMode: questionnaire.generationMode,
    priorProgramId: questionnaire.priorProgramId,
    questionnaire,
    draftPayload: draft,
  })

  await emit({
    type: "step",
    id: "save",
    title: "Saved draft program",
    status: "done",
  })

  return { programId: program.id, draft }
}
