import { addDays, startOfWeek } from "date-fns"
import { TZDate } from "@date-fns/tz"

import {
  formatDateInputInTimeZone,
  zonedEndOfDayToUtc,
  zonedStartOfDayToUtc,
} from "~/lib/calendar-time"

export type TrainingSpanWeeks = 1 | 2 | 4

export function getServerTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
}

export function parseTrainingSpan(raw: string | null): TrainingSpanWeeks {
  if (raw === "2") return 2
  if (raw === "4") return 4
  return 1
}

function localDateFromInput(dateInput: string, timeZone: string) {
  const [year, month, day] = dateInput.split("-").map(Number)
  return new TZDate(year, month - 1, day, timeZone)
}

/** Monday-based local week start as YYYY-MM-DD in the given timezone. */
export function startOfWeekDateInput(
  date: Date,
  timeZone: string = getServerTimeZone()
): string {
  const local = new TZDate(date.getTime(), timeZone)
  const weekStart = startOfWeek(local, { weekStartsOn: 1 })
  return formatDateInputInTimeZone(weekStart, timeZone)
}

export function parseTrainingAnchor(
  raw: string | null,
  timeZone: string = getServerTimeZone()
): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return startOfWeekDateInput(zonedStartOfDayToUtc(raw, timeZone), timeZone)
  }
  return startOfWeekDateInput(new Date(), timeZone)
}

export function getTrainingRangeBounds(
  anchorDate: string,
  spanWeeks: TrainingSpanWeeks,
  timeZone: string = getServerTimeZone()
) {
  const start = zonedStartOfDayToUtc(anchorDate, timeZone)
  const dayCount = spanWeeks * 7
  const days: string[] = []
  for (let i = 0; i < dayCount; i++) {
    days.push(
      formatDateInputInTimeZone(
        addDays(localDateFromInput(anchorDate, timeZone), i),
        timeZone
      )
    )
  }
  const endDate = days[days.length - 1]!
  const end = zonedEndOfDayToUtc(endDate, timeZone)

  return { start, end, endDate, days, timeZone }
}

export function shiftTrainingAnchor(
  anchorDate: string,
  spanWeeks: TrainingSpanWeeks,
  direction: -1 | 1,
  timeZone: string = getServerTimeZone()
): string {
  const shifted = addDays(
    localDateFromInput(anchorDate, timeZone),
    direction * spanWeeks * 7
  )
  return formatDateInputInTimeZone(shifted, timeZone)
}

export function formatTrainingRangeLabel(
  startDate: string,
  endDate: string
): string {
  const start = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  const startLabel = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
  const endLabel = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
  return `${startLabel} – ${endLabel}`
}

export function getTrainingDisplayStatus(
  status: "scheduled" | "in_progress" | "completed" | "no_show",
  workoutDate: Date,
  now: Date = new Date()
): "scheduled" | "in_progress" | "completed" | "missed" | "no_show" {
  if (status === "completed") return "completed"
  if (status === "no_show") return "no_show"
  if (status === "in_progress") return "in_progress"
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  if (workoutDate < startOfToday) return "missed"
  return "scheduled"
}

export const trainingDisplayStatusLabels = {
  scheduled: "Upcoming",
  in_progress: "In progress",
  completed: "Completed",
  missed: "Missed",
  no_show: "No show",
} as const

export const trainingKindLabels = {
  session: "Session",
  assigned: "Assigned workout",
} as const
