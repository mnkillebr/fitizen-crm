import { ArrowLeftIcon, PlusIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router"

import type { Route } from "./+types/member.coaching.training.new"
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
import {
  getWorkoutBuilderFieldErrors,
  parseWorkoutBuilderPayload,
  type WorkoutBuilderFieldErrors,
} from "~/lib/workout-builder"
import { getCoachIdForMember } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import { createMemberAdhocWorkout } from "../../../models/member-coaching.server"

type ActionData = {
  fieldErrors?: WorkoutBuilderFieldErrors
  workoutDateError?: string
  formError?: string
} | null

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const coachId = await getCoachIdForMember(user.id)
  if (!coachId) {
    throw new Response("No coach linked to this account.", { status: 400 })
  }

  const date = new URL(request.url).searchParams.get("date") ?? ""
  const exercises = await getCoachExercises(coachId)

  return { date, exercises }
}

export async function action({ request }: Route.ActionArgs) {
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
  if (!workoutDateRaw) {
    return { workoutDateError: "Workout date is required." } satisfies ActionData
  }

  const workoutDate = new Date(`${workoutDateRaw}T12:00:00`)
  if (Number.isNaN(workoutDate.getTime())) {
    return { workoutDateError: "Enter a valid workout date." } satisfies ActionData
  }

  const result = await createMemberAdhocWorkout(
    user.id,
    parsed.data,
    workoutDate
  )

  if (!result.ok) {
    return {
      formError: "Unable to create workout. Make sure you are linked to a coach.",
    } satisfies ActionData
  }

  throw redirect("/dashboard/member/coaching/training")
}

export default function MemberCoachingTrainingNewPage() {
  const { date, exercises } = useLoaderData<typeof loader>()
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

        <h1 className="text-3xl font-semibold tracking-tight">Add workout</h1>
        <p className="mt-2 text-muted-foreground">
          Build a workout for yourself. You can start it on the scheduled day.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <PlusIcon className="size-5 text-primary" />
            Workout builder
          </CardTitle>
          <CardDescription>
            Choose a date, style, and exercises for your ad-hoc session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {actionData?.formError ? (
            <p className="mb-4 text-sm text-destructive">{actionData.formError}</p>
          ) : null}
          {exercises.length === 0 ? (
            <div className="rounded-md border border-dashed p-6 text-center">
              <p className="text-sm font-medium">No exercises available</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your coach needs to set up an exercise library first.
              </p>
            </div>
          ) : (
            <WorkoutBuilder
              exercises={exercises}
              fieldErrors={actionData?.fieldErrors}
              submitLabel="Save workout"
              isSubmitting={isSubmitting}
              workoutDateField={{
                label: "Workout date",
                required: true,
                defaultValue: date || undefined,
                description: "The day you plan to complete this workout.",
                error: actionData?.workoutDateError,
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
