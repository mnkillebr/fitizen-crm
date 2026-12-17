import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm"

import {
  addMinutesToDate,
  formatDateInputInTimeZone,
  zonedDateTimeToUtc,
} from "../app/lib/calendar-time"
import { getServerTimeZone } from "../app/lib/training-week"
import db from "../db"
import type { ProgramQuestionnaire } from "../app/lib/program-questionnaire"
import type { WorkoutBuilderPayload } from "../app/lib/workout-builder"
import {
  CalendarSession,
  MemberTrainingPrefs,
  TrainingProgram,
  TrainingProgramWorkout,
  Workout,
  WorkoutBlock,
  WorkoutBlockExercise,
  type ProgramRecurrenceCadenceValue,
  type TrainingExperienceBandValue,
  type TrainingProgramGenerationModeValue,
  type TrainingProgramStatusValue,
} from "../db/schema"

const PROGRAM_SESSION_START_TIME = "09:00"

export type MemberTrainingPrefsSelect = typeof MemberTrainingPrefs.$inferSelect
export type TrainingProgramSelect = typeof TrainingProgram.$inferSelect

export type ProgramDraftSession = {
  weekIndex: number
  dayIndex: number
  workoutDate: string
  title: string
  theme: string
  planeBias: string
  kind: "strength" | "cardio"
  payload: WorkoutBuilderPayload
}

export type ProgramDraftPayload = {
  sessions: ProgramDraftSession[]
}

export type UpsertTrainingPrefsInput = {
  frequency: number
  sessionMinutes: number
  splitKey: string
  sport: string | null
  recurrenceCadence: ProgramRecurrenceCadenceValue
  weeklyCardioMinutes: number
  experienceBand: TrainingExperienceBandValue
  preferredWeekdays: number[]
}

export async function getMemberTrainingPrefs(memberId: string) {
  const rows = await db
    .select()
    .from(MemberTrainingPrefs)
    .where(eq(MemberTrainingPrefs.memberId, memberId))
    .limit(1)
  return rows[0] ?? null
}

export async function upsertMemberTrainingPrefs(
  memberId: string,
  input: UpsertTrainingPrefsInput
) {
  const existing = await getMemberTrainingPrefs(memberId)
  const now = new Date()

  if (existing) {
    const [updated] = await db
      .update(MemberTrainingPrefs)
      .set({
        ...input,
        updatedAt: now,
      })
      .where(eq(MemberTrainingPrefs.id, existing.id))
      .returning()
    return updated
  }

  const [created] = await db
    .insert(MemberTrainingPrefs)
    .values({
      memberId,
      ...input,
      updatedAt: now,
    })
    .returning()
  return created
}

export async function getLatestTrainingProgram(
  coachId: string,
  memberId: string,
  statuses?: TrainingProgramStatusValue[]
) {
  const conditions = [
    eq(TrainingProgram.coachId, coachId),
    eq(TrainingProgram.memberId, memberId),
  ]
  if (statuses?.length) {
    conditions.push(inArray(TrainingProgram.status, statuses))
  }

  const rows = await db
    .select()
    .from(TrainingProgram)
    .where(and(...conditions))
    .orderBy(desc(TrainingProgram.startDate), desc(TrainingProgram.createdAt))
    .limit(1)

  return rows[0] ?? null
}

export async function getTrainingProgramById(
  coachId: string,
  programId: string
) {
  const rows = await db
    .select()
    .from(TrainingProgram)
    .where(
      and(
        eq(TrainingProgram.id, programId),
        eq(TrainingProgram.coachId, coachId)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function createDraftTrainingProgram(input: {
  coachId: string
  memberId: string
  startDate: Date
  generationMode: TrainingProgramGenerationModeValue
  priorProgramId?: string | null
  questionnaire: ProgramQuestionnaire
  draftPayload: ProgramDraftPayload
}) {
  const now = new Date()
  const [program] = await db
    .insert(TrainingProgram)
    .values({
      coachId: input.coachId,
      memberId: input.memberId,
      startDate: input.startDate,
      weeks: 4,
      status: "draft",
      generationMode: input.generationMode,
      priorProgramId: input.priorProgramId ?? null,
      questionnaire: input.questionnaire,
      draftPayload: input.draftPayload,
      updatedAt: now,
    })
    .returning()
  return program
}

export async function updateDraftTrainingProgram(
  programId: string,
  draftPayload: ProgramDraftPayload
) {
  const [updated] = await db
    .update(TrainingProgram)
    .set({
      draftPayload,
      updatedAt: new Date(),
    })
    .where(eq(TrainingProgram.id, programId))
    .returning()
  return updated
}

export async function archiveTrainingProgram(programId: string) {
  const [updated] = await db
    .update(TrainingProgram)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(TrainingProgram.id, programId))
    .returning()
  return updated
}

/** Exercise IDs used in a prior program's committed workouts (for continue variation). */
export async function getPriorProgramExerciseIds(
  programId: string
): Promise<string[]> {
  const links = await db
    .select({ workoutId: TrainingProgramWorkout.workoutId })
    .from(TrainingProgramWorkout)
    .where(eq(TrainingProgramWorkout.programId, programId))

  if (links.length === 0) {
    // Fall back to draft payload IDs if never committed
    const [program] = await db
      .select()
      .from(TrainingProgram)
      .where(eq(TrainingProgram.id, programId))
      .limit(1)
    const draft = program?.draftPayload as ProgramDraftPayload | null
    if (!draft?.sessions?.length) return []

    const ids = new Set<string>()
    for (const session of draft.sessions) {
      for (const block of session.payload.blocks) {
        for (const ex of block.exercises) {
          ids.add(ex.exerciseId)
        }
      }
    }
    return [...ids]
  }

  const workoutIds = links.map((l) => l.workoutId)
  const blocks = await db
    .select({ id: WorkoutBlock.id })
    .from(WorkoutBlock)
    .where(inArray(WorkoutBlock.workoutId, workoutIds))

  if (blocks.length === 0) return []

  const blockIds = blocks.map((b) => b.id)
  const rows = await db
    .selectDistinct({ exerciseId: WorkoutBlockExercise.exerciseId })
    .from(WorkoutBlockExercise)
    .where(inArray(WorkoutBlockExercise.blockId, blockIds))

  return rows.map((r) => r.exerciseId)
}

/** Peak target RPE from a prior program draft or committed workouts. */
export async function getPriorProgramPeakRpe(
  programId: string
): Promise<number | null> {
  const [program] = await db
    .select()
    .from(TrainingProgram)
    .where(eq(TrainingProgram.id, programId))
    .limit(1)

  const draft = program?.draftPayload as ProgramDraftPayload | null
  if (draft?.sessions?.length) {
    let peak = 0
    for (const session of draft.sessions) {
      for (const block of session.payload.blocks) {
        for (const ex of block.exercises) {
          if (ex.targetRpe != null && ex.targetRpe > peak) {
            peak = ex.targetRpe
          }
        }
      }
    }
    return peak > 0 ? peak : null
  }

  return null
}

export async function commitTrainingProgram(input: {
  coachId: string
  memberId: string
  programId: string
  priorProgramId?: string | null
  timeZone?: string | null
}) {
  const program = await getTrainingProgramById(input.coachId, input.programId)
  if (!program) {
    return { ok: false as const, reason: "not_found" as const }
  }
  if (program.status !== "draft") {
    return { ok: false as const, reason: "not_draft" as const }
  }

  const draft = program.draftPayload as ProgramDraftPayload | null
  if (!draft?.sessions?.length) {
    return { ok: false as const, reason: "empty_draft" as const }
  }

  if (input.priorProgramId) {
    await archiveTrainingProgram(input.priorProgramId)
  }

  const timeZone = input.timeZone || getServerTimeZone()
  const questionnaire = program.questionnaire as ProgramQuestionnaire
  const sessionMinutes = questionnaire.sessionMinutes || 60
  const draftSessions = [...draft.sessions].sort((a, b) => {
    const byDate = a.workoutDate.localeCompare(b.workoutDate)
    if (byDate !== 0) return byDate
    if (a.kind === b.kind) return 0
    return a.kind === "strength" ? -1 : 1
  })

  const created = await db.transaction(async (tx) => {
    const links: Array<typeof TrainingProgramWorkout.$inferInsert> = []
    const unlinkedSessions = await tx
      .select()
      .from(CalendarSession)
      .where(
        and(
          eq(CalendarSession.coachId, input.coachId),
          eq(CalendarSession.memberId, input.memberId),
          isNull(CalendarSession.workoutId)
        )
      )
      .orderBy(asc(CalendarSession.startsAt))

    const unlinkedByDate = new Map<string, typeof unlinkedSessions>()
    for (const calendarSession of unlinkedSessions) {
      const dateKey = formatDateInputInTimeZone(
        calendarSession.startsAt,
        timeZone
      )
      const list = unlinkedByDate.get(dateKey) ?? []
      list.push(calendarSession)
      unlinkedByDate.set(dateKey, list)
    }

    for (const session of draftSessions) {
      const fallbackWorkoutDate = new Date(`${session.workoutDate}T12:00:00`)
      const [workout] = await tx
        .insert(Workout)
        .values({
          coachId: input.coachId,
          memberId: input.memberId,
          workoutDate: fallbackWorkoutDate,
          style: session.payload.style,
          status: "scheduled",
          title: session.payload.title || session.title,
          notes: session.payload.notes ?? null,
          updatedAt: new Date(),
        })
        .returning()

      for (const block of session.payload.blocks) {
        const [createdBlock] = await tx
          .insert(WorkoutBlock)
          .values({
            workoutId: workout.id,
            blockType: block.blockType,
            orderIndex: block.orderIndex,
            name: block.name ?? null,
            rounds: block.rounds ?? null,
            restBetweenRoundsSeconds: block.restBetweenRoundsSeconds ?? null,
            workDurationSeconds: block.workDurationSeconds ?? null,
            restDurationSeconds: block.restDurationSeconds ?? null,
            targetDurationSeconds: block.targetDurationSeconds ?? null,
            targetIntensity: block.targetIntensity ?? null,
            notes: block.notes ?? null,
          })
          .returning()

        if (block.exercises.length) {
          await tx.insert(WorkoutBlockExercise).values(
            block.exercises.map((exercise) => ({
              blockId: createdBlock.id,
              exerciseId: exercise.exerciseId,
              orderIndex: exercise.orderIndex,
              prescriptionMode: exercise.prescriptionMode,
              targetReps: exercise.targetReps ?? null,
              targetDistance: exercise.targetDistance ?? null,
              targetDurationSeconds: exercise.targetDurationSeconds ?? null,
              targetRpe: exercise.targetRpe ?? null,
              targetWeight: exercise.targetWeight ?? null,
              tempo: exercise.tempo ?? null,
              cues: exercise.cues ?? null,
              accessories: exercise.accessories ?? null,
              restAfterSeconds: exercise.restAfterSeconds ?? null,
            }))
          )
        }
      }

      const available = unlinkedByDate.get(session.workoutDate) ?? []
      const existingSession = available.shift()
      if (existingSession) {
        unlinkedByDate.set(session.workoutDate, available)
        await tx
          .update(CalendarSession)
          .set({
            workoutId: workout.id,
            updatedAt: new Date(),
          })
          .where(eq(CalendarSession.id, existingSession.id))
        await tx
          .update(Workout)
          .set({
            workoutDate: existingSession.startsAt,
            updatedAt: new Date(),
          })
          .where(eq(Workout.id, workout.id))
      } else if (session.kind === "strength") {
        const startsAt = zonedDateTimeToUtc(
          session.workoutDate,
          PROGRAM_SESSION_START_TIME,
          timeZone
        )
        await tx.insert(CalendarSession).values({
          coachId: input.coachId,
          memberId: input.memberId,
          workoutId: workout.id,
          title: session.payload.title || session.title,
          description: session.payload.notes ?? null,
          durationMinutes: sessionMinutes,
          location: "in_person",
          startsAt,
          endsAt: addMinutesToDate(startsAt, sessionMinutes),
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        await tx
          .update(Workout)
          .set({
            workoutDate: startsAt,
            updatedAt: new Date(),
          })
          .where(eq(Workout.id, workout.id))
      }

      links.push({
        programId: program.id,
        workoutId: workout.id,
        weekIndex: session.weekIndex,
        dayIndex: session.dayIndex,
      })
    }

    if (links.length) {
      await tx.insert(TrainingProgramWorkout).values(links)
    }

    const [updated] = await tx
      .update(TrainingProgram)
      .set({
        status: "active",
        draftPayload: draft,
        updatedAt: new Date(),
      })
      .where(eq(TrainingProgram.id, program.id))
      .returning()

    return updated
  })

  return { ok: true as const, program: created }
}

