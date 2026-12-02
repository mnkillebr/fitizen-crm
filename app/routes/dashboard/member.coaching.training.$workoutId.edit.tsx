import { ArrowLeftIcon, PencilSimpleIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router"

import type { Route } from "./+types/member.coaching.training.$workoutId.edit"
import { WorkoutBuilder } from "~/components/workout-builder"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { requireRole } from "~/lib/auth.server"
import { formatDateInputInTimeZone } from "~/lib/calendar-time"
import { getServerTimeZone } from "~/lib/training-week"
import {
  getWorkoutBuilderFieldErrors,
  parseWorkoutBuilderPayload,
  type WorkoutBuilderFieldErrors,
} from "~/lib/workout-builder"
import { getCoachIdForMember } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import {
  getMemberAdhocWorkoutForEdit,
  updateMemberAdhocWorkout,
} from "../../../models/member-coaching.server"
import type { WorkoutTemplateWithDetails } from "../../../models/workout-template.server"

type ActionData = {
  fieldErrors?: WorkoutBuilderFieldErrors
  workoutDateError?: string
  formError?: string
} | null

function workoutToDefaultTemplate(
  workout: NonNullable<
    Awaited<ReturnType<typeof getMemberAdhocWorkoutForEdit>>
  >
): WorkoutTemplateWithDetails {
  return {
    id: workout.id,
    coachId: workout.coachId,
    style: workout.style,
    title: workout.title ?? "Workout",
    notes: workout.notes,
    createdAt: workout.createdAt,
    updatedAt: workout.updatedAt,
    blocks: workout.blocks.map((block) => ({
      id: block.id,
      templateId: workout.id,
      blockType: block.blockType,
      orderIndex: block.orderIndex,
      name: block.name,
      rounds: block.rounds,
      restBetweenRoundsSeconds: block.restBetweenRoundsSeconds,
      workDurationSeconds: block.workDurationSeconds,
      restDurationSeconds: block.restDurationSeconds,
      targetDurationSeconds: block.targetDurationSeconds,
      targetIntensity: block.targetIntensity,
      notes: block.notes,
      exercises: block.exercises.map((exercise) => ({
        ...exercise,
        blockId: block.id,
        exercise: exercise.exercise,
      })),
    })),
  }
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const workout = await getMemberAdhocWorkoutForEdit(user.id, params.workoutId)
  if (!workout) {
    throw new Response("Workout not found", { status: 404 })
  }

  const coachId = await getCoachIdForMember(user.id)
  if (!coachId) {
    throw new Response("No coach linked to this account.", { status: 400 })
  }

  const exercises = await getCoachExercises(coachId)
  const date = formatDateInputInTimeZone(
    workout.workoutDate,
    getServerTimeZone()
  )

  return {
    date,
    exercises,
    defaultTemplate: workoutToDefaultTemplate(workout),
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireRole(request, "member")
  const formData = await request.formData()
  const payloadRaw = formData.get("payload")?.toString() ?? ""
  const parsed = parseWorkoutBuilderPayload(payloadRaw)

  if (!parsed.success) {
    return {
      fieldErrors: getWorkoutBuilderFieldErrors(parsed.error),
    } satisfies ActionData
  }

  const workoutDateRaw = formData.get("workoutDate")?.toString()
  let workoutDate: Date | undefined
  if (workoutDateRaw) {
    workoutDate = new Date(`${workoutDateRaw}T12:00:00`)
    if (Number.isNaN(workoutDate.getTime())) {
      return {
        workoutDateError: "Enter a valid workout date.",
      } satisfies ActionData
    }
  }

  const updated = await updateMemberAdhocWorkout(
    user.id,
    params.workoutId,
    parsed.data,
    workoutDate
  )

  if (!updated) {
    return {
      formError: "Unable to update this workout.",
    } satisfies ActionData
  }

  throw redirect("/dashboard/member/coaching/training")
}

export default function MemberCoachingTrainingEditPage() {
  const { date, exercises, defaultTemplate } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member/coaching/training">
            <ArrowLeftIcon />
            Back to training
          </Link>
        </Button>

        <h1 className="text-3xl font-semibold tracking-tight">Edit workout</h1>
        <p className="mt-2 text-muted-foreground">
          Update your ad-hoc workout before you start it.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <PencilSimpleIcon className="size-5 text-primary" />
            Workout builder
          </CardTitle>
          <CardDescription>
            Changes save to this workout only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {actionData?.formError ? (
            <p className="mb-4 text-sm text-destructive">{actionData.formError}</p>
          ) : null}
          <WorkoutBuilder
            exercises={exercises}
            defaultTemplate={defaultTemplate}
            fieldErrors={actionData?.fieldErrors}
            submitLabel="Save changes"
            isSubmitting={isSubmitting}
            workoutDateField={{
              label: "Workout date",
              required: true,
              defaultValue: date,
              description: "The day you plan to complete this workout.",
              error: actionData?.workoutDateError,
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}
