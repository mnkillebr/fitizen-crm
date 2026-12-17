import { and, asc, count, desc, eq, gte, inArray, lte, ne, or } from "drizzle-orm"

import db from "../db"
import {
  addMinutesToDate,
  formatDateInputInTimeZone,
  formatTimeInputInTimeZone,
  zonedDateTimeToUtc,
} from "../app/lib/calendar-time"
import type { WorkoutBuilderPayload } from "../app/lib/workout-builder"
import type { WorkoutLogEntryPayload } from "../app/lib/workout-log-form"
import {
  CalendarSession,
  Exercise,
  Workout,
  WorkoutBlock,
  WorkoutBlockExercise,
  WorkoutLog,
  WorkoutLogEntry,
} from "../db/schema"
import { getCoachClientById } from "./client.server"

export type WorkoutInsert = typeof Workout.$inferInsert
export type WorkoutUpdate = Partial<
  Pick<WorkoutInsert, "workoutDate" | "style" | "title" | "notes" | "status">
>
export type WorkoutSelect = typeof Workout.$inferSelect

export type WorkoutBlockInsert = typeof WorkoutBlock.$inferInsert
export type WorkoutBlockUpdate = Partial<
  Omit<WorkoutBlockInsert, "id" | "workoutId">
>
export type WorkoutBlockSelect = typeof WorkoutBlock.$inferSelect

export type WorkoutBlockExerciseInsert = typeof WorkoutBlockExercise.$inferInsert
export type WorkoutBlockExerciseUpdate = Partial<
  Omit<WorkoutBlockExerciseInsert, "id" | "blockId" | "exerciseId">
>
export type WorkoutBlockExerciseSelect = typeof WorkoutBlockExercise.$inferSelect

export type WorkoutLogInsert = typeof WorkoutLog.$inferInsert
export type WorkoutLogUpdate = Partial<
  Pick<
    WorkoutLogInsert,
    | "completedAt"
    | "notes"
    | "memberFeedback"
    | "workoutId"
    | "status"
    | "startedAt"
    | "updatedAt"
  >
>
export type WorkoutLogSelect = typeof WorkoutLog.$inferSelect

export type WorkoutLogEntryInsert = typeof WorkoutLogEntry.$inferInsert
export type WorkoutLogEntryUpdate = Partial<
  Omit<WorkoutLogEntryInsert, "id" | "workoutLogId" | "exerciseId">
>
export type WorkoutLogEntrySelect = typeof WorkoutLogEntry.$inferSelect

type ExerciseSelect = typeof Exercise.$inferSelect

export type WorkoutBlockExerciseInput = Omit<
  WorkoutBlockExerciseInsert,
  "id" | "blockId"
>

export type WorkoutBlockInput = Omit<WorkoutBlockInsert, "id" | "workoutId"> & {
  exercises?: WorkoutBlockExerciseInput[]
}

export type CreateWorkoutInput = Omit<
  WorkoutInsert,
  "id" | "createdAt" | "updatedAt"
> & {
  blocks?: WorkoutBlockInput[]
}

export type WorkoutLogEntryInput = Omit<
  WorkoutLogEntryInsert,
  "id" | "workoutLogId"
>

export type CreateWorkoutLogInput = Omit<
  WorkoutLogInsert,
  "id" | "createdAt" | "updatedAt"
> & {
  entries?: WorkoutLogEntryInput[]
}

export type WorkoutBlockWithExercises = WorkoutBlockSelect & {
  exercises: (WorkoutBlockExerciseSelect & { exercise: ExerciseSelect })[]
}

export type WorkoutWithDetails = WorkoutSelect & {
  blocks: WorkoutBlockWithExercises[]
}

export type WorkoutLogWithEntries = WorkoutLogSelect & {
  entries: (WorkoutLogEntrySelect & { exercise: ExerciseSelect })[]
}

export type ExerciseProgressionPoint = {
  completedAt: Date | null
  actualWeight: number | null
  actualReps: number | null
  actualDurationSeconds: number | null
  actualDistance: number | null
  actualRpe: number | null
  roundNumber: number
  setNumber: number | null
}

/** One set from a member's most recent completed session for an exercise. */
export type LastLoggedSet = {
  completedAt: Date
  actualReps: number | null
  actualDurationSeconds: number | null
  actualDistance: number | null
  actualWeight: number | null
  actualRpe: number | null
  roundNumber: number
}

export type UpcomingWorkoutForClient = WorkoutSelect & {
  activeLogId: string | null
}

export type CompletedLogSummary = {
  logId: string
  workoutId: string | null
  title: string | null
  style: WorkoutSelect["style"]
  completedAt: Date
  workoutDate: Date | null
}

export type TrainingWorkoutBlockSummary = {
  id: string
  name: string | null
  orderIndex: number
  exerciseCount: number
}

export type TrainingWorkoutSummary = {
  id: string
  title: string | null
  workoutDate: Date
  /** Local calendar day key YYYY-MM-DD for planner bucketing. */
  dateKey: string
  /** Session-linked meeting workout vs solo assigned workout. */
  kind: "session" | "assigned"
  sessionId: string | null
  /** Completed WorkoutLog id when status is completed. */
  completedLogId: string | null
  createdById: string | null
  status: WorkoutSelect["status"]
  style: WorkoutSelect["style"]
  exerciseCount: number
  blocks: TrainingWorkoutBlockSummary[]
}

// --- Workout CRUD ---

export async function createWorkout(input: CreateWorkoutInput) {
  const now = new Date()
  const { blocks, ...workoutInput } = input

  return db.transaction(async (tx) => {
    const [workout] = await tx
      .insert(Workout)
      .values({
        ...workoutInput,
        updatedAt: now,
      })
      .returning()

    if (blocks?.length) {
      for (const blockInput of blocks) {
        const { exercises, ...blockFields } = blockInput

        const [block] = await tx
          .insert(WorkoutBlock)
          .values({
            ...blockFields,
            workoutId: workout.id,
          })
          .returning()

        if (exercises?.length) {
          await tx.insert(WorkoutBlockExercise).values(
            exercises.map((exercise) => ({
              ...exercise,
              blockId: block.id,
            }))
          )
        }
      }
    }

    return workout
  })
}

export function getWorkoutById(id: string) {
  return db.select().from(Workout).where(eq(Workout.id, id))
}

export function getWorkoutsByCoach(coachId: string) {
  return db
    .select()
    .from(Workout)
    .where(eq(Workout.coachId, coachId))
    .orderBy(desc(Workout.workoutDate))
}

export function getWorkoutsByMember(memberId: string) {
  return db
    .select()
    .from(Workout)
    .where(eq(Workout.memberId, memberId))
    .orderBy(desc(Workout.workoutDate))
}

export function getWorkoutsByCoachAndMember(coachId: string, memberId: string) {
  return db
    .select()
    .from(Workout)
    .where(and(eq(Workout.coachId, coachId), eq(Workout.memberId, memberId)))
    .orderBy(desc(Workout.workoutDate))
}

export function updateWorkout(id: string, input: WorkoutUpdate) {
  return db
    .update(Workout)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(Workout.id, id))
    .returning()
}

export function deleteWorkout(id: string) {
  return db.delete(Workout).where(eq(Workout.id, id)).returning()
}

export async function getWorkoutWithDetails(workoutId: string): Promise<WorkoutWithDetails | null> {
  const workouts = await getWorkoutById(workoutId)
  const workout = workouts[0]
  if (!workout) {
    return null
  }

  const blocks = await db
    .select()
    .from(WorkoutBlock)
    .where(eq(WorkoutBlock.workoutId, workoutId))
    .orderBy(asc(WorkoutBlock.orderIndex))

  if (blocks.length === 0) {
    return { ...workout, blocks: [] }
  }

  const blockIds = blocks.map((block) => block.id)
  const blockExercises = await db
    .select({
      blockExercise: WorkoutBlockExercise,
      exercise: Exercise,
    })
    .from(WorkoutBlockExercise)
    .innerJoin(Exercise, eq(WorkoutBlockExercise.exerciseId, Exercise.id))
    .where(inArray(WorkoutBlockExercise.blockId, blockIds))
    .orderBy(asc(WorkoutBlockExercise.orderIndex))

  const exercisesByBlockId = new Map<string, WorkoutBlockWithExercises["exercises"]>()

  for (const row of blockExercises) {
    const existing = exercisesByBlockId.get(row.blockExercise.blockId) ?? []
    existing.push({
      ...row.blockExercise,
      exercise: row.exercise,
    })
    exercisesByBlockId.set(row.blockExercise.blockId, existing)
  }

  return {
    ...workout,
    blocks: blocks.map((block) => ({
      ...block,
      exercises: exercisesByBlockId.get(block.id) ?? [],
    })),
  }
}

// --- WorkoutBlock CRUD ---

export function createWorkoutBlock(input: Omit<WorkoutBlockInsert, "id">) {
  return db.insert(WorkoutBlock).values(input).returning()
}

export function getWorkoutBlockById(id: string) {
  return db.select().from(WorkoutBlock).where(eq(WorkoutBlock.id, id))
}

export function getWorkoutBlocksByWorkoutId(workoutId: string) {
  return db
    .select()
    .from(WorkoutBlock)
    .where(eq(WorkoutBlock.workoutId, workoutId))
    .orderBy(asc(WorkoutBlock.orderIndex))
}

export function updateWorkoutBlock(id: string, input: WorkoutBlockUpdate) {
  return db
    .update(WorkoutBlock)
    .set(input)
    .where(eq(WorkoutBlock.id, id))
    .returning()
}

export function deleteWorkoutBlock(id: string) {
  return db.delete(WorkoutBlock).where(eq(WorkoutBlock.id, id)).returning()
}

// --- WorkoutBlockExercise CRUD ---

export function createWorkoutBlockExercise(
  input: Omit<WorkoutBlockExerciseInsert, "id">
) {
  return db.insert(WorkoutBlockExercise).values(input).returning()
}

export function getWorkoutBlockExerciseById(id: string) {
  return db
    .select()
    .from(WorkoutBlockExercise)
    .where(eq(WorkoutBlockExercise.id, id))
}

export function getWorkoutBlockExercisesByBlockId(blockId: string) {
  return db
    .select()
    .from(WorkoutBlockExercise)
    .where(eq(WorkoutBlockExercise.blockId, blockId))
    .orderBy(asc(WorkoutBlockExercise.orderIndex))
}

export function updateWorkoutBlockExercise(
  id: string,
  input: WorkoutBlockExerciseUpdate
) {
  return db
    .update(WorkoutBlockExercise)
    .set(input)
    .where(eq(WorkoutBlockExercise.id, id))
    .returning()
}

export function deleteWorkoutBlockExercise(id: string) {
  return db
    .delete(WorkoutBlockExercise)
    .where(eq(WorkoutBlockExercise.id, id))
    .returning()
}

// --- WorkoutLog CRUD ---

export async function createWorkoutLog(input: CreateWorkoutLogInput) {
  const { entries, ...logInput } = input
  const now = new Date()

  return db.transaction(async (tx) => {
    const [workoutLog] = await tx
      .insert(WorkoutLog)
      .values({
        ...logInput,
        updatedAt: now,
      })
      .returning()

    if (entries?.length) {
      await tx.insert(WorkoutLogEntry).values(
        entries.map((entry) => ({
          ...entry,
          workoutLogId: workoutLog.id,
        }))
      )
    }

    return workoutLog
  })
}

export function getWorkoutLogById(id: string) {
  return db.select().from(WorkoutLog).where(eq(WorkoutLog.id, id))
}

export function getWorkoutLogsByMember(memberId: string) {
  return db
    .select()
    .from(WorkoutLog)
    .where(eq(WorkoutLog.memberId, memberId))
    .orderBy(desc(WorkoutLog.completedAt))
}

export function getWorkoutLogsByCoach(coachId: string) {
  return db
    .select()
    .from(WorkoutLog)
    .where(eq(WorkoutLog.coachId, coachId))
    .orderBy(desc(WorkoutLog.completedAt))
}

export function getWorkoutLogsByWorkout(workoutId: string) {
  return db
    .select()
    .from(WorkoutLog)
    .where(eq(WorkoutLog.workoutId, workoutId))
    .orderBy(desc(WorkoutLog.completedAt))
}

export function updateWorkoutLog(id: string, input: WorkoutLogUpdate) {
  return db
    .update(WorkoutLog)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(WorkoutLog.id, id))
    .returning()
}

export function deleteWorkoutLog(id: string) {
  return db.delete(WorkoutLog).where(eq(WorkoutLog.id, id)).returning()
}

export async function getWorkoutLogWithEntries(
  logId: string
): Promise<WorkoutLogWithEntries | null> {
  const logs = await getWorkoutLogById(logId)
  const workoutLog = logs[0]
  if (!workoutLog) {
    return null
  }

  const entries = await db
    .select({
      entry: WorkoutLogEntry,
      exercise: Exercise,
    })
    .from(WorkoutLogEntry)
    .innerJoin(Exercise, eq(WorkoutLogEntry.exerciseId, Exercise.id))
    .where(eq(WorkoutLogEntry.workoutLogId, logId))
    .orderBy(asc(WorkoutLogEntry.roundNumber), asc(WorkoutLogEntry.setNumber))

  return {
    ...workoutLog,
    entries: entries.map((row) => ({
      ...row.entry,
      exercise: row.exercise,
    })),
  }
}

// --- WorkoutLogEntry CRUD ---

export function createWorkoutLogEntry(input: Omit<WorkoutLogEntryInsert, "id">) {
  return db.insert(WorkoutLogEntry).values(input).returning()
}

export function getWorkoutLogEntryById(id: string) {
  return db.select().from(WorkoutLogEntry).where(eq(WorkoutLogEntry.id, id))
}

export function getWorkoutLogEntriesByLogId(workoutLogId: string) {
  return db
    .select()
    .from(WorkoutLogEntry)
    .where(eq(WorkoutLogEntry.workoutLogId, workoutLogId))
    .orderBy(asc(WorkoutLogEntry.roundNumber), asc(WorkoutLogEntry.setNumber))
}

export function updateWorkoutLogEntry(id: string, input: WorkoutLogEntryUpdate) {
  return db
    .update(WorkoutLogEntry)
    .set(input)
    .where(eq(WorkoutLogEntry.id, id))
    .returning()
}

export function deleteWorkoutLogEntry(id: string) {
  return db.delete(WorkoutLogEntry).where(eq(WorkoutLogEntry.id, id)).returning()
}

// --- Progression / analytics ---

export function getExerciseProgression(
  memberId: string,
  exerciseId: string
): Promise<ExerciseProgressionPoint[]> {
  return db
    .select({
      completedAt: WorkoutLog.completedAt,
      actualWeight: WorkoutLogEntry.actualWeight,
      actualReps: WorkoutLogEntry.actualReps,
      actualDistance: WorkoutLogEntry.actualDistance,
      actualDurationSeconds: WorkoutLogEntry.actualDurationSeconds,
      actualRpe: WorkoutLogEntry.actualRpe,
      roundNumber: WorkoutLogEntry.roundNumber,
      setNumber: WorkoutLogEntry.setNumber,
    })
    .from(WorkoutLogEntry)
    .innerJoin(WorkoutLog, eq(WorkoutLogEntry.workoutLogId, WorkoutLog.id))
    .where(
      and(
        eq(WorkoutLog.memberId, memberId),
        eq(WorkoutLogEntry.exerciseId, exerciseId),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(asc(WorkoutLog.completedAt))
}

/**
 * For each exerciseId, return all sets from that member's single most recent
 * completed session that included the exercise (all rounds from that session).
 */
export async function getLastLoggedSetsForExercises(
  memberId: string,
  exerciseIds: string[]
): Promise<Record<string, LastLoggedSet[]>> {
  const uniqueIds = [...new Set(exerciseIds.filter(Boolean))]
  if (uniqueIds.length === 0) {
    return {}
  }

  const rows = await db
    .select({
      exerciseId: WorkoutLogEntry.exerciseId,
      completedAt: WorkoutLog.completedAt,
      actualWeight: WorkoutLogEntry.actualWeight,
      actualReps: WorkoutLogEntry.actualReps,
      actualDistance: WorkoutLogEntry.actualDistance,
      actualDurationSeconds: WorkoutLogEntry.actualDurationSeconds,
      actualRpe: WorkoutLogEntry.actualRpe,
      roundNumber: WorkoutLogEntry.roundNumber,
      setNumber: WorkoutLogEntry.setNumber,
    })
    .from(WorkoutLogEntry)
    .innerJoin(WorkoutLog, eq(WorkoutLogEntry.workoutLogId, WorkoutLog.id))
    .where(
      and(
        eq(WorkoutLog.memberId, memberId),
        inArray(WorkoutLogEntry.exerciseId, uniqueIds),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(
      desc(WorkoutLog.completedAt),
      asc(WorkoutLogEntry.roundNumber),
      asc(WorkoutLogEntry.setNumber)
    )

  const latestCompletedAtByExercise = new Map<string, number>()
  const result: Record<string, LastLoggedSet[]> = {}

  for (const row of rows) {
    if (!row.completedAt) {
      continue
    }

    const completedAtMs = row.completedAt.getTime()
    const latestMs = latestCompletedAtByExercise.get(row.exerciseId)

    if (latestMs == null) {
      latestCompletedAtByExercise.set(row.exerciseId, completedAtMs)
      result[row.exerciseId] = []
    } else if (completedAtMs !== latestMs) {
      // Older session for this exercise — skip (rows are ordered newest-first).
      continue
    }

    result[row.exerciseId].push({
      completedAt: row.completedAt,
      actualReps: row.actualReps,
      actualDurationSeconds: row.actualDurationSeconds,
      actualDistance: row.actualDistance,
      actualWeight: row.actualWeight,
      actualRpe: row.actualRpe,
      roundNumber: row.roundNumber,
    })
  }

  return result
}

// --- Client dashboard & log lifecycle ---

export async function getCoachWorkoutForClient(
  coachId: string,
  memberId: string,
  workoutId: string
): Promise<WorkoutWithDetails | null> {
  const workouts = await db
    .select()
    .from(Workout)
    .where(
      and(
        eq(Workout.id, workoutId),
        eq(Workout.coachId, coachId),
        eq(Workout.memberId, memberId)
      )
    )

  if (!workouts[0]) {
    return null
  }

  return getWorkoutWithDetails(workoutId)
}

export async function getTrainingWorkoutsForClientInRange(
  coachId: string,
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date,
  timeZone?: string
): Promise<TrainingWorkoutSummary[]> {
  const workouts = await db
    .select({
      id: Workout.id,
      title: Workout.title,
      workoutDate: Workout.workoutDate,
      createdById: Workout.createdById,
      status: Workout.status,
      style: Workout.style,
    })
    .from(Workout)
    .where(
      and(
        eq(Workout.coachId, coachId),
        eq(Workout.memberId, memberId),
        ne(Workout.style, "corrective_protocol"),
        gte(Workout.workoutDate, rangeStart),
        lte(Workout.workoutDate, rangeEnd)
      )
    )
    .orderBy(asc(Workout.workoutDate))

  if (workouts.length === 0) {
    return []
  }

  const workoutIds = workouts.map((workout) => workout.id)
  const [blocks, linkedSessions, completedLogs] = await Promise.all([
    db
      .select({
        id: WorkoutBlock.id,
        workoutId: WorkoutBlock.workoutId,
        name: WorkoutBlock.name,
        orderIndex: WorkoutBlock.orderIndex,
      })
      .from(WorkoutBlock)
      .where(inArray(WorkoutBlock.workoutId, workoutIds))
      .orderBy(asc(WorkoutBlock.orderIndex)),
    db
      .select({
        id: CalendarSession.id,
        workoutId: CalendarSession.workoutId,
      })
      .from(CalendarSession)
      .where(
        and(
          eq(CalendarSession.coachId, coachId),
          eq(CalendarSession.memberId, memberId),
          inArray(CalendarSession.workoutId, workoutIds)
        )
      ),
    db
      .select({
        id: WorkoutLog.id,
        workoutId: WorkoutLog.workoutId,
      })
      .from(WorkoutLog)
      .where(
        and(
          eq(WorkoutLog.coachId, coachId),
          eq(WorkoutLog.memberId, memberId),
          eq(WorkoutLog.status, "completed"),
          inArray(WorkoutLog.workoutId, workoutIds)
        )
      )
      .orderBy(desc(WorkoutLog.completedAt)),
  ])

  const sessionIdByWorkoutId = new Map<string, string>()
  for (const session of linkedSessions) {
    if (session.workoutId) {
      sessionIdByWorkoutId.set(session.workoutId, session.id)
    }
  }

  const completedLogIdByWorkoutId = new Map<string, string>()
  for (const log of completedLogs) {
    if (log.workoutId && !completedLogIdByWorkoutId.has(log.workoutId)) {
      completedLogIdByWorkoutId.set(log.workoutId, log.id)
    }
  }

  const blockIds = blocks.map((block) => block.id)
  const exerciseCounts =
    blockIds.length === 0
      ? []
      : await db
          .select({
            blockId: WorkoutBlockExercise.blockId,
            exerciseCount: count(),
          })
          .from(WorkoutBlockExercise)
          .where(inArray(WorkoutBlockExercise.blockId, blockIds))
          .groupBy(WorkoutBlockExercise.blockId)

  const countByBlockId = new Map(
    exerciseCounts.map((row) => [row.blockId, Number(row.exerciseCount)])
  )

  const blocksByWorkoutId = new Map<string, TrainingWorkoutBlockSummary[]>()
  for (const block of blocks) {
    const summary: TrainingWorkoutBlockSummary = {
      id: block.id,
      name: block.name,
      orderIndex: block.orderIndex,
      exerciseCount: countByBlockId.get(block.id) ?? 0,
    }
    const existing = blocksByWorkoutId.get(block.workoutId) ?? []
    existing.push(summary)
    blocksByWorkoutId.set(block.workoutId, existing)
  }

  const resolvedTimeZone =
    timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"

  return workouts.map((workout) => {
    const workoutBlocks = blocksByWorkoutId.get(workout.id) ?? []
    const sessionId = sessionIdByWorkoutId.get(workout.id) ?? null
    return {
      ...workout,
      dateKey: formatDateInputInTimeZone(workout.workoutDate, resolvedTimeZone),
      kind: sessionId ? ("session" as const) : ("assigned" as const),
      sessionId,
      completedLogId: completedLogIdByWorkoutId.get(workout.id) ?? null,
      createdById: workout.createdById,
      exerciseCount: workoutBlocks.reduce(
        (total, block) => total + block.exerciseCount,
        0
      ),
      blocks: workoutBlocks,
    }
  })
}

export async function getUpcomingWorkoutForClient(
  coachId: string,
  memberId: string
): Promise<UpcomingWorkoutForClient | null> {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const workouts = await db
    .select()
    .from(Workout)
    .where(
      and(
        eq(Workout.coachId, coachId),
        eq(Workout.memberId, memberId),
        or(eq(Workout.status, "scheduled"), eq(Workout.status, "in_progress")),
        gte(Workout.workoutDate, startOfToday),
        ne(Workout.style, "corrective_protocol")
      )
    )
    .orderBy(asc(Workout.workoutDate))
    .limit(1)

  const workout = workouts[0]
  if (!workout) {
    return null
  }

  let activeLogId: string | null = null
  if (workout.status === "in_progress") {
    const activeLogs = await getActiveLogForWorkout(workout.id)
    activeLogId = activeLogs[0]?.id ?? null
  }

  return { ...workout, activeLogId }
}

export async function getPreviousCompletedLogForClient(
  coachId: string,
  memberId: string
): Promise<CompletedLogSummary | null> {
  const rows = await db
    .select({
      logId: WorkoutLog.id,
      workoutId: WorkoutLog.workoutId,
      title: Workout.title,
      style: Workout.style,
      completedAt: WorkoutLog.completedAt,
      workoutDate: Workout.workoutDate,
    })
    .from(WorkoutLog)
    .leftJoin(Workout, eq(WorkoutLog.workoutId, Workout.id))
    .where(
      and(
        eq(WorkoutLog.coachId, coachId),
        eq(WorkoutLog.memberId, memberId),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(desc(WorkoutLog.completedAt))
    .limit(1)

  const row = rows[0]
  if (!row?.completedAt) {
    return null
  }

  return {
    logId: row.logId,
    workoutId: row.workoutId,
    title: row.title,
    style: row.style ?? "strength_circuit",
    completedAt: row.completedAt,
    workoutDate: row.workoutDate,
  }
}

export async function getCompletedLogsForClient(
  coachId: string,
  memberId: string
): Promise<CompletedLogSummary[]> {
  const rows = await db
    .select({
      logId: WorkoutLog.id,
      workoutId: WorkoutLog.workoutId,
      title: Workout.title,
      style: Workout.style,
      completedAt: WorkoutLog.completedAt,
      workoutDate: Workout.workoutDate,
    })
    .from(WorkoutLog)
    .leftJoin(Workout, eq(WorkoutLog.workoutId, Workout.id))
    .where(
      and(
        eq(WorkoutLog.coachId, coachId),
        eq(WorkoutLog.memberId, memberId),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(desc(WorkoutLog.completedAt))

  return rows
    .filter((row): row is typeof row & { completedAt: Date } => row.completedAt !== null)
    .map((row) => ({
      logId: row.logId,
      workoutId: row.workoutId,
      title: row.title,
      style: row.style ?? "strength_circuit",
      completedAt: row.completedAt,
      workoutDate: row.workoutDate,
    }))
}

export async function getUpcomingWorkoutForMember(
  memberId: string
): Promise<UpcomingWorkoutForClient | null> {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const workouts = await db
    .select()
    .from(Workout)
    .where(
      and(
        eq(Workout.memberId, memberId),
        or(eq(Workout.status, "scheduled"), eq(Workout.status, "in_progress")),
        gte(Workout.workoutDate, startOfToday),
        ne(Workout.style, "corrective_protocol")
      )
    )
    .orderBy(asc(Workout.workoutDate))
    .limit(1)

  const workout = workouts[0]
  if (!workout) {
    return null
  }

  let activeLogId: string | null = null
  if (workout.status === "in_progress") {
    const activeLogs = await getActiveLogForWorkout(workout.id)
    activeLogId = activeLogs[0]?.id ?? null
  }

  return { ...workout, activeLogId }
}

async function getAssignedCorrectiveWorkouts(
  whereClause: ReturnType<typeof and>
): Promise<WorkoutWithDetails[]> {
  const workouts = await db
    .select()
    .from(Workout)
    .where(whereClause)
    .orderBy(asc(Workout.workoutDate))

  const detailed = await Promise.all(
    workouts.map((workout) => getWorkoutWithDetails(workout.id))
  )

  return detailed.filter((workout): workout is WorkoutWithDetails => workout !== null)
}

export async function getAssignedCorrectivesForMember(
  memberId: string
): Promise<WorkoutWithDetails[]> {
  return getAssignedCorrectiveWorkouts(
    and(
      eq(Workout.memberId, memberId),
      eq(Workout.style, "corrective_protocol"),
      or(eq(Workout.status, "scheduled"), eq(Workout.status, "in_progress"))
    )
  )
}

export async function getAssignedCorrectivesForClient(
  coachId: string,
  memberId: string
): Promise<WorkoutWithDetails[]> {
  return getAssignedCorrectiveWorkouts(
    and(
      eq(Workout.coachId, coachId),
      eq(Workout.memberId, memberId),
      eq(Workout.style, "corrective_protocol"),
      or(eq(Workout.status, "scheduled"), eq(Workout.status, "in_progress"))
    )
  )
}

export type UnassignCorrectiveResult =
  | { ok: true; workout: WorkoutSelect }
  | { ok: false; reason: "not_found" }

export async function unassignCorrectiveFromClient(
  coachId: string,
  memberId: string,
  workoutId: string
): Promise<UnassignCorrectiveResult> {
  const client = await getCoachClientById(coachId, memberId)

  if (!client) {
    return { ok: false, reason: "not_found" }
  }

  const deleted = await db
    .delete(Workout)
    .where(
      and(
        eq(Workout.id, workoutId),
        eq(Workout.coachId, coachId),
        eq(Workout.memberId, memberId),
        eq(Workout.style, "corrective_protocol")
      )
    )
    .returning()

  const workout = deleted[0]

  if (!workout) {
    return { ok: false, reason: "not_found" }
  }

  return { ok: true, workout }
}

export async function getPreviousCompletedLogForMember(
  memberId: string
): Promise<CompletedLogSummary | null> {
  const rows = await db
    .select({
      logId: WorkoutLog.id,
      workoutId: WorkoutLog.workoutId,
      title: Workout.title,
      style: Workout.style,
      completedAt: WorkoutLog.completedAt,
      workoutDate: Workout.workoutDate,
    })
    .from(WorkoutLog)
    .leftJoin(Workout, eq(WorkoutLog.workoutId, Workout.id))
    .where(and(eq(WorkoutLog.memberId, memberId), eq(WorkoutLog.status, "completed")))
    .orderBy(desc(WorkoutLog.completedAt))
    .limit(1)

  const row = rows[0]
  if (!row?.completedAt) {
    return null
  }

  return {
    logId: row.logId,
    workoutId: row.workoutId,
    title: row.title,
    style: row.style ?? "strength_circuit",
    completedAt: row.completedAt,
    workoutDate: row.workoutDate,
  }
}

export async function getCompletedLogsForMember(
  memberId: string
): Promise<CompletedLogSummary[]> {
  const rows = await db
    .select({
      logId: WorkoutLog.id,
      workoutId: WorkoutLog.workoutId,
      title: Workout.title,
      style: Workout.style,
      completedAt: WorkoutLog.completedAt,
      workoutDate: Workout.workoutDate,
    })
    .from(WorkoutLog)
    .leftJoin(Workout, eq(WorkoutLog.workoutId, Workout.id))
    .where(and(eq(WorkoutLog.memberId, memberId), eq(WorkoutLog.status, "completed")))
    .orderBy(desc(WorkoutLog.completedAt))

  return rows
    .filter((row): row is typeof row & { completedAt: Date } => row.completedAt !== null)
    .map((row) => ({
      logId: row.logId,
      workoutId: row.workoutId,
      title: row.title,
      style: row.style ?? "strength_circuit",
      completedAt: row.completedAt,
      workoutDate: row.workoutDate,
    }))
}

export async function getMemberWorkout(memberId: string, workoutId: string) {
  const workouts = await db
    .select()
    .from(Workout)
    .where(and(eq(Workout.id, workoutId), eq(Workout.memberId, memberId)))

  if (!workouts[0]) {
    return null
  }

  return getWorkoutWithDetails(workoutId)
}

export async function getMemberWorkoutLog(memberId: string, logId: string) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.memberId, memberId)))

  return logs[0] ?? null
}

export async function updateMemberWorkoutFeedback(
  memberId: string,
  logId: string,
  memberFeedback: string
) {
  const log = await getMemberWorkoutLog(memberId, logId)

  if (!log || log.status !== "completed") {
    return null
  }

  const [updated] = await db
    .update(WorkoutLog)
    .set({
      memberFeedback: memberFeedback.trim() || null,
      updatedAt: new Date(),
    })
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.memberId, memberId)))
    .returning()

  return updated ?? null
}

export function getActiveLogForWorkout(workoutId: string) {
  return db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.workoutId, workoutId), eq(WorkoutLog.status, "in_progress")))
}

export async function getCompletedLogIdForWorkout(workoutId: string) {
  const [row] = await db
    .select({ id: WorkoutLog.id })
    .from(WorkoutLog)
    .where(
      and(
        eq(WorkoutLog.workoutId, workoutId),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(desc(WorkoutLog.completedAt))
    .limit(1)

  return row?.id ?? null
}

export async function getCoachWorkoutLog(
  coachId: string,
  memberId: string,
  logId: string
) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(
      and(
        eq(WorkoutLog.id, logId),
        eq(WorkoutLog.coachId, coachId),
        eq(WorkoutLog.memberId, memberId)
      )
    )

  return logs[0] ?? null
}

export async function startWorkoutLog(
  coachId: string,
  memberId: string,
  workoutId: string,
  loggedById: string
) {
  const workout = await getCoachWorkoutForClient(coachId, memberId, workoutId)
  if (!workout) {
    return null
  }

  if (workout.status === "completed" || workout.status === "no_show") {
    return null
  }

  const existing = await getActiveLogForWorkout(workoutId)
  if (existing[0]) {
    return existing[0]
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    const [log] = await tx
      .insert(WorkoutLog)
      .values({
        workoutId,
        coachId,
        memberId,
        loggedById,
        status: "in_progress",
        startedAt: now,
        updatedAt: now,
      })
      .returning()

    await tx
      .update(Workout)
      .set({ status: "in_progress", updatedAt: now })
      .where(eq(Workout.id, workoutId))

    return log
  })
}

function mapLogEntries(logId: string, entries: WorkoutLogEntryPayload[]) {
  return entries.map((entry) => ({
    workoutLogId: logId,
    blockExerciseId: entry.blockExerciseId ?? null,
    exerciseId: entry.exerciseId,
    originalExerciseId: entry.originalExerciseId ?? null,
    swapReason: entry.swapReason ?? null,
    roundNumber: entry.roundNumber,
    setNumber: entry.setNumber ?? null,
    adjunctId: entry.adjunctId ?? null,
    prescriptionMode: entry.prescriptionMode ?? null,
    tempo: entry.tempo ?? null,
    cues: entry.cues ?? null,
    accessories: entry.accessories ?? null,
    actualReps: entry.actualReps ?? null,
    actualDurationSeconds: entry.actualDurationSeconds ?? null,
    actualDistance: entry.actualDistance ?? null,
    actualRpe: entry.actualRpe ?? null,
    actualWeight: entry.actualWeight ?? null,
    notes: entry.notes ?? null,
  }))
}

export async function completeWorkoutLog(
  coachId: string,
  logId: string,
  entries: WorkoutLogEntryPayload[],
  notes?: string,
  completedAt?: Date
) {
  const log = await getCoachWorkoutLogById(coachId, logId)
  if (!log || log.status !== "in_progress" || !log.workoutId) {
    return null
  }

  const now = new Date()
  const effectiveCompletedAt = completedAt ?? now

  return db.transaction(async (tx) => {
    await tx.delete(WorkoutLogEntry).where(eq(WorkoutLogEntry.workoutLogId, logId))

    if (entries.length) {
      await tx.insert(WorkoutLogEntry).values(mapLogEntries(logId, entries))
    }

    const [updatedLog] = await tx
      .update(WorkoutLog)
      .set({
        status: "completed",
        startedAt: completedAt ?? log.startedAt,
        completedAt: effectiveCompletedAt,
        notes: notes ?? null,
        updatedAt: now,
      })
      .where(eq(WorkoutLog.id, logId))
      .returning()

    await tx
      .update(Workout)
      .set({ status: "completed", updatedAt: now })
      .where(eq(Workout.id, log.workoutId!))

    return updatedLog
  })
}

export type CreateBackfillWorkoutResult =
  | { ok: true; workoutId: string }
  | { ok: false; reason: "client_not_found" }

export async function createBackfillWorkoutForClient(
  coachId: string,
  memberId: string,
  payload: WorkoutBuilderPayload,
  workoutDate: Date
): Promise<CreateBackfillWorkoutResult> {
  const client = await getCoachClientById(coachId, memberId)

  if (!client) {
    return { ok: false, reason: "client_not_found" }
  }

  const workout = await createWorkout({
    coachId,
    memberId,
    workoutDate,
    style: payload.style,
    status: "scheduled",
    title: payload.title,
    notes: payload.notes ?? null,
    blocks: payload.blocks.map((block) => ({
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
      exercises: block.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        orderIndex: exercise.orderIndex,
        prescriptionMode: exercise.prescriptionMode,
        targetReps: exercise.targetReps ?? null,
        targetDurationSeconds: exercise.targetDurationSeconds ?? null,
        targetDistance: exercise.targetDistance ?? null,
        targetRpe: exercise.targetRpe ?? null,
        targetWeight: exercise.targetWeight ?? null,
        tempo: exercise.tempo ?? null,
        cues: exercise.cues ?? null,
        accessories: exercise.accessories ?? null,
        restAfterSeconds: exercise.restAfterSeconds ?? null,
      })),
    })),
  })

  return { ok: true, workoutId: workout.id }
}

/** Cancel an in-progress backfill log and delete the orphaned workout assignment. */
export async function abandonBackfillWorkout(
  coachId: string,
  memberId: string,
  workoutId: string
) {
  const workout = await getCoachWorkoutForClient(coachId, memberId, workoutId)
  if (!workout) {
    return null
  }

  if (workout.status === "completed" || workout.status === "no_show") {
    return null
  }

  const activeLogs = await getActiveLogForWorkout(workoutId)
  if (activeLogs[0]) {
    await cancelWorkoutLog(coachId, activeLogs[0].id)
  }

  await deleteWorkout(workoutId)
  return { ok: true as const }
}

async function getCoachWorkoutLogById(coachId: string, logId: string) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.coachId, coachId)))

  return logs[0] ?? null
}

export async function cancelWorkoutLog(coachId: string, logId: string) {
  const log = await getCoachWorkoutLogById(coachId, logId)
  if (!log || log.status !== "in_progress" || !log.workoutId) {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    const [updatedLog] = await tx
      .update(WorkoutLog)
      .set({
        status: "cancelled",
        updatedAt: now,
      })
      .where(eq(WorkoutLog.id, logId))
      .returning()

    await tx
      .update(Workout)
      .set({ status: "scheduled", updatedAt: now })
      .where(eq(Workout.id, log.workoutId!))

    return updatedLog
  })
}

export async function rescheduleWorkout(
  coachId: string,
  memberId: string,
  workoutId: string,
  newDate: Date,
  timeZone?: string
) {
  const workout = await getCoachWorkoutForClient(coachId, memberId, workoutId)
  if (!workout) {
    return null
  }

  if (workout.status === "completed") {
    return null
  }

  if (workout.status === "in_progress") {
    const activeLog = await getActiveLogForWorkout(workoutId)
    if (activeLog[0]) {
      await cancelWorkoutLog(coachId, activeLog[0].id)
    }
  }

  const now = new Date()
  const resolvedTimeZone =
    timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  const linkedSessions = await db
    .select()
    .from(CalendarSession)
    .where(
      and(
        eq(CalendarSession.coachId, coachId),
        eq(CalendarSession.memberId, memberId),
        eq(CalendarSession.workoutId, workoutId)
      )
    )
    .limit(1)
  const linkedSession = linkedSessions[0]
  let workoutDate = newDate

  if (linkedSession) {
    const dateKey = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, "0")}-${String(newDate.getDate()).padStart(2, "0")}`
    const time = formatTimeInputInTimeZone(linkedSession.startsAt, resolvedTimeZone)
    const startsAt = zonedDateTimeToUtc(dateKey, time, resolvedTimeZone)
    const endsAt = addMinutesToDate(startsAt, linkedSession.durationMinutes)
    await db
      .update(CalendarSession)
      .set({
        startsAt,
        endsAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(CalendarSession.id, linkedSession.id),
          eq(CalendarSession.coachId, coachId)
        )
      )
    workoutDate = startsAt
  }

  const [updated] = await db
    .update(Workout)
    .set({
      workoutDate,
      status: "scheduled",
      updatedAt: now,
    })
    .where(eq(Workout.id, workoutId))
    .returning()

  return updated
}

export async function markWorkoutNoShow(
  coachId: string,
  memberId: string,
  workoutId: string,
  loggedById: string
) {
  const workout = await getCoachWorkoutForClient(coachId, memberId, workoutId)
  if (!workout) {
    return null
  }

  if (workout.status === "completed") {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    const activeLogs = await tx
      .select()
      .from(WorkoutLog)
      .where(and(eq(WorkoutLog.workoutId, workoutId), eq(WorkoutLog.status, "in_progress")))

    if (activeLogs[0]) {
      await tx
        .update(WorkoutLog)
        .set({ status: "cancelled", updatedAt: now })
        .where(eq(WorkoutLog.id, activeLogs[0].id))
    }

    const [log] = await tx
      .insert(WorkoutLog)
      .values({
        workoutId,
        coachId,
        memberId,
        loggedById,
        status: "no_show",
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      })
      .returning()

    await tx
      .update(Workout)
      .set({ status: "no_show", updatedAt: now })
      .where(eq(Workout.id, workoutId))

    return log
  })
}

export async function undoWorkoutNoShow(
  coachId: string,
  memberId: string,
  workoutId: string
) {
  const workout = await getCoachWorkoutForClient(coachId, memberId, workoutId)
  if (!workout || workout.status !== "no_show") {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    const noShowLogs = await tx
      .select({ id: WorkoutLog.id })
      .from(WorkoutLog)
      .where(
        and(
          eq(WorkoutLog.workoutId, workoutId),
          eq(WorkoutLog.status, "no_show")
        )
      )

    for (const log of noShowLogs) {
      await tx
        .update(WorkoutLog)
        .set({ status: "cancelled", updatedAt: now })
        .where(eq(WorkoutLog.id, log.id))
    }

    const [updated] = await tx
      .update(Workout)
      .set({ status: "scheduled", updatedAt: now })
      .where(eq(Workout.id, workoutId))
      .returning()

    return updated ?? null
  })
}

export async function updateCompletedWorkoutLog(
  coachId: string,
  memberId: string,
  logId: string,
  entries: WorkoutLogEntryPayload[],
  notes?: string
) {
  const log = await getCoachWorkoutLog(coachId, memberId, logId)
  if (!log || log.status !== "completed") {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    await tx.delete(WorkoutLogEntry).where(eq(WorkoutLogEntry.workoutLogId, logId))

    if (entries.length) {
      await tx.insert(WorkoutLogEntry).values(mapLogEntries(logId, entries))
    }

    const [updatedLog] = await tx
      .update(WorkoutLog)
      .set({
        notes: notes ?? null,
        updatedAt: now,
      })
      .where(eq(WorkoutLog.id, logId))
      .returning()

    return updatedLog
  })
}
