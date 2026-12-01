export type CalendarView = "day" | "week" | "month"

export type CalendarSessionEvent = {
  id: string
  kind: "session"
  title: string
  memberId: string
  memberName: string
  startsAt: string
  endsAt: string
  durationMinutes: number
  location: "in_person" | "phone" | "video_call"
  address: string | null
  meetingUrl: string | null
  description: string | null
  sessionTypeId: string | null
  workoutId: string | null
}

export type CalendarBlockedEvent = {
  id: string
  kind: "blocked"
  title: string | null
  allDay: boolean
  startsAt: string
  endsAt: string
}

export type CalendarAvailabilityBand = {
  id: string
  kind: "availability"
  scheduleId: string
  scheduleName: string
  startsAt: string
  endsAt: string
}

export type CalendarEvent =
  | CalendarSessionEvent
  | CalendarBlockedEvent
  | CalendarAvailabilityBand

export type CalendarClientOption = {
  id: string
  name: string
}

export type CalendarSessionTypeOption = {
  id: string
  name: string
  durationMinutes: number
  location: "in_person" | "phone" | "video_call"
  address: string | null
  meetingUrl: string | null
  description: string | null
}

export type CalendarWorkoutOption = {
  id: string
  memberId: string
  title: string | null
  workoutDate: string
}

export type CalendarAvailabilitySchedule = {
  id: string
  name: string
  timeZone: string
  days: Array<{
    dayOfWeek: number
    isAvailable: boolean
    slots: Array<{ startMinute: number; endMinute: number }>
  }>
}
