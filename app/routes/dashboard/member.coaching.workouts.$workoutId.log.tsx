import { ArrowLeftIcon, PlayIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router"

import type { Route } from "./+types/member.coaching.workouts.$workoutId.log"
import { WorkoutLogForm } from "~/components/workout-log-form"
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
import { parseWorkoutLogPayload, workoutStatusLabels } from "~/lib/workout-log-form"
import { workoutStyleLabels } from "~/lib/workout-builder"
import { getCoachIdForMember } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import {
  cancelMemberWorkoutLog,
  completeMemberWorkoutLog,
  getMemberActiveLogForWorkout,
  getMemberWorkoutLogWithEntries,
  isWorkoutDayToday,
  markMissedScheduledWorkoutsForMember,
  startMemberWorkoutLog,
} from "../../../models/member-coaching.server"
import {
  getLastLoggedSetsForExercises,
  getMemberWorkout,
} from "../../../models/workout.server"

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  await markMissedScheduledWorkoutsForMember(user.id)

  const workout = await getMemberWorkout(user.id, params.workoutId)
  if (!workout) {
    throw new Response("Workout not found", { status: 404 })
  }

  if (workout.status === "completed" || workout.status === "no_show") {
    throw redirect("/dashboard/member/coaching/training")
  }

  const existingLog = await getMemberActiveLogForWorkout(
    user.id,
    params.workoutId
  )

  let log = existingLog
  if (!log && workout.status === "scheduled") {
    if (!isWorkoutDayToday(workout.workoutDate)) {
      throw redirect(`/dashboard/member/coaching/workouts/${params.workoutId}`)
    }
    const started = await startMemberWorkoutLog(user.id, params.workoutId)
    if (!started) {
      throw redirect(`/dashboard/member/coaching/workouts/${params.workoutId}`)
    }
    log = started
  }

  if (!log) {
    throw redirect(`/dashboard/member/coaching/workouts/${params.workoutId}`)
  }

  const coachId = await getCoachIdForMember(user.id)
  const coachExercises = coachId ? await getCoachExercises(coachId) : []
  const swapExercises = coachExercises.map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    videoUrl: exercise.videoUrl,
  }))

  const logWithEntries = await getMemberWorkoutLogWithEntries(user.id, log.id)
  const entries = logWithEntries?.entries ?? []
  const plannedExerciseIds = workout.blocks.flatMap((block) =>
    block.exercises.map((exercise) => exercise.exerciseId)
  )
  const lastLoggedByExerciseId = await getLastLoggedSetsForExercises(user.id, [
    ...plannedExerciseIds,
    ...swapExercises.map((exercise) => exercise.id),
    ...entries.map((entry) => entry.exerciseId),
  ])

  return {
    workout,
    log,
    entries,
    swapExercises,
    lastLoggedByExerciseId,
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireRole(request, "member")
  const formData = await request.formData()
  const intent = formData.get("intent")?.toString()
  const trainingUrl = "/dashboard/member/coaching/training"
  const logUrl = `/dashboard/member/coaching/workouts/${params.workoutId}/log`

  const activeLog = await getMemberActiveLogForWorkout(
    user.id,
    params.workoutId
  )

  if (!activeLog) {
    return { error: "Start the workout before completing or cancelling." }
  }

  if (intent === "cancel") {
    await cancelMemberWorkoutLog(user.id, activeLog.id)
    throw redirect(`/dashboard/member/coaching/workouts/${params.workoutId}`)
  }

  if (intent === "complete") {
    const payloadRaw = formData.get("payload")?.toString() ?? ""
    const parsed = parseWorkoutLogPayload(payloadRaw)

    if (!parsed.success) {
      return { error: "Invalid workout log data." }
    }

    const result = await completeMemberWorkoutLog(
      user.id,
      activeLog.id,
      parsed.data.entries,
      parsed.data.notes
    )

    if (!result) {
      return { error: "Unable to complete this workout log." }
    }

    throw redirect(trainingUrl)
  }

  void logUrl
  return null
}

export default function MemberCoachingWorkoutLogPage() {
  const { workout, log, entries, swapExercises, lastLoggedByExerciseId } =
    useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to={`/dashboard/member/coaching/workouts/${workout.id}`}>
            <ArrowLeftIcon />
            Back to workout
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {workout.title ?? "Workout"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              Log your sets for today&apos;s workout.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{workoutStyleLabels[workout.style]}</Badge>
            <Badge variant="secondary">
              {workoutStatusLabels[workout.status]}
            </Badge>
          </div>
        </div>
      </div>

      {actionData && "error" in actionData && actionData.error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {actionData.error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <PlayIcon className="size-5 text-primary" />
            Workout log
          </CardTitle>
          <CardDescription>
            Started{" "}
            {new Date(log.startedAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WorkoutLogForm
            workout={workout}
            defaultEntries={entries}
            defaultNotes={log.notes}
            isSubmitting={isSubmitting}
            allowExerciseSwap
            swapExercises={swapExercises}
            lastLoggedByExerciseId={lastLoggedByExerciseId}
            backfillMode
            submitLabel="Complete workout"
          />
        </CardContent>
      </Card>
    </div>
  )
}
