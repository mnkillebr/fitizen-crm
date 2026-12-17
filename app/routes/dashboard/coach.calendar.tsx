import { useEffect, useMemo, useState } from "react"
import { useActionData, useLoaderData, useSearchParams } from "react-router"

import type { Route } from "./+types/coach.calendar"
import { AvailabilityForm } from "~/components/calendar/availability-form"
import { BlockedTimeForm } from "~/components/calendar/blocked-time-form"
import { CalendarAddMenu } from "~/components/calendar/calendar-add-menu"
import type {
  CalendarAvailabilitySchedule,
  CalendarBlockedEvent,
  CalendarEvent,
  CalendarSessionEvent,
  CalendarView,
} from "~/components/calendar/calendar-types"
import {
  CoachCalendar,
  type CalendarSlotSelection,
} from "~/components/calendar/coach-calendar"
import { SessionForm } from "~/components/calendar/session-form"
import {
  expandAvailabilityBands,
  getViewRange,
} from "~/components/calendar/calendar-utils"
import { requireApprovedCoach } from "~/lib/auth.server"
import {
  blockedTimeFormToUtcRange,
  flattenFieldErrors,
  parseAvailabilityFormData,
  parseBlockedTimeFormData,
  parseSessionFormData,
  sessionFormToUtcRange,
} from "~/lib/calendar-form"
import { getBrowserTimeZone } from "~/lib/calendar-time"
import { useIsMobile } from "~/hooks/use-mobile"
import {
  createAvailabilitySchedule,
  deleteAvailabilitySchedule,
  listAvailabilitySchedulesForCoach,
  updateAvailabilitySchedule,
} from "../../../models/availability.server"
import {
  createBlockedTime,
  deleteBlockedTime,
  listBlockedTimesForCoachInRange,
  updateBlockedTime,
} from "../../../models/blocked-time.server"
import {
  assertMemberBelongsToCoach,
  createCalendarSession,
  deleteCalendarSession,
  listCalendarSessionsForCoachInRange,
  updateCalendarSession,
} from "../../../models/calendar-session.server"
import { getCoachClientRows } from "../../../models/client.server"
import {
  createSessionType,
  listSessionTypesForCoach,
} from "../../../models/session-type.server"
import { updateUserTimeZone } from "../../../models/user.server"
import {
  assignTemplateToClient,
  getCoachWorkoutTemplates,
} from "../../../models/workout-template.server"

type ActionResult = {
  ok?: boolean
  formError?: string
  fieldErrors?: Record<string, string | undefined>
  intent?: string
}

function parseAnchorDate(value: string | null) {
  if (!value) return new Date()
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? new Date() : date
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const url = new URL(request.url)
  const viewParam = url.searchParams.get("view")
  const view: CalendarView =
    viewParam === "day" || viewParam === "week" || viewParam === "month"
      ? viewParam
      : "week"
  const anchor = parseAnchorDate(url.searchParams.get("date"))
  const { start, end } = getViewRange(anchor, view)

  const clients = await getCoachClientRows(user.id)
  const activeClients = clients.filter((client) => client.status === "active")

  const [sessionTypes, sessions, blockedTimes, schedules, workoutTemplates] =
    await Promise.all([
      listSessionTypesForCoach(user.id),
      listCalendarSessionsForCoachInRange(user.id, start, end),
      listBlockedTimesForCoachInRange(user.id, start, end),
      listAvailabilitySchedulesForCoach(user.id),
      getCoachWorkoutTemplates(user.id),
    ])

  return {
    timeZone: user.timeZone,
    clients: activeClients.map((client) => ({
      id: client.id,
      name: client.name,
    })),
    sessionTypes: sessionTypes.map((type) => ({
      id: type.id,
      name: type.name,
      durationMinutes: type.durationMinutes,
      location: type.location,
      address: type.address,
      meetingUrl: type.meetingUrl,
      description: type.description,
    })),
    sessions: sessions.map(
      (session): CalendarSessionEvent => ({
        id: session.id,
        kind: "session",
        title: session.title,
        memberId: session.memberId,
        memberName: `${session.memberFirstName} ${session.memberLastName}`.trim(),
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        durationMinutes: session.durationMinutes,
        location: session.location,
        address: session.address,
        meetingUrl: session.meetingUrl,
        description: session.description,
        sessionTypeId: session.sessionTypeId,
        workoutId: session.workoutId,
      })
    ),
    blockedTimes: blockedTimes.map(
      (block): CalendarBlockedEvent => ({
        id: block.id,
        kind: "blocked",
        title: block.title,
        allDay: block.allDay,
        startsAt: block.startsAt.toISOString(),
        endsAt: block.endsAt.toISOString(),
      })
    ),
    schedules: schedules.map(
      (schedule): CalendarAvailabilitySchedule => ({
        id: schedule.id,
        name: schedule.name,
        timeZone: schedule.timeZone,
        days: schedule.days.map((day) => ({
          dayOfWeek: day.dayOfWeek,
          isAvailable: day.isAvailable,
          slots: day.slots.map((slot) => ({
            startMinute: slot.startMinute,
            endMinute: slot.endMinute,
          })),
        })),
      })
    ),
    workoutTemplates: workoutTemplates.map((template) => ({
      id: template.id,
      title: template.title,
      style: template.style,
    })),
    view,
    date: url.searchParams.get("date"),
  }
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const formData = await request.formData()
  const intent = formData.get("intent")?.toString() ?? ""

  const persistTimeZone = async (timeZone: string) => {
    if (!user.timeZone && timeZone) {
      await updateUserTimeZone(user.id, timeZone)
    }
  }

  if (intent === "create-session" || intent === "update-session") {
    const parsed = parseSessionFormData(formData)
    if (!parsed.success) {
      return {
        intent,
        fieldErrors: flattenFieldErrors(parsed.error),
      } satisfies ActionResult
    }

    const values = parsed.data
    await persistTimeZone(values.timeZone)

    const memberOk = await assertMemberBelongsToCoach(user.id, values.memberId)
    if (!memberOk) {
      return { intent, formError: "Select a valid client." } satisfies ActionResult
    }

    let sessionTypeId = values.sessionTypeId
    if (values.typeMode === "new_type") {
      const createdType = await createSessionType({
        coachId: user.id,
        name: values.newTypeName!,
        durationMinutes: values.durationMinutes,
        location: values.location,
        address: values.location === "in_person" ? values.address : null,
        meetingUrl: values.location === "video_call" ? values.meetingUrl : null,
        description: values.description,
      })
      sessionTypeId = createdType.id
    } else if (values.typeMode === "custom") {
      sessionTypeId = undefined
    }

    const { startsAt, endsAt } = sessionFormToUtcRange(values)

    let workoutId: string | null | undefined
    if (values.workoutTemplateId) {
      const assigned = await assignTemplateToClient(
        user.id,
        values.workoutTemplateId,
        values.memberId,
        startsAt
      )
      if (!assigned.ok) {
        return {
          intent,
          formError:
            assigned.reason === "client_not_found"
              ? "Select a valid client."
              : "Select a valid workout template.",
        } satisfies ActionResult
      }
      workoutId = assigned.workoutId
    } else if (intent === "create-session") {
      workoutId = null
    }

    const payload = {
      memberId: values.memberId,
      sessionTypeId: sessionTypeId ?? null,
      ...(workoutId !== undefined ? { workoutId } : {}),
      title: values.title,
      description: values.description ?? null,
      durationMinutes: values.durationMinutes,
      location: values.location,
      address: values.location === "in_person" ? values.address ?? null : null,
      meetingUrl:
        values.location === "video_call" ? values.meetingUrl ?? null : null,
      startsAt,
      endsAt,
    }

    if (intent === "update-session") {
      if (!values.id) {
        return { intent, formError: "Missing session id." } satisfies ActionResult
      }
      await updateCalendarSession(user.id, values.id, payload)
    } else {
      await createCalendarSession({
        coachId: user.id,
        ...payload,
        workoutId: workoutId ?? null,
      })
    }

    return { ok: true, intent } satisfies ActionResult
  }

  if (intent === "delete-session" || intent === "cancel-session") {
    const id = formData.get("id")?.toString()
    if (!id) {
      return { intent, formError: "Missing session id." } satisfies ActionResult
    }
    await deleteCalendarSession(user.id, id, {
      deleteLinkedWorkout: intent === "delete-session",
    })
    return { ok: true, intent } satisfies ActionResult
  }

  if (intent === "create-availability" || intent === "update-availability") {
    const parsed = parseAvailabilityFormData(formData)
    if (!parsed.success) {
      return {
        intent,
        fieldErrors: flattenFieldErrors(parsed.error),
      } satisfies ActionResult
    }
    await persistTimeZone(parsed.data.timeZone)

    if (intent === "update-availability") {
      if (!parsed.data.id) {
        return {
          intent,
          formError: "Missing schedule id.",
        } satisfies ActionResult
      }
      await updateAvailabilitySchedule(user.id, parsed.data.id, parsed.data)
    } else {
      await createAvailabilitySchedule(user.id, parsed.data)
    }
    return { ok: true, intent } satisfies ActionResult
  }

  if (intent === "delete-availability") {
    const id = formData.get("id")?.toString()
    if (!id) {
      return { intent, formError: "Missing schedule id." } satisfies ActionResult
    }
    await deleteAvailabilitySchedule(user.id, id)
    return { ok: true, intent } satisfies ActionResult
  }

  if (intent === "create-block" || intent === "update-block") {
    const parsed = parseBlockedTimeFormData(formData)
    if (!parsed.success) {
      return {
        intent,
        fieldErrors: flattenFieldErrors(parsed.error),
      } satisfies ActionResult
    }
    await persistTimeZone(parsed.data.timeZone)
    const range = blockedTimeFormToUtcRange(parsed.data)
    const payload = {
      title: parsed.data.title ?? null,
      allDay: parsed.data.allDay,
      startsAt: range.startsAt,
      endsAt: range.endsAt,
    }

    if (intent === "update-block") {
      if (!parsed.data.id) {
        return { intent, formError: "Missing blocked time id." } satisfies ActionResult
      }
      await updateBlockedTime(user.id, parsed.data.id, payload)
    } else {
      await createBlockedTime({
        coachId: user.id,
        ...payload,
      })
    }
    return { ok: true, intent } satisfies ActionResult
  }

  if (intent === "delete-block") {
    const id = formData.get("id")?.toString()
    if (!id) {
      return { intent, formError: "Missing blocked time id." } satisfies ActionResult
    }
    await deleteBlockedTime(user.id, id)
    return { ok: true, intent } satisfies ActionResult
  }

  return { formError: "Unknown action." } satisfies ActionResult
}

export default function CoachCalendarPage() {
  const data = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [searchParams, setSearchParams] = useSearchParams()
  const isMobile = useIsMobile()

  const [timeZone, setTimeZone] = useState(
    data.timeZone || getBrowserTimeZone()
  )
  const [sessionOpen, setSessionOpen] = useState(false)
  const [availabilityOpen, setAvailabilityOpen] = useState(false)
  const [blockedOpen, setBlockedOpen] = useState(false)
  const [slotDefaults, setSlotDefaults] =
    useState<CalendarSlotSelection | null>(null)
  const [editingSession, setEditingSession] =
    useState<CalendarSessionEvent | null>(null)
  const [editingSchedule, setEditingSchedule] =
    useState<CalendarAvailabilitySchedule | null>(null)
  const [editingBlock, setEditingBlock] = useState<CalendarBlockedEvent | null>(
    null
  )

  useEffect(() => {
    if (!data.timeZone) {
      setTimeZone(getBrowserTimeZone())
    }
  }, [data.timeZone])

  useEffect(() => {
    if (!searchParams.get("view")) {
      const next = new URLSearchParams(searchParams)
      next.set("view", isMobile ? "day" : "week")
      setSearchParams(next, { replace: true })
    }
  }, [isMobile, searchParams, setSearchParams])

  useEffect(() => {
    if (actionData && "ok" in actionData && actionData.ok) {
      setSessionOpen(false)
      setAvailabilityOpen(false)
      setBlockedOpen(false)
      setSlotDefaults(null)
      setEditingSession(null)
      setEditingSchedule(null)
      setEditingBlock(null)
    }
  }, [actionData])

  const view = (searchParams.get("view") as CalendarView) || (isMobile ? "day" : "week")
  const anchor = parseAnchorDate(searchParams.get("date"))

  const events = useMemo(() => {
    const days = getViewRange(anchor, view)
    const dayList: Date[] = []
    for (
      let cursor = new Date(days.start);
      cursor <= days.end;
      cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000)
    ) {
      dayList.push(new Date(cursor))
    }

    const availability = expandAvailabilityBands(
      data.schedules,
      dayList,
      timeZone
    )

    return [
      ...data.sessions,
      ...data.blockedTimes,
      ...availability,
    ] satisfies CalendarEvent[]
  }, [anchor, view, data.sessions, data.blockedTimes, data.schedules, timeZone])

  const updateParams = (nextView: CalendarView, nextAnchor: Date) => {
    const next = new URLSearchParams(searchParams)
    next.set("view", nextView)
    next.set(
      "date",
      `${nextAnchor.getFullYear()}-${String(nextAnchor.getMonth() + 1).padStart(2, "0")}-${String(nextAnchor.getDate()).padStart(2, "0")}`
    )
    setSearchParams(next)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Calendar</h1>
          <p className="mt-2 text-muted-foreground">
            Manage sessions, availability, and blocked time.
          </p>
        </div>
        <CalendarAddMenu
          onAddSession={() => {
            setEditingSession(null)
            setSlotDefaults(null)
            setSessionOpen(true)
          }}
          onAddAvailability={() => {
            setEditingSchedule(null)
            setAvailabilityOpen(true)
          }}
          onAddBlockedTime={() => {
            setEditingBlock(null)
            setBlockedOpen(true)
          }}
        />
      </div>

      {data.schedules.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {data.schedules.map((schedule) => (
            <button
              key={schedule.id}
              type="button"
              className="rounded-full border border-border/60 px-3 py-1 text-xs hover:bg-muted/40"
              onClick={() => {
                setEditingSchedule(schedule)
                setAvailabilityOpen(true)
              }}
            >
              {schedule.name}
            </button>
          ))}
        </div>
      ) : null}

      <CoachCalendar
        view={view}
        onViewChange={(nextView) => updateParams(nextView, anchor)}
        anchor={anchor}
        onAnchorChange={(nextAnchor) => updateParams(view, nextAnchor)}
        events={events}
        timeZone={timeZone}
        onEventClick={(event) => {
          if (event.kind === "session") {
            setSlotDefaults(null)
            setEditingSession(event)
            setSessionOpen(true)
          } else if (event.kind === "blocked") {
            setEditingBlock(event)
            setBlockedOpen(true)
          } else {
            const schedule = data.schedules.find(
              (item) => item.id === event.scheduleId
            )
            if (schedule) {
              setEditingSchedule(schedule)
              setAvailabilityOpen(true)
            }
          }
        }}
        onSlotClick={(slot) => {
          setEditingSession(null)
          setSlotDefaults(slot)
          setSessionOpen(true)
        }}
      />

      <SessionForm
        open={sessionOpen}
        onOpenChange={(open) => {
          setSessionOpen(open)
          if (!open) setSlotDefaults(null)
        }}
        timeZone={timeZone}
        clients={data.clients}
        sessionTypes={data.sessionTypes}
        workoutTemplates={data.workoutTemplates}
        editing={editingSession}
        defaultStartDate={slotDefaults?.date}
        defaultStartTime={slotDefaults?.time}
        fieldErrors={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-session" ||
            actionData.intent === "update-session")
            ? actionData.fieldErrors
            : undefined
        }
        formError={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-session" ||
            actionData.intent === "update-session")
            ? actionData.formError
            : undefined
        }
      />

      <AvailabilityForm
        open={availabilityOpen}
        onOpenChange={setAvailabilityOpen}
        timeZone={timeZone}
        editing={editingSchedule}
        fieldErrors={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-availability" ||
            actionData.intent === "update-availability")
            ? actionData.fieldErrors
            : undefined
        }
        formError={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-availability" ||
            actionData.intent === "update-availability")
            ? actionData.formError
            : undefined
        }
      />

      <BlockedTimeForm
        open={blockedOpen}
        onOpenChange={setBlockedOpen}
        timeZone={timeZone}
        editing={editingBlock}
        fieldErrors={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-block" ||
            actionData.intent === "update-block")
            ? actionData.fieldErrors
            : undefined
        }
        formError={
          actionData &&
          "intent" in actionData &&
          (actionData.intent === "create-block" ||
            actionData.intent === "update-block")
            ? actionData.formError
            : undefined
        }
      />
    </div>
  )
}
