import { ArrowLeftIcon, TrendUpIcon } from "@phosphor-icons/react"
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router"

import type { Route } from "./+types/coach.progressions.new"
import { ProgressionTrackFormFields } from "~/components/progression-track-form-fields"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { requireApprovedCoach } from "~/lib/auth.server"
import {
  computeTrackLevels,
  getProgressionTrackFormFieldErrors,
  parseProgressionTrackFormData,
} from "~/lib/progression-track-form"
import {
  createCoachProgressionTrack,
  listCoachCatalogExercisesForTracks,
} from "../../../models/progression-track.server"

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const catalogExercises = await listCoachCatalogExercisesForTracks(user.id)

  return { catalogExercises }
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const formData = await request.formData()
  const parsed = parseProgressionTrackFormData(formData)

  if (!parsed.success) {
    return {
      fieldErrors: getProgressionTrackFormFieldErrors(parsed.error),
    }
  }

  const entries = computeTrackLevels(
    parsed.data.exerciseIds,
    parsed.data.baselineExerciseId
  )

  const result = await createCoachProgressionTrack(user.id, {
    name: parsed.data.name,
    movementPattern: parsed.data.movementPattern,
    minExperienceBand: parsed.data.minExperienceBand,
    description: parsed.data.description,
    entries,
  })

  if (!result.ok) {
    return {
      fieldErrors: {
        exerciseIds: "One or more selected exercises are not in your catalog.",
      },
    }
  }

  throw redirect("/dashboard/progressions")
}

export default function CoachCreateProgressionTrack() {
  const { catalogExercises } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/progressions">
            <ArrowLeftIcon />
            Back to progression tracks
          </Link>
        </Button>

        <h1 className="text-3xl font-semibold tracking-tight">
          Create progression track
        </h1>
        <p className="mt-2 text-muted-foreground">
          Build a custom difficulty ladder from your exercise catalog.
        </p>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendUpIcon className="size-5 text-primary" />
            Track details
          </CardTitle>
          <CardDescription>
            Choose a movement pattern, add exercises in order from easiest to
            hardest, and mark the baseline.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form method="post" className="space-y-6">
            <ProgressionTrackFormFields
              catalogExercises={catalogExercises}
              fieldErrors={actionData?.fieldErrors}
            />

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create progression track"}
            </Button>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}
