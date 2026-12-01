import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns"

import type { CalendarEvent, CalendarView } from "~/components/calendar/calendar-types"
import {
  availabilitySlotToUtcRange,
  formatDateInputInTimeZone,
} from "~/lib/calendar-time"
import type { CalendarAvailabilitySchedule } from "~/components/calendar/calendar-types"

export function getViewRange(anchor: Date, view: CalendarView) {
  if (view === "day") {
    const start = new Date(anchor)
    start.setHours(0, 0, 0, 0)
    const end = new Date(anchor)
    end.setHours(23, 59, 59, 999)
    return { start, end }
  }

  if (view === "week") {
    const start = startOfWeek(anchor, { weekStartsOn: 0 })
    const end = endOfWeek(anchor, { weekStartsOn: 0 })
    return { start, end }
  }

  const monthStart = startOfMonth(anchor)
  const monthEnd = endOfMonth(anchor)
  return {
    start: startOfWeek(monthStart, { weekStartsOn: 0 }),
    end: endOfWeek(monthEnd, { weekStartsOn: 0 }),
  }
}

export function shiftAnchor(anchor: Date, view: CalendarView, direction: -1 | 1) {
  if (view === "day") return addDays(anchor, direction)
  if (view === "week") return addDays(anchor, direction * 7)
  return addMonths(anchor, direction)
}

export function getDaysForView(anchor: Date, view: CalendarView) {
  const { start, end } = getViewRange(anchor, view)
  return eachDayOfInterval({ start, end })
}

export function eventOverlapsDay(event: CalendarEvent, day: Date) {
  const startsAt = new Date(event.startsAt)
  const endsAt = new Date(event.endsAt)
  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(day)
  dayEnd.setHours(23, 59, 59, 999)
  return startsAt <= dayEnd && endsAt >= dayStart
}

export function eventsForDay(events: CalendarEvent[], day: Date) {
  return events.filter((event) => eventOverlapsDay(event, day))
}

export function formatHourLabel(hour: number) {
  const date = new Date()
  date.setHours(hour, 0, 0, 0)
  return format(date, "h a")
}

export function minuteToTopPercent(minute: number) {
  return (minute / (24 * 60)) * 100
}

export function durationToHeightPercent(startMinute: number, endMinute: number) {
  return Math.max(((endMinute - startMinute) / (24 * 60)) * 100, 1.2)
}

export function getLocalMinuteOfDay(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0")
  const minute = Number(
    parts.find((part) => part.type === "minute")?.value ?? "0"
  )
  return hour * 60 + minute
}

export function expandAvailabilityBands(
  schedules: CalendarAvailabilitySchedule[],
  days: Date[],
  displayTimeZone: string
) {
  const bands: CalendarEvent[] = []

  for (const day of days) {
    const dayOfWeek = day.getDay()
    const localDate = formatDateInputInTimeZone(day, displayTimeZone)

    for (const schedule of schedules) {
      const scheduleDay = schedule.days.find((item) => item.dayOfWeek === dayOfWeek)
      if (!scheduleDay?.isAvailable) continue

      for (const slot of scheduleDay.slots) {
        const range = availabilitySlotToUtcRange(
          localDate,
          slot.startMinute,
          slot.endMinute,
          schedule.timeZone
        )
        bands.push({
          id: `${schedule.id}-${localDate}-${slot.startMinute}`,
          kind: "availability",
          scheduleId: schedule.id,
          scheduleName: schedule.name,
          startsAt: range.startsAt.toISOString(),
          endsAt: range.endsAt.toISOString(),
        })
      }
    }
  }

  return bands
}

export function viewTitle(anchor: Date, view: CalendarView) {
  if (view === "day") return format(anchor, "EEEE, MMM d, yyyy")
  if (view === "week") {
    const { start, end } = getViewRange(anchor, view)
    if (isSameMonth(start, end)) {
      return `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`
    }
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`
  }
  return format(anchor, "MMMM yyyy")
}

export function isToday(day: Date) {
  return isSameDay(day, new Date())
}
