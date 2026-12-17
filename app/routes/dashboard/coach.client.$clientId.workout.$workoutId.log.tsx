import { ArrowLeftIcon, CalendarBlankIcon, PlayIcon } from "@phosphor-icons/react"
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router"

import type { Route } from "./+types/coach.client.$clientId.workout.$workoutId.log"
import { WorkoutLogForm } from "~/components/workout-log-form"
import { WorkoutPreview } from "~/components/workout-preview"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  formatDateInputInTimeZone,
  zonedDateTimeToUtc,
} from "~/lib/calendar-time"
import { parseWorkoutLogPayload, workoutStatusLabels } from "~/lib/workout-log-form"
import { workoutStyleLabels } from "~/lib/workout-builder"
import { requireApprovedCoach } from "~/lib/auth.server"
import { getServerTimeZone } from "~/lib/training-week"
import { getCoachClientById } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import { createWorkoutTemplateFromLoggedWorkout } from "../../../models/workout-template.server"
import {
  abandonBackfillWorkout,
  cancelWorkoutLog,
  completeWorkoutLog,
  getActiveLogForWorkout,
  getCoachWorkoutForClient,
  getCompletedLogIdForWorkout,
  getLastLoggedSetsForExercises,
  getWorkoutLogWithEntries,
  markWorkoutNoShow,
  rescheduleWorkout,
  startWorkoutLog,
  undoWorkoutNoShow,
} from "../../../models/workout.server"

function isBackfillRequest(request: Request) {
  return new URL(request.url).searchParams.get("backfill") === "1"
}

function coachTimeZone(timeZone: string | null | undefined) {
  return timeZone || getServerTimeZone()
}

function isPastScheduledDateTime(workoutDate: Date | string, now = new Date()) {
  return now.getTime() > new Date(workoutDate).getTime()
}

function defaultCompletedDate(workoutDate: Date | string, timeZone: string) {
  const scheduledDate = formatDateInputInTimeZone(
    new Date(workoutDate),
    timeZone
  )
  const today = formatDateInputInTimeZone(new Date(), timeZone)
  return scheduledDate > today ? today : scheduledDate
}

function parseCompletedDate(
  raw: string | undefined,
  timeZone: string
): { ok: true; date: Date } | { ok: false; error: string } {
  if (!raw) {
    return { ok: false, error: "Completed date is required." }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { ok: false, error: "Enter a valid completed date." }
  }

  const date = zonedDateTimeToUtc(raw, "12:00", timeZone)
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: "Enter a valid completed date." }
  }

  const today = formatDateInputInTimeZone(new Date(), timeZone)
  if (raw > today) {
    return { ok: false, error: "Completed date cannot be in the future." }
  }

  return { ok: true, date }
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)
  const backfill = isBackfillRequest(request)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const workout = await getCoachWorkoutForClient(
    user.id,
    params.clientId,
    params.workoutId
  )

  if (!workout) {
    throw new Response("Workout not found", { status: 404 })
  }

  if (workout.status === "completed") {
    const completedLogId = await getCompletedLogIdForWorkout(params.workoutId)
    if (completedLogId) {
      throw redirect(
        `/dashboard/coach/client/${params.clientId}/workout-log/${completedLogId}`
      )
    }
  }

  const existingActiveLogs = await getActiveLogForWorkout(params.workoutId)
  let log = existingActiveLogs[0] ?? null
  let workoutForPage = workout

  if (backfill && !log) {
    const startedLog = await startWorkoutLog(
      user.id,
      params.clientId,
      params.workoutId,
      user.id
    )

    if (!startedLog) {
      throw new Response("Unable to start backfill log", { status: 400 })
    }

    log = startedLog
    workoutForPage =
      (await getCoachWorkoutForClient(
        user.id,
        params.clientId,
        params.workoutId
      )) ?? workout
  }

  const coachExercises = await getCoachExercises(user.id)
  const swapExercises = coachExercises.map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    videoUrl: exercise.videoUrl,
  }))

  const plannedExerciseIds = workoutForPage.blocks.flatMap((block) =>
    block.exercises.map((exercise) => exercise.exerciseId)
  )
  const swapExerciseIds = swapExercises.map((exercise) => exercise.id)
  const timeZone = coachTimeZone(user.timeZone)
  const allowCompletedDate =
    backfill || isPastScheduledDateTime(workoutForPage.workoutDate)
  const completedDateDefault = defaultCompletedDate(
    workoutForPage.workoutDate,
    timeZone
  )
  const completedDateMax = formatDateInputInTimeZone(new Date(), timeZone)

  if (!log) {
    const lastLoggedByExerciseId = await getLastLoggedSetsForExercises(
      params.clientId,
      [...plannedExerciseIds, ...swapExerciseIds]
    )

    return {
      client,
      workout: workoutForPage,
      log: null,
      entries: [],
      swapExercises,
      lastLoggedByExerciseId,
      backfill,
      allowCompletedDate,
      completedDateDefault,
      completedDateMax,
    }
  }

  const logWithEntries = await getWorkoutLogWithEntries(log.id)
  const entries = logWithEntries?.entries ?? []
  const exerciseIds = [
    ...new Set([
      ...plannedExerciseIds,
      ...swapExerciseIds,
      ...entries.map((entry) => entry.exerciseId),
    ]),
  ]
  const lastLoggedByExerciseId = await getLastLoggedSetsForExercises(
    params.clientId,
    exerciseIds
  )

  return {
    client,
    workout: workoutForPage,
    log,
    entries,
    swapExercises,
    lastLoggedByExerciseId,
    backfill,
    allowCompletedDate,
    completedDateDefault,
    completedDateMax,
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)
  const backfill = isBackfillRequest(request)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const workout = await getCoachWorkoutForClient(
    user.id,
    params.clientId,
    params.workoutId
  )

  if (!workout) {
    throw new Response("Workout not found", { status: 404 })
  }

  const formData = await request.formData()
  const intent = formData.get("intent")?.toString()
  const dashboardUrl = `/dashboard/coach/client/${params.clientId}`
  const historyUrl = `/dashboard/coach/client/${params.clientId}/workouts/history`
  const logUrl = backfill
    ? `/dashboard/coach/client/${params.clientId}/workout/${params.workoutId}/log?backfill=1`
    : `/dashboard/coach/client/${params.clientId}/workout/${params.workoutId}/log`

  if (intent === "start") {
    if (backfill) {
      throw redirect(logUrl)
    }

    if (
      workout.status === "no_show" &&
      isPastScheduledDateTime(workout.workoutDate)
    ) {
      const restored = await undoWorkoutNoShow(
        user.id,
        params.clientId,
        params.workoutId
      )
      if (!restored) {
        return { error: "Unable to start this past workout." }
      }
    }

    const log = await startWorkoutLog(
      user.id,
      params.clientId,
      params.workoutId,
      user.id
    )

    if (!log) {
      return { error: "Unable to start this workout." }
    }

    throw redirect(logUrl)
  }

  if (intent === "reschedule") {
    if (backfill) {
      return { error: "Reschedule is not available while logging a past workout." }
    }

    const workoutDateRaw = formData.get("workoutDate")?.toString()
    if (!workoutDateRaw) {
      return { error: "Workout date is required." }
    }

    const newDate = new Date(`${workoutDateRaw}T12:00:00`)
    if (Number.isNaN(newDate.getTime())) {
      return { error: "Enter a valid workout date." }
    }

    const result = await rescheduleWorkout(
      user.id,
      params.clientId,
      params.workoutId,
      newDate,
      coachTimeZone(user.timeZone)
    )

    if (!result) {
      return { error: "Unable to reschedule this workout." }
    }

    throw redirect(dashboardUrl)
  }

  if (intent === "no-show") {
    if (backfill) {
      return { error: "No-show is not available while logging a past workout." }
    }

    await markWorkoutNoShow(user.id, params.clientId, params.workoutId, user.id)
    throw redirect(dashboardUrl)
  }

  if (intent === "undo-no-show") {
    if (backfill) {
      return { error: "Undo no-show is not available while logging a past workout." }
    }

    const result = await undoWorkoutNoShow(
      user.id,
      params.clientId,
      params.workoutId
    )

    if (!result) {
      return { error: "Unable to undo no-show for this workout." }
    }

    throw redirect(logUrl)
  }
  const activeLogs = await getActiveLogForWorkout(params.workoutId)
  const activeLog = activeLogs[0]

  if (!activeLog) {
    return { error: "Start the workout before completing or cancelling the session." }
  }

  if (intent === "cancel") {
    if (backfill) {
      await abandonBackfillWorkout(user.id, params.clientId, params.workoutId)
      throw redirect(dashboardUrl)
    }

    await cancelWorkoutLog(user.id, activeLog.id)
    throw redirect(logUrl)
  }

  if (intent === "complete") {
    const payloadRaw = formData.get("payload")?.toString() ?? ""
    const parsed = parseWorkoutLogPayload(payloadRaw)

    if (!parsed.success) {
      return { error: "Invalid workout log data." }
    }

    const timeZone = coachTimeZone(user.timeZone)
    const requireCompletedDate =
      backfill || isPastScheduledDateTime(workout.workoutDate)

    let completedAt: Date | undefined
    if (requireCompletedDate) {
      const parsedDate = parseCompletedDate(
        formData.get("completedDate")?.toString(),
        timeZone
      )
      if (!parsedDate.ok) {
        return { error: parsedDate.error }
      }
      completedAt = parsedDate.date
    }

    const result = await completeWorkoutLog(
      user.id,
      activeLog.id,
      parsed.data.entries,
      parsed.data.notes,
      completedAt
    )

    if (!result) {
      return { error: "Unable to complete this workout log." }
    }

    const saveAsTemplate = formData.get("saveAsTemplate")?.toString() === "1"
    const hasSwaps = parsed.data.entries.some(
      (entry) => entry.swapReason != null || entry.originalExerciseId != null
    )

    if (saveAsTemplate && hasSwaps) {
      const templateTitle =
        formData.get("templateTitle")?.toString().trim() ||
        `${workout.title ?? "Workout"} (modified)`
      await createWorkoutTemplateFromLoggedWorkout(
        user.id,
        workout,
        parsed.data.entries,
        templateTitle
      )
    }

    throw redirect(backfill ? historyUrl : dashboardUrl)
  }

  return null
}

export default function CoachClientWorkoutLog() {
  const {
    client,
    workout,
    log,
    entries,
    swapExercises,
    lastLoggedByExerciseId,
    backfill,
    allowCompletedDate,
    completedDateDefault,
    completedDateMax,
  } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"
  const isCompleted = workout.status === "completed"
  const isNoShow = workout.status === "no_show"
  const isPreview = !log && !backfill
  const isPastSession = backfill || allowCompletedDate

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to={`/dashboard/coach/client/${client.id}/training`}>
            <ArrowLeftIcon />
            Back to training
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {workout.title ?? "Workout"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {backfill || (!isPreview && isPastSession)
                ? "Enter actual performance for this past session."
                : isCompleted
                  ? "Review the prescribed workout."
                  : isNoShow
                    ? "This workout was marked as a no-show."
                    : isPreview
                      ? "Review the prescription before starting the session."
                      : "Log actual performance for this session."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{workoutStyleLabels[workout.style]}</Badge>
            <Badge variant="secondary">{workoutStatusLabels[workout.status]}</Badge>
            {isPastSession ? <Badge variant="outline">Past session</Badge> : null}
          </div>
        </div>
      </div>

      {actionData?.error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {actionData.error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarBlankIcon className="size-5 text-primary" />
            {isPastSession && !isPreview
              ? "Past session log"
              : isPreview
                ? "Workout preview"
                : "Session log"}
          </CardTitle>
          <CardDescription>
            Scheduled for {new Date(workout.workoutDate).toLocaleDateString()}
            {!backfill && !isPreview && log ? (
              <> · Started {new Date(log.startedAt).toLocaleString()}</>
            ) : null}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isPreview ? (
            <div className="space-y-6">
              <WorkoutPreview workout={workout} />

              {!isCompleted ? (
                <>
                  <Form method="post" className="flex flex-wrap gap-2">
                    {!isNoShow || allowCompletedDate ? (
                      <>
                        <Button
                          type="submit"
                          name="intent"
                          value="start"
                          disabled={isSubmitting}
                        >
                          <PlayIcon />
                          {isSubmitting
                            ? "Starting..."
                            : allowCompletedDate
                              ? "Log past workout"
                              : "Start workout"}
                        </Button>
                        {!isNoShow ? (
                          <Button
                            type="submit"
                            name="intent"
                            value="no-show"
                            variant="destructive"
                            disabled={isSubmitting}
                            onClick={(event) => {
                              if (
                                !window.confirm(
                                  "Mark this session as a no-show?"
                                )
                              ) {
                                event.preventDefault()
                              }
                            }}
                          >
                            Mark no-show
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                    {isNoShow ? (
                      <Button
                        type="submit"
                        name="intent"
                        value="undo-no-show"
                        variant="outline"
                        disabled={isSubmitting}
                        onClick={(event) => {
                          if (
                            !window.confirm(
                              "Restore this workout to scheduled?"
                            )
                          ) {
                            event.preventDefault()
                          }
                        }}
                      >
                        Undo no-show
                      </Button>
                    ) : null}
                  </Form>

                  <Form method="post" className="rounded-md border bg-muted/10 p-4">
                    <input type="hidden" name="intent" value="reschedule" />
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="reschedule-date">Reschedule to</Label>
                        <Input
                          id="reschedule-date"
                          name="workoutDate"
                          type="date"
                          required
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="outline"
                        disabled={isSubmitting}
                      >
                        Reschedule workout
                      </Button>
                    </div>
                  </Form>
                </>
              ) : null}
            </div>
          ) : log ? (
            <WorkoutLogForm
              workout={workout}
              defaultEntries={entries}
              defaultNotes={log.notes}
              isSubmitting={isSubmitting}
              allowExerciseSwap
              swapExercises={swapExercises}
              lastLoggedByExerciseId={lastLoggedByExerciseId}
              backfillMode={backfill}
              completedDateField={
                allowCompletedDate
                  ? {
                      defaultValue: completedDateDefault,
                      max: completedDateMax,
                    }
                  : undefined
              }
              submitLabel={
                backfill || allowCompletedDate
                  ? "Save past workout"
                  : "Complete workout"
              }
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
