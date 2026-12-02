import { and, asc, eq, gte, lte } from "drizzle-orm"

import db from "../db"
import {
  CalendarSession,
  CoachMember,
  SessionLocation,
  User,
  Workout,
  WorkoutLog,
  WorkoutStatus,
  WorkoutStyle,
} from "../db/schema"
import { deleteWorkout } from "./workout.server"

export type CalendarSessionRow = typeof CalendarSession.$inferSelect
export type CalendarSessionInsert = typeof CalendarSession.$inferInsert

export type CalendarSessionWithMember = CalendarSessionRow & {
  memberFirstName: string
  memberLastName: string
}

export type NextCalendarSessionForClient = {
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

export function listCalendarSessionsForCoachInRange(
  coachId: string,
  rangeStart: Date,
  rangeEnd: Date
) {
  return db
    .select({
      id: CalendarSession.id,
      coachId: CalendarSession.coachId,
      memberId: CalendarSession.memberId,
      sessionTypeId: CalendarSession.sessionTypeId,
      workoutId: CalendarSession.workoutId,
      title: CalendarSession.title,
      description: CalendarSession.description,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      address: CalendarSession.address,
      meetingUrl: CalendarSession.meetingUrl,
      startsAt: CalendarSession.startsAt,
      endsAt: CalendarSession.endsAt,
      createdAt: CalendarSession.createdAt,
      updatedAt: CalendarSession.updatedAt,
      memberFirstName: User.firstName,
      memberLastName: User.lastName,
    })
    .from(CalendarSession)
    .innerJoin(User, eq(CalendarSession.memberId, User.id))
    .where(
      and(
        eq(CalendarSession.coachId, coachId),
        gte(CalendarSession.startsAt, rangeStart),
        lte(CalendarSession.startsAt, rangeEnd)
      )
    )
    .orderBy(asc(CalendarSession.startsAt))
}

export function getCalendarSessionForCoach(coachId: string, sessionId: string) {
  return db
    .select()
    .from(CalendarSession)
    .where(
      and(
        eq(CalendarSession.id, sessionId),
        eq(CalendarSession.coachId, coachId)
      )
    )
    .limit(1)
}

export async function getNextCalendarSessionForClient(
  coachId: string,
  memberId: string,
  now: Date = new Date()
): Promise<NextCalendarSessionForClient | null> {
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
        eq(CalendarSession.coachId, coachId),
        eq(CalendarSession.memberId, memberId),
        gte(CalendarSession.startsAt, now)
      )
    )
    .orderBy(asc(CalendarSession.startsAt))
    .limit(1)

  return rows[0] ?? null
}

export async function assertMemberBelongsToCoach(
  coachId: string,
  memberId: string
) {
  const [row] = await db
    .select({ id: CoachMember.id })
    .from(CoachMember)
    .where(
      and(eq(CoachMember.coachId, coachId), eq(CoachMember.memberId, memberId))
    )
    .limit(1)
  return Boolean(row)
}

export async function assertWorkoutBelongsToCoachMember(
  coachId: string,
  memberId: string,
  workoutId: string
) {
  const [row] = await db
    .select({ id: Workout.id })
    .from(Workout)
    .where(
      and(
        eq(Workout.id, workoutId),
        eq(Workout.coachId, coachId),
        eq(Workout.memberId, memberId)
      )
    )
    .limit(1)
  return Boolean(row)
}

export function listMemberWorkoutsForLink(coachId: string, memberId: string) {
  return db
    .select({
      id: Workout.id,
      title: Workout.title,
      workoutDate: Workout.workoutDate,
      status: Workout.status,
    })
    .from(Workout)
    .where(and(eq(Workout.coachId, coachId), eq(Workout.memberId, memberId)))
    .orderBy(asc(Workout.workoutDate))
}

export async function createCalendarSession(
  input: Omit<CalendarSessionInsert, "id" | "createdAt" | "updatedAt">
) {
  const now = new Date()
  const [row] = await db
    .insert(CalendarSession)
    .values({
      ...input,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
  return row
}

export async function updateCalendarSession(
  coachId: string,
  sessionId: string,
  input: Partial<
    Omit<CalendarSessionInsert, "id" | "coachId" | "createdAt" | "updatedAt">
  >
) {
  const [row] = await db
    .update(CalendarSession)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(CalendarSession.id, sessionId),
        eq(CalendarSession.coachId, coachId)
      )
    )
    .returning()
  return row
}

export async function deleteCalendarSession(coachId: string, sessionId: string) {
  const existing = await getCalendarSessionForCoach(coachId, sessionId)
  const session = existing[0]
  if (!session) return null

  const linkedWorkoutId = session.workoutId

  const [row] = await db
    .delete(CalendarSession)
    .where(
      and(
        eq(CalendarSession.id, sessionId),
        eq(CalendarSession.coachId, coachId)
      )
    )
    .returning()

  if (linkedWorkoutId) {
    const workouts = await db
      .select({
        id: Workout.id,
        status: Workout.status,
      })
      .from(Workout)
      .where(
        and(
          eq(Workout.id, linkedWorkoutId),
          eq(Workout.coachId, coachId),
          eq(Workout.memberId, session.memberId)
        )
      )
      .limit(1)
    const workout = workouts[0]
    if (
      workout &&
      (workout.status === "scheduled" || workout.status === "in_progress")
    ) {
      const completedLogs = await db
        .select({ id: WorkoutLog.id })
        .from(WorkoutLog)
        .where(
          and(
            eq(WorkoutLog.workoutId, workout.id),
            eq(WorkoutLog.status, "completed")
          )
        )
        .limit(1)
      if (completedLogs.length === 0) {
        await deleteWorkout(workout.id)
      }
    }
  }

  return row
}
