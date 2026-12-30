import {
  buildProgramBlueprint,
  scheduleCardioDates,
  scheduleSessionDates,
  type BlueprintSession,
  type BlueprintSlot,
  type PlaneBias,
} from "~/lib/program-blueprint"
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
import type { ProgressionTrackWithEntries } from "../../models/progression-track.server"
import {
  createDraftTrainingProgram,
  getPriorProgramPeakRpe,
  type ProgramDraftPayload,
  type ProgramDraftSession,
} from "../../models/training-program.server"
import {
  applyPreferredTrackOverrides,
  pickRungForLevel,
} from "~/lib/program-track-selection"
import type {
  ExercisePlaneOfMotionValue,
  TrainingExperienceBandValue,
} from "../../db/schema"

const EXPERIENCE_BAND_RANK: Record<TrainingExperienceBandValue, number> = {
  beginner: 0,
  returning: 1,
  intermediate: 2,
  advanced: 3,
}

const BEGINNER_TEMPO = "3-1-1"
const BEGINNER_QUALITY_CUE = "Stop 2-3 reps before form breaks."

function isBeginnerBand(band: TrainingExperienceBandValue): boolean {
  return band === "beginner"
}

function targetLevelForTrack(
  trackId: string,
  questionnaire: ProgramQuestionnaire
): number {
  return questionnaire.trackLevels?.[trackId] ?? 0
}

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
  limit = 25,
  tracks: ProgressionTrackWithEntries[] = []
): Candidate[] {
  const exerciseById = new Map(exercises.map((e) => [e.id, e]))
  const preferredTrackIds = new Set(questionnaire.preferredTrackIds ?? [])
  const clientBandRank = EXPERIENCE_BAND_RANK[questionnaire.experienceBand]
  const pinnedTrack = slot.preferredTrackId
    ? tracks.find((track) => track.id === slot.preferredTrackId)
    : undefined

  const bestByExerciseId = new Map<string, Candidate>()

  const considerTrack = (
    track: ProgressionTrackWithEntries,
    pinBoost: number
  ) => {
    if (!slot.patterns.includes(track.movementPattern) && pinBoost === 0) {
      return
    }
    const isPreferred = preferredTrackIds.has(track.id)
    const trackBandRank = EXPERIENCE_BAND_RANK[track.minExperienceBand]
    if (!isPreferred && pinBoost === 0 && trackBandRank > clientBandRank) {
      return
    }

    const targetLevel = targetLevelForTrack(track.id, questionnaire)
    const rung = pickRungForLevel(track.entries, targetLevel)
    if (!rung) return

    const exercise = exerciseById.get(rung.exerciseId)
    if (!exercise) return

    const scoringSlot =
      pinBoost > 0
        ? { ...slot, patterns: [track.movementPattern] }
        : slot
    const baseScore = scoreExercise(exercise, scoringSlot, planeBias, questionnaire)
    if (baseScore <= 0 && pinBoost === 0) return

    const nearbyBonus = Math.max(0, 20 - Math.abs(rung.level - targetLevel))
    const score =
      Math.max(baseScore, 1) + 50 + nearbyBonus + pinBoost + (isPreferred ? 40 : 0)
    const existing = bestByExerciseId.get(exercise.id)
    if (!existing || score > existing.score) {
      bestByExerciseId.set(exercise.id, {
        id: exercise.id,
        name: exercise.name,
        planeOfMotion: exercise.planeOfMotion,
        movementRole: exercise.movementRole,
        movementPattern: exercise.movementPattern,
        muscleGroup: exercise.muscleGroup,
        tags: exercise.tags ?? [],
        isBaseline: exercise.isBaseline,
        score,
      })
    }
  }

  if (pinnedTrack) {
    considerTrack(pinnedTrack, 400)
    const nearby = [...pinnedTrack.entries].sort(
      (a, b) =>
        Math.abs(a.level - targetLevelForTrack(pinnedTrack.id, questionnaire)) -
        Math.abs(b.level - targetLevelForTrack(pinnedTrack.id, questionnaire))
    )
    for (const entry of nearby) {
      const exercise = exerciseById.get(entry.exerciseId)
      if (!exercise || bestByExerciseId.has(exercise.id)) continue
      bestByExerciseId.set(exercise.id, {
        id: exercise.id,
        name: exercise.name,
        planeOfMotion: exercise.planeOfMotion,
        movementRole: exercise.movementRole,
        movementPattern: exercise.movementPattern,
        muscleGroup: exercise.muscleGroup,
        tags: exercise.tags ?? [],
        isBaseline: exercise.isBaseline,
        score:
          300 -
          Math.abs(
            entry.level - targetLevelForTrack(pinnedTrack.id, questionnaire)
          ),
      })
    }
  }

  for (const track of tracks) {
    if (pinnedTrack && track.id === pinnedTrack.id) continue
    considerTrack(track, 0)
  }

  // Fallback: supplement from un-tracked catalog exercises when track rungs don't fill the slot
  if (bestByExerciseId.size < slot.slotCount) {
    for (const exercise of exercises) {
      if (bestByExerciseId.has(exercise.id)) continue
      const score = scoreExercise(exercise, slot, planeBias, questionnaire)
      if (score <= 0) continue
      bestByExerciseId.set(exercise.id, {
        id: exercise.id,
        name: exercise.name,
        planeOfMotion: exercise.planeOfMotion,
        movementRole: exercise.movementRole,
        movementPattern: exercise.movementPattern,
        muscleGroup: exercise.muscleGroup,
        tags: exercise.tags ?? [],
        isBaseline: exercise.isBaseline,
        score,
      })
    }
  }

  const scored = [...bestByExerciseId.values()].sort((a, b) => b.score - a.score)

  // If exclusion wiped the pool, relax exclusion but keep role/pattern filter
  if (scored.length === 0 && slot.excludeExerciseIds.length) {
    const relaxedSlot = { ...slot, excludeExerciseIds: [] }
    return buildCandidatePool(
      exercises,
      relaxedSlot,
      planeBias,
      questionnaire,
      limit,
      tracks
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

type SlotPick = {
  slot: BlueprintSlot
  exerciseIds: string[]
}

function buildStrengthPayload(
  session: BlueprintSession,
  picks: SlotPick[],
  targetRpe: number,
  beginner: boolean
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
        ...(beginner
          ? { cues: BEGINNER_QUALITY_CUE }
          : { targetRpe: Math.max(4, targetRpe - 2) }),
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
        ...(beginner
          ? { tempo: BEGINNER_TEMPO, cues: BEGINNER_QUALITY_CUE }
          : { targetRpe: Math.max(5, targetRpe - 1) }),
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
          ...(beginner
            ? isStretch
              ? { cues: BEGINNER_QUALITY_CUE }
              : { tempo: BEGINNER_TEMPO, cues: BEGINNER_QUALITY_CUE }
            : {
                targetRpe: isStretch ? Math.max(3, targetRpe - 3) : targetRpe,
              }),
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
        ...(beginner
          ? { tempo: BEGINNER_TEMPO, cues: BEGINNER_QUALITY_CUE }
          : { targetRpe }),
        restAfterSeconds: 45,
      })),
    })
  }

  return {
    title: session.title,
    style: "strength_circuit",
    notes: beginner
      ? `${session.theme} · ${session.planeBias} plane focus · ~${session.sessionMinutes} min · ${BEGINNER_QUALITY_CUE}`
      : `${session.theme} · ${session.planeBias} plane focus · ~${session.sessionMinutes} min`,
    blocks,
  }
}

function buildCardioPayload(
  title: string,
  minutes: number,
  cardioExerciseId: string | null,
  beginner: boolean
): WorkoutBuilderPayload {
  const exercises = cardioExerciseId
    ? [
        {
          exerciseId: cardioExerciseId,
          orderIndex: 0,
          prescriptionMode: "time" as const,
          targetDurationSeconds: minutes * 60,
          ...(beginner
            ? { cues: "Conversational pace; form stays easy to control." }
            : { targetRpe: 5 }),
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
  tracks?: ProgressionTrackWithEntries[]
}): Promise<{ programId: string; draft: ProgramDraftPayload }> {
  const { questionnaire, exercises, tracks = [] } = input

  const excludeExerciseIds: string[] = []
  let startingRpeOverride: number | undefined
  const beginner = isBeginnerBand(questionnaire.experienceBand)

  if (
    questionnaire.generationMode === "continue" &&
    questionnaire.priorProgramId &&
    !beginner
  ) {
    const peak = await getPriorProgramPeakRpe(questionnaire.priorProgramId)
    if (peak != null) {
      startingRpeOverride = Math.max(6, peak - 1)
    }
  }

  const preferredTracks = tracks.filter((track) =>
    (questionnaire.preferredTrackIds ?? []).includes(track.id)
  )
  const blueprint = buildProgramBlueprint({
    questionnaire,
    excludeExerciseIds,
    startingRpeOverride,
  })
  for (const session of blueprint.sessions) {
    session.slots = applyPreferredTrackOverrides(session.slots, preferredTracks)
  }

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

  for (let i = 0; i < blueprint.sessions.length; i += 1) {
    const session = blueprint.sessions[i]
    const workoutDate = sessionDates[i] ?? sessionDates[sessionDates.length - 1]
    const variant = recurrenceVariant(cadence, session.weekIndex)
    const canonical = isCanonicalWeek(cadence, session.weekIndex)
    const usedInSession = new Set<string>()
    const slotPicks: SlotPick[] = []

    if (canonical) {
      for (let slotIndex = 0; slotIndex < session.slots.length; slotIndex += 1) {
        const slot = session.slots[slotIndex]
        const pool = buildCandidatePool(
          exercises,
          slot,
          session.planeBias,
          questionnaire,
          25,
          tracks
        )

        const exerciseIds = pickDeterministic(
          pool,
          slot.slotCount,
          usedInSession
        )

        pickCache.set(
          slotCacheKey(variant, session.dayIndex, slotIndex),
          exerciseIds
        )
        slotPicks.push({ slot, exerciseIds })
      }
    } else {
      for (let slotIndex = 0; slotIndex < session.slots.length; slotIndex += 1) {
        const key = slotCacheKey(variant, session.dayIndex, slotIndex)
        const exerciseIds = pickCache.get(key) ?? []
        slotPicks.push({ slot: session.slots[slotIndex], exerciseIds })
      }
    }

    draftSessions.push({
      weekIndex: session.weekIndex,
      dayIndex: session.dayIndex,
      workoutDate: formatDateInput(workoutDate),
      title: session.title,
      theme: session.theme,
      planeBias: session.planeBias,
      kind: "strength",
      payload: buildStrengthPayload(
        session,
        slotPicks,
        session.targetRpe,
        beginner
      ),
    })
  }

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
        cardioExerciseId,
        beginner
      ),
    })
  }

  draftSessions.sort((a, b) => a.workoutDate.localeCompare(b.workoutDate))

  const draft: ProgramDraftPayload = { sessions: draftSessions }

  const program = await createDraftTrainingProgram({
    coachId: input.coachId,
    memberId: input.memberId,
    startDate: new Date(`${questionnaire.startDate}T12:00:00`),
    generationMode: questionnaire.generationMode,
    priorProgramId: questionnaire.priorProgramId,
    questionnaire,
    draftPayload: draft,
  })

  return { programId: program.id, draft }
}
