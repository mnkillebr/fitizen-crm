import { and, asc, desc, eq, gte, lte, ne } from "drizzle-orm"

import type { WorkoutBuilderPayload } from "../app/lib/workout-builder"
import type { WorkoutLogEntryPayload } from "../app/lib/workout-log-form"
import {
  formatDateInputInTimeZone,
  zonedStartOfDayToUtc,
} from "../app/lib/calendar-time"
import { getServerTimeZone } from "../app/lib/training-week"
import db from "../db"
import {
  CalendarSession,
  SessionLocation,
  Workout,
  WorkoutBlock,
  WorkoutBlockExercise,
  WorkoutLog,
  WorkoutLogEntry,
  WorkoutStatus,
  WorkoutStyle,
} from "../db/schema"
import { getCoachIdForMember } from "./client.server"
import {
  createWorkout,
  getActiveLogForWorkout,
  getMemberWorkout,
  getTrainingWorkoutsForClientInRange,
  getWorkoutLogWithEntries,
  getWorkoutWithDetails,
  type TrainingWorkoutSummary,
  type WorkoutWithDetails,
} from "./workout.server"

export function isWorkoutDayToday(
  workoutDate: Date,
  now: Date = new Date(),
  timeZone: string = getServerTimeZone()
) {
  return (
    formatDateInputInTimeZone(workoutDate, timeZone) ===
    formatDateInputInTimeZone(now, timeZone)
  )
}

export function isWorkoutDayPast(
  workoutDate: Date,
  now: Date = new Date(),
  timeZone: string = getServerTimeZone()
) {
  const workoutDay = formatDateInputInTimeZone(workoutDate, timeZone)
  const today = formatDateInputInTimeZone(now, timeZone)
  return workoutDay < today
}

/** Persist no_show for scheduled workouts whose day has ended. */
export async function markMissedScheduledWorkoutsForMember(
  memberId: string,
  now: Date = new Date()
) {
  const timeZone = getServerTimeZone()
  const today = formatDateInputInTimeZone(now, timeZone)
  const startOfToday = zonedStartOfDayToUtc(today, timeZone)

  await db
    .update(Workout)
    .set({ status: "no_show", updatedAt: now })
    .where(
      and(
        eq(Workout.memberId, memberId),
        eq(Workout.status, "scheduled"),
        ne(Workout.style, "corrective_protocol"),
        lte(Workout.workoutDate, new Date(startOfToday.getTime() - 1))
      )
    )
}

export async function getTrainingWorkoutsForMemberInRange(
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date
): Promise<TrainingWorkoutSummary[]> {
  await markMissedScheduledWorkoutsForMember(memberId)

  const coachId = await getCoachIdForMember(memberId)
  if (!coachId) {
    // Still return workouts scoped only by member if no coach link.
    return getTrainingWorkoutsForMemberOnly(memberId, rangeStart, rangeEnd)
  }

  return getTrainingWorkoutsForClientInRange(
    coachId,
    memberId,
    rangeStart,
    rangeEnd
  )
}

async function getTrainingWorkoutsForMemberOnly(
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date
): Promise<TrainingWorkoutSummary[]> {
  // Rare: member without coach — reuse coach helper shape via temporary query.
  const coachId = "00000000-0000-0000-0000-000000000000"
  void coachId
  const rows = await db
    .select({
      id: Workout.id,
      title: Workout.title,
      workoutDate: Workout.workoutDate,
      createdById: Workout.createdById,
      status: Workout.status,
      style: Workout.style,
      coachId: Workout.coachId,
    })
    .from(Workout)
    .where(
      and(
        eq(Workout.memberId, memberId),
        ne(Workout.style, "corrective_protocol"),
        gte(Workout.workoutDate, rangeStart),
        lte(Workout.workoutDate, rangeEnd)
      )
    )
    .orderBy(asc(Workout.workoutDate))

  if (rows.length === 0) return []

  // Delegate block enrichment by calling per-coach groups.
  const byCoach = new Map<string, typeof rows>()
  for (const row of rows) {
    const list = byCoach.get(row.coachId) ?? []
    list.push(row)
    byCoach.set(row.coachId, list)
  }

  const results: TrainingWorkoutSummary[] = []
  for (const [cid] of byCoach) {
    const part = await getTrainingWorkoutsForClientInRange(
      cid,
      memberId,
      rangeStart,
      rangeEnd
    )
    results.push(...part)
  }
  return results.sort(
    (a, b) => a.workoutDate.getTime() - b.workoutDate.getTime()
  )
}

export type CreateMemberAdhocResult =
  | { ok: true; workoutId: string }
  | { ok: false; reason: "no_coach" }

export async function createMemberAdhocWorkout(
  memberId: string,
  payload: WorkoutBuilderPayload,
  workoutDate: Date
): Promise<CreateMemberAdhocResult> {
  const coachId = await getCoachIdForMember(memberId)
  if (!coachId) {
    return { ok: false, reason: "no_coach" }
  }

  const workout = await createWorkout({
    coachId,
    memberId,
    createdById: memberId,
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

export async function getMemberAdhocWorkoutForEdit(
  memberId: string,
  workoutId: string
): Promise<WorkoutWithDetails | null> {
  const workout = await getMemberWorkout(memberId, workoutId)
  if (!workout) return null
  if (workout.createdById !== memberId) return null
  if (workout.status !== "scheduled") return null
  return workout
}

export async function updateMemberAdhocWorkout(
  memberId: string,
  workoutId: string,
  payload: WorkoutBuilderPayload,
  workoutDate?: Date
): Promise<WorkoutWithDetails | null> {
  const existing = await getMemberAdhocWorkoutForEdit(memberId, workoutId)
  if (!existing) return null

  const now = new Date()

  await db.transaction(async (tx) => {
    await tx
      .update(Workout)
      .set({
        style: payload.style,
        title: payload.title,
        notes: payload.notes ?? null,
        ...(workoutDate ? { workoutDate } : {}),
        updatedAt: now,
      })
      .where(and(eq(Workout.id, workoutId), eq(Workout.memberId, memberId)))

    await tx.delete(WorkoutBlock).where(eq(WorkoutBlock.workoutId, workoutId))

    for (const block of payload.blocks) {
      const [createdBlock] = await tx
        .insert(WorkoutBlock)
        .values({
          workoutId,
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

      if (block.exercises.length === 0) continue

      await tx.insert(WorkoutBlockExercise).values(
        block.exercises.map((exercise) => ({
          blockId: createdBlock.id,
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
        }))
      )
    }
  })

  return getWorkoutWithDetails(workoutId)
}

export async function startMemberWorkoutLog(
  memberId: string,
  workoutId: string
) {
  await markMissedScheduledWorkoutsForMember(memberId)

  const workout = await getMemberWorkout(memberId, workoutId)
  if (!workout) return null
  if (workout.status === "completed" || workout.status === "no_show") {
    return null
  }

  const existing = await getActiveLogForWorkout(workoutId)
  if (existing[0]) {
    return existing[0]
  }

  if (workout.status !== "scheduled") {
    return null
  }

  if (!isWorkoutDayToday(workout.workoutDate)) {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    const [log] = await tx
      .insert(WorkoutLog)
      .values({
        workoutId,
        coachId: workout.coachId,
        memberId,
        loggedById: memberId,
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

export async function completeMemberWorkoutLog(
  memberId: string,
  logId: string,
  entries: WorkoutLogEntryPayload[],
  notes?: string
) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.memberId, memberId)))
    .limit(1)
  const log = logs[0]
  if (!log || log.status !== "in_progress" || !log.workoutId) {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    await tx
      .delete(WorkoutLogEntry)
      .where(eq(WorkoutLogEntry.workoutLogId, logId))

    if (entries.length) {
      await tx.insert(WorkoutLogEntry).values(
        entries.map((entry) => ({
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
      )
    }

    const [updatedLog] = await tx
      .update(WorkoutLog)
      .set({
        status: "completed",
        completedAt: now,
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

export async function cancelMemberWorkoutLog(memberId: string, logId: string) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.memberId, memberId)))
    .limit(1)
  const log = logs[0]
  if (!log || log.status !== "in_progress") {
    return null
  }

  const now = new Date()

  return db.transaction(async (tx) => {
    await tx
      .delete(WorkoutLogEntry)
      .where(eq(WorkoutLogEntry.workoutLogId, logId))

    const [updatedLog] = await tx
      .update(WorkoutLog)
      .set({
        status: "cancelled",
        updatedAt: now,
      })
      .where(eq(WorkoutLog.id, logId))
      .returning()

    if (log.workoutId) {
      await tx
        .update(Workout)
        .set({ status: "scheduled", updatedAt: now })
        .where(eq(Workout.id, log.workoutId))
    }

    return updatedLog
  })
}

export async function getMemberActiveLogForWorkout(
  memberId: string,
  workoutId: string
) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(
      and(
        eq(WorkoutLog.workoutId, workoutId),
        eq(WorkoutLog.memberId, memberId),
        eq(WorkoutLog.status, "in_progress")
      )
    )
    .limit(1)
  return logs[0] ?? null
}

export async function getMemberWorkoutLogWithEntries(
  memberId: string,
  logId: string
) {
  const logs = await db
    .select()
    .from(WorkoutLog)
    .where(and(eq(WorkoutLog.id, logId), eq(WorkoutLog.memberId, memberId)))
    .limit(1)
  if (!logs[0]) return null
  return getWorkoutLogWithEntries(logId)
}

// --- Sessions ---

export type MemberCalendarSession = {
  id: string
  title: string
  description: string | null
  startsAt: Date
  endsAt: Date
  durationMinutes: number
  location: (typeof SessionLocation.enumValues)[number]
  address: string | null
  meetingUrl: string | null
  workoutId: string | null
  workoutTitle: string | null
  workoutStyle: (typeof WorkoutStyle.enumValues)[number] | null
  workoutStatus: (typeof WorkoutStatus.enumValues)[number] | null
}

export async function getNextCalendarSessionForMember(
  memberId: string,
  now: Date = new Date()
): Promise<MemberCalendarSession | null> {
  const rows = await db
    .select({
      id: CalendarSession.id,
      title: CalendarSession.title,
      description: CalendarSession.description,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(
      and(
        eq(CalendarSession.memberId, memberId),
        gte(CalendarSession.startsAt, now)
      )
    )
    .orderBy(asc(CalendarSession.startsAt))
    .limit(1)

  return rows[0] ?? null
}

export async function listCalendarSessionsForMemberInRange(
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date
): Promise<MemberCalendarSession[]> {
  return db
    .select({
      id: CalendarSession.id,
      title: CalendarSession.title,
      description: CalendarSession.description,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(
      and(
        eq(CalendarSession.memberId, memberId),
        gte(CalendarSession.startsAt, rangeStart),
        lte(CalendarSession.startsAt, rangeEnd)
      )
    )
    .orderBy(asc(CalendarSession.startsAt))
}

export async function listUpcomingAndPastSessionsForMember(
  memberId: string,
  now: Date = new Date(),
  limit = 50
) {
  const upcoming = await db
    .select({
      id: CalendarSession.id,
      title: CalendarSession.title,
      description: CalendarSession.description,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(
      and(
        eq(CalendarSession.memberId, memberId),
        gte(CalendarSession.startsAt, now)
      )
    )
    .orderBy(asc(CalendarSession.startsAt))
    .limit(limit)

  const past = await db
    .select({
      id: CalendarSession.id,
      title: CalendarSession.title,
      description: CalendarSession.description,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(
      and(
        eq(CalendarSession.memberId, memberId),
        lte(CalendarSession.startsAt, now)
      )
    )
    .orderBy(desc(CalendarSession.startsAt))
    .limit(limit)

  return { upcoming, past }
}

export async function getCalendarSessionForMember(
  memberId: string,
  sessionId: string
): Promise<MemberCalendarSession | null> {
  const rows = await db
    .select({
      id: CalendarSession.id,
      title: CalendarSession.title,
      description: CalendarSession.description,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(
      and(
        eq(CalendarSession.id, sessionId),
        eq(CalendarSession.memberId, memberId)
      )
    )
    .limit(1)

  return rows[0] ?? null
}
