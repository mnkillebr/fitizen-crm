import { TZDate } from "@date-fns/tz"
import { addDays, endOfDay, startOfDay } from "date-fns"

/** Convert a local calendar date + HH:mm in `timeZone` to a UTC Date. */
export function zonedDateTimeToUtc(
  date: string,
  time: string,
  timeZone: string
): Date {
  const [year, month, day] = date.split("-").map(Number)
  const [hour, minute] = time.split(":").map(Number)
  const local = new TZDate(year, month - 1, day, hour, minute, 0, 0, timeZone)
  return new Date(local.getTime())
}

/** Convert a local calendar date to start-of-day UTC for that timezone. */
export function zonedStartOfDayToUtc(date: string, timeZone: string): Date {
  return zonedDateTimeToUtc(date, "00:00", timeZone)
}

/** Convert a local calendar date to end-of-day UTC for that timezone. */
export function zonedEndOfDayToUtc(date: string, timeZone: string): Date {
  const [year, month, day] = date.split("-").map(Number)
  const local = endOfDay(new TZDate(year, month - 1, day, timeZone))
  return new Date(local.getTime())
}

/** Inclusive multi-day all-day range in a timezone → UTC bounds. */
export function zonedAllDayRangeToUtc(
  startDate: string,
  endDate: string,
  timeZone: string
): { startsAt: Date; endsAt: Date } {
  return {
    startsAt: zonedStartOfDayToUtc(startDate, timeZone),
    endsAt: zonedEndOfDayToUtc(endDate, timeZone),
  }
}

export function addMinutesToDate(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000)
}

export function formatDateInputInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function formatTimeInputInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00"
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00"
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`
}

export function minuteOfDayToTimeLabel(minute: number): string {
  const hours = Math.floor(minute / 60)
  const minutes = minute % 60
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}

export function timeLabelToMinuteOfDay(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

/** Expand weekly availability slots into concrete UTC ranges for a local day. */
export function availabilitySlotToUtcRange(
  localDate: string,
  startMinute: number,
  endMinute: number,
  timeZone: string
): { startsAt: Date; endsAt: Date } {
  return {
    startsAt: zonedDateTimeToUtc(
      localDate,
      minuteOfDayToTimeLabel(startMinute),
      timeZone
    ),
    endsAt: zonedDateTimeToUtc(
      localDate,
      minuteOfDayToTimeLabel(endMinute),
      timeZone
    ),
  }
}

export function getBrowserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
}

export function startOfLocalDayInTimeZone(date: Date, timeZone: string): Date {
  const dateInput = formatDateInputInTimeZone(date, timeZone)
  return zonedStartOfDayToUtc(dateInput, timeZone)
}

export function addLocalDays(date: Date, days: number, timeZone: string): Date {
  const shifted = addDays(
    startOfDay(new TZDate(date.getTime(), timeZone)),
    days
  )
  return new Date(shifted.getTime())
}
