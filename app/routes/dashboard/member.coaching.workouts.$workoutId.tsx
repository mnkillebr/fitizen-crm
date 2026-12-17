import {
  ArrowLeftIcon,
  CalendarBlankIcon,
  PlayIcon,
} from "@phosphor-icons/react"
import { Form, Link, redirect, useLoaderData } from "react-router"

import type { Route } from "./+types/member.coaching.workouts.$workoutId"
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
import { requireRole } from "~/lib/auth.server"
import { workoutStyleLabels } from "~/lib/workout-builder"
import { workoutStatusLabels } from "~/lib/workout-log-form"
import {
  getTrainingDisplayStatus,
  trainingDisplayStatusLabels,
  trainingKindLabels,
} from "~/lib/training-week"
import { and, eq } from "drizzle-orm"

import {
  getMemberActiveLogForWorkout,
  isWorkoutDayPast,
  isWorkoutDayToday,
  markMissedScheduledWorkoutsForMember,
  startMemberWorkoutLog,
} from "../../../models/member-coaching.server"
import {
  getCompletedLogIdForWorkout,
  getMemberWorkout,
} from "../../../models/workout.server"
import db from "../../../db"
import { CalendarSession } from "../../../db/schema"

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  await markMissedScheduledWorkoutsForMember(user.id)

  const workout = await getMemberWorkout(user.id, params.workoutId)
  if (!workout) {
    throw new Response("Workout not found", { status: 404 })
  }

  if (workout.status === "completed") {
    const completedLogId = await getCompletedLogIdForWorkout(params.workoutId)
    if (completedLogId) {
      throw redirect(`/dashboard/member/workout-log/${completedLogId}`)
    }
  }

  const [activeLog, linkedSessions] = await Promise.all([
    getMemberActiveLogForWorkout(user.id, params.workoutId),
    db
      .select({ id: CalendarSession.id })
      .from(CalendarSession)
      .where(
        and(
          eq(CalendarSession.memberId, user.id),
          eq(CalendarSession.workoutId, params.workoutId)
        )
      )
      .limit(1),
  ])
  const isToday = isWorkoutDayToday(workout.workoutDate)
  const isPast = isWorkoutDayPast(workout.workoutDate)
  const displayStatus = getTrainingDisplayStatus(
    workout.status,
    workout.workoutDate
  )
  const kind = linkedSessions[0]
    ? ("session" as const)
    : workout.createdById === user.id
      ? ("mine" as const)
      : ("assigned" as const)

  return {
    workout,
    kind,
    activeLogId: activeLog?.id ?? null,
    isToday,
    isPast,
    displayStatus,
    canStart: isToday && workout.status === "scheduled",
    canContinue: workout.status === "in_progress" && Boolean(activeLog),
    canEdit:
      workout.createdById === user.id &&
      workout.status === "scheduled" &&
      !isPast,
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireRole(request, "member")
  const formData = await request.formData()
  const intent = formData.get("intent")?.toString()

  if (intent === "start") {
    const log = await startMemberWorkoutLog(user.id, params.workoutId)
    if (!log) {
      return { error: "You can only start this workout on its scheduled day." }
    }
    throw redirect(
      `/dashboard/member/coaching/workouts/${params.workoutId}/log`
    )
  }

  return null
}

export default function MemberCoachingWorkoutDetailPage() {
  const {
    workout,
    kind,
    isToday,
    displayStatus,
    canStart,
    canContinue,
    canEdit,
  } = useLoaderData<typeof loader>()

  const kindLabel =
    kind === "mine"
      ? "My workout"
      : kind === "session"
        ? trainingKindLabels.session
        : trainingKindLabels.assigned

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member/coaching/training">
            <ArrowLeftIcon />
            Back to training
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {kindLabel}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {workout.title ?? "Workout"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              Scheduled for{" "}
              {new Date(workout.workoutDate).toLocaleDateString(undefined, {
                dateStyle: "medium",
              })}
              {!isToday && workout.status === "scheduled"
                ? " — start is only available on this day."
                : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{workoutStyleLabels[workout.style]}</Badge>
            <Badge
              variant={
                displayStatus === "missed" || displayStatus === "no_show"
                  ? "destructive"
                  : "secondary"
              }
            >
              {displayStatus === "missed" || displayStatus === "no_show"
                ? trainingDisplayStatusLabels[displayStatus]
                : workoutStatusLabels[workout.status]}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {canStart ? (
          <Form method="post">
            <input type="hidden" name="intent" value="start" />
            <Button type="submit">
              <PlayIcon />
              Start workout
            </Button>
          </Form>
        ) : null}
        {canContinue ? (
          <Button asChild>
            <Link to={`/dashboard/member/coaching/workouts/${workout.id}/log`}>
              <PlayIcon />
              Continue workout
            </Link>
          </Button>
        ) : null}
        {canEdit ? (
          <Button variant="outline" asChild>
            <Link
              to={`/dashboard/member/coaching/training/${workout.id}/edit`}
            >
              Edit workout
            </Link>
          </Button>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarBlankIcon className="size-5 text-primary" />
            Workout preview
          </CardTitle>
          <CardDescription>
            Review the prescription before you start.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WorkoutPreview workout={workout} />
        </CardContent>
      </Card>
    </div>
  )
}
