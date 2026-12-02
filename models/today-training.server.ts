import { and, asc, eq, gte, lte, ne, or } from "drizzle-orm"

import {
  formatDateInputInTimeZone,
  zonedEndOfDayToUtc,
  zonedStartOfDayToUtc,
} from "~/lib/calendar-time"
import db from "../db"
import {
  CalendarSession,
  SessionLocation,
  Workout,
  WorkoutStatus,
  WorkoutStyle,
} from "../db/schema"

export type TodayTrainingSession = {
  kind: "session"
  sessionId: string
  title: string
  startsAt: Date
  durationMinutes: number
  location: (typeof SessionLocation.enumValues)[number]
  workoutId: string | null
  workoutTitle: string | null
  workoutStyle: (typeof WorkoutStyle.enumValues)[number] | null
  workoutStatus: (typeof WorkoutStatus.enumValues)[number] | null
}

export type TodayTrainingWorkout = {
  kind: "workout"
  workoutId: string
  title: string | null
  workoutDate: Date
  style: (typeof WorkoutStyle.enumValues)[number]
  status: (typeof WorkoutStatus.enumValues)[number]
}

export type TodayTrainingItem =
  | TodayTrainingSession
  | TodayTrainingWorkout
  | { kind: "none" }

function getServerTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
}

function getDayBounds(now: Date) {
  const zone = getServerTimeZone()
  const today = formatDateInputInTimeZone(now, zone)
  return {
    start: zonedStartOfDayToUtc(today, zone),
    end: zonedEndOfDayToUtc(today, zone),
  }
}

async function getTodaySessionForMember(
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date,
  coachId?: string
): Promise<TodayTrainingSession | null> {
  const conditions = [
    eq(CalendarSession.memberId, memberId),
    gte(CalendarSession.startsAt, rangeStart),
    lte(CalendarSession.startsAt, rangeEnd),
  ]
  if (coachId) {
    conditions.push(eq(CalendarSession.coachId, coachId))
  }

  const rows = await db
    .select({
      sessionId: CalendarSession.id,
      title: CalendarSession.title,
      startsAt: CalendarSession.startsAt,
      durationMinutes: CalendarSession.durationMinutes,
      location: CalendarSession.location,
      workoutId: CalendarSession.workoutId,
      workoutTitle: Workout.title,
      workoutStyle: Workout.style,
      workoutStatus: Workout.status,
    })
    .from(CalendarSession)
    .leftJoin(Workout, eq(CalendarSession.workoutId, Workout.id))
    .where(and(...conditions))
    .orderBy(asc(CalendarSession.startsAt))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  return {
    kind: "session",
    sessionId: row.sessionId,
    title: row.title,
    startsAt: row.startsAt,
    durationMinutes: row.durationMinutes,
    location: row.location,
    workoutId: row.workoutId,
    workoutTitle: row.workoutTitle,
    workoutStyle: row.workoutStyle,
    workoutStatus: row.workoutStatus,
  }
}

async function getTodayWorkoutForMember(
  memberId: string,
  rangeStart: Date,
  rangeEnd: Date,
  coachId?: string
): Promise<TodayTrainingWorkout | null> {
  const conditions = [
    eq(Workout.memberId, memberId),
    or(eq(Workout.status, "scheduled"), eq(Workout.status, "in_progress")),
    gte(Workout.workoutDate, rangeStart),
    lte(Workout.workoutDate, rangeEnd),
    ne(Workout.style, "corrective_protocol"),
  ]
  if (coachId) {
    conditions.push(eq(Workout.coachId, coachId))
  }

  const rows = await db
    .select()
    .from(Workout)
    .where(and(...conditions))
    .orderBy(asc(Workout.workoutDate))
    .limit(1)

  const workout = rows[0]
  if (!workout) return null

  return {
    kind: "workout",
    workoutId: workout.id,
    title: workout.title,
    workoutDate: workout.workoutDate,
    style: workout.style,
    status: workout.status,
  }
}

export async function getTodayTrainingForMember(
  memberId: string,
  now: Date = new Date()
): Promise<TodayTrainingItem> {
  const { start, end } = getDayBounds(now)
  const session = await getTodaySessionForMember(memberId, start, end)
  if (session) return session

  const workout = await getTodayWorkoutForMember(memberId, start, end)
  if (workout) return workout

  return { kind: "none" }
}

export async function getTodayTrainingForClient(
  coachId: string,
  memberId: string,
  now: Date = new Date()
): Promise<TodayTrainingItem> {
  const { start, end } = getDayBounds(now)
  const session = await getTodaySessionForMember(memberId, start, end, coachId)
  if (session) return session

  const workout = await getTodayWorkoutForMember(memberId, start, end, coachId)
  if (workout) return workout

  return { kind: "none" }
}
