import { ArrowLeftIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useSearchParams,
} from "react-router"
import { useEffect, useState } from "react"

import type { Route } from "./+types/coach.client.$clientId.training"
import { TrainingWeekPlanner } from "~/components/training/training-week-planner"
import { Button } from "~/components/ui/button"
import { requireApprovedCoach } from "~/lib/auth.server"
import { SESSION_DURATIONS, SESSION_LOCATIONS } from "~/lib/calendar-form"
import { formatDateInputInTimeZone } from "~/lib/calendar-time"
import {
  getServerTimeZone,
  getTrainingRangeBounds,
  parseTrainingAnchor,
  parseTrainingSpan,
} from "~/lib/training-week"
import {
  listUnlinkedCalendarSessionsForMemberInRange,
  scheduleSessionFromWorkout,
} from "../../../models/calendar-session.server"
import { getCoachClientById } from "../../../models/client.server"
import { getLatestTrainingProgram } from "../../../models/training-program.server"
import { updateUserTimeZone } from "../../../models/user.server"
import {
  assignTemplateToClient,
  getCoachWorkoutTemplates,
} from "../../../models/workout-template.server"
import { getTrainingWorkoutsForClientInRange } from "../../../models/workout.server"

type ActionData = {
  assignError?: string
  scheduleError?: string
  scheduledSession?: boolean
} | null

function resolveCoachTimeZone(timeZone: string | null | undefined) {
  return timeZone?.trim() || getServerTimeZone()
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const searchParams = new URL(request.url).searchParams
  const timeZone = resolveCoachTimeZone(user.timeZone)
  const span = parseTrainingSpan(searchParams.get("span"))
  const anchor = parseTrainingAnchor(searchParams.get("anchor"), timeZone)
  const { start, end, endDate, days } = getTrainingRangeBounds(
    anchor,
    span,
    timeZone
  )

  const [workouts, templates, priorProgram, unlinkedSessions] =
    await Promise.all([
      getTrainingWorkoutsForClientInRange(
        user.id,
        params.clientId,
        start,
        end,
        timeZone
      ),
      getCoachWorkoutTemplates(user.id),
      getLatestTrainingProgram(user.id, params.clientId, [
        "active",
        "archived",
      ]),
      listUnlinkedCalendarSessionsForMemberInRange(
        user.id,
        params.clientId,
        start,
        end
      ),
    ])

  return {
    client,
    span,
    anchor,
    endDate,
    days,
    workouts,
    templates,
    canContinue: Boolean(priorProgram),
    timeZone,
    unlinkedSessions: unlinkedSessions.map((session) => ({
      id: session.id,
      title: session.title,
      startsAt: session.startsAt.toISOString(),
      dateKey: formatDateInputInTimeZone(session.startsAt, timeZone),
      durationMinutes: session.durationMinutes,
      location: session.location,
    })),
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const formData = await request.formData()
  const intent = formData.get("intent")?.toString()

  if (intent === "assign-workout") {
    const templateId = formData.get("templateId")?.toString()
    const workoutDateRaw = formData.get("workoutDate")?.toString()

    if (!templateId || !workoutDateRaw) {
      return {
        assignError: "Template and workout date are required.",
      } satisfies ActionData
    }

    const workoutDate = new Date(`${workoutDateRaw}T12:00:00`)
    if (Number.isNaN(workoutDate.getTime())) {
      return { assignError: "Enter a valid workout date." } satisfies ActionData
    }

    const result = await assignTemplateToClient(
      user.id,
      templateId,
      params.clientId,
      workoutDate
    )

    if (!result.ok) {
      if (result.reason === "client_not_found") {
        return {
          assignError: "Selected client was not found on your roster.",
        } satisfies ActionData
      }
      return { assignError: "Workout template not found." } satisfies ActionData
    }

    const url = new URL(request.url)
    throw redirect(
      `/dashboard/coach/client/${params.clientId}/training${url.search}`
    )
  }

  if (intent === "schedule-session") {
    const workoutId = formData.get("workoutId")?.toString()
    const startDate = formData.get("startDate")?.toString()
    const startTimeRaw = formData.get("startTime")?.toString() ?? "09:00"
    const durationRaw = formData.get("durationMinutes")?.toString()
    const locationRaw = formData.get("location")?.toString()
    const timeZone = resolveCoachTimeZone(
      formData.get("timeZone")?.toString() || user.timeZone
    )
    const startTime = startTimeRaw.slice(0, 5)
    const durationMinutes = Number(durationRaw)
    const location = SESSION_LOCATIONS.find((item) => item === locationRaw)

    if (
      !workoutId ||
      !startDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{2}:\d{2}$/.test(startTime) ||
      !SESSION_DURATIONS.includes(
        durationMinutes as (typeof SESSION_DURATIONS)[number]
      ) ||
      !location
    ) {
      return {
        scheduleError: "Enter a valid session time, duration, and location.",
      } satisfies ActionData
    }

    if (!user.timeZone) {
      await updateUserTimeZone(user.id, timeZone)
    }

    const result = await scheduleSessionFromWorkout({
      coachId: user.id,
      memberId: params.clientId,
      workoutId,
      startDate,
      startTime,
      durationMinutes,
      location,
      timeZone,
    })

    if (!result.ok) {
      return {
        scheduleError: "This workout cannot be scheduled onto the calendar.",
      } satisfies ActionData
    }

    return { scheduledSession: true } satisfies ActionData
  }

  return null
}

export default function CoachClientTrainingPage() {
  const {
    client,
    span,
    anchor,
    endDate,
    days,
    workouts,
    templates,
    canContinue,
    timeZone,
    unlinkedSessions,
  } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [searchParams] = useSearchParams()
  const searchKey = searchParams.toString()
  const [assignError, setAssignError] = useState<string | null>(null)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null)

  useEffect(() => {
    setAssignError(actionData?.assignError ?? null)
    setScheduleError(actionData?.scheduleError ?? null)
    if (actionData?.scheduledSession) {
      setScheduleNotice(
        "Session created successfully. The workout is now on the calendar."
      )
    }
  }, [actionData])

  useEffect(() => {
    // Clear sticky error when navigating weeks/spans.
    setAssignError(null)
    setScheduleError(null)
    setScheduleNotice(null)
  }, [searchKey])

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to={`/dashboard/coach/client/${client.id}`}>
            <ArrowLeftIcon />
            Back to {client.name}
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Training</h1>
            <p className="mt-2 text-muted-foreground">
              Sessions and assigned workouts for {client.name}. Switch week spans
              to plan ahead or review past completed and missed items.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link
                to={`/dashboard/coach/client/${client.id}/training/generate`}
              >
                Generate 4-week program
              </Link>
            </Button>
            {canContinue ? (
              <Button variant="outline" asChild>
                <Link
                  to={`/dashboard/coach/client/${client.id}/training/generate?mode=continue`}
                >
                  Continue next 4 weeks
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {scheduleNotice ? (
        <div className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
          {scheduleNotice}
        </div>
      ) : null}

      <TrainingWeekPlanner
        mode="coach"
        anchor={anchor}
        endDate={endDate}
        span={span}
        days={days}
        workouts={workouts}
        templates={templates}
        assignError={assignError}
        scheduleError={scheduleError}
        scheduledSession={Boolean(actionData?.scheduledSession)}
        timeZone={timeZone}
        unlinkedSessions={unlinkedSessions}
        getWorkoutHref={(workout) =>
          workout.status === "completed" && workout.completedLogId
            ? `/dashboard/coach/client/${client.id}/workout-log/${workout.completedLogId}`
            : `/dashboard/coach/client/${client.id}/workout/${workout.id}/log`
        }
      />
    </div>
  )
}
