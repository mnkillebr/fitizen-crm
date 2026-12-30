import { ArrowLeftIcon, TrashIcon, TrendUpIcon } from "@phosphor-icons/react"
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router"

import type { Route } from "./+types/coach.progressions.$trackId.edit"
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
  deleteCoachProgressionTrack,
  getOwnedCoachProgressionTrackById,
  listCoachCatalogExercisesForTracks,
  updateCoachProgressionTrack,
} from "../../../models/progression-track.server"

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const [track, catalogExercises] = await Promise.all([
    getOwnedCoachProgressionTrackById(user.id, params.trackId),
    listCoachCatalogExercisesForTracks(user.id),
  ])

  if (!track) {
    throw new Response("Progression track not found", { status: 404 })
  }

  return { track, catalogExercises }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const formData = await request.formData()
  const intent = formData.get("intent")

  if (intent === "delete-track") {
    const deleted = await deleteCoachProgressionTrack(user.id, params.trackId)
    if (!deleted.ok) {
      throw new Response("Progression track not found", { status: 404 })
    }
    throw redirect("/dashboard/progressions")
  }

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

  const result = await updateCoachProgressionTrack(user.id, params.trackId, {
    name: parsed.data.name,
    movementPattern: parsed.data.movementPattern,
    minExperienceBand: parsed.data.minExperienceBand,
    description: parsed.data.description,
    entries,
  })

  if (!result.ok) {
    if (result.reason === "not_found") {
      throw new Response("Progression track not found", { status: 404 })
    }
    return {
      fieldErrors: {
        exerciseIds: "One or more selected exercises are not in your catalog.",
      },
    }
  }

  throw redirect("/dashboard/progressions")
}

export default function CoachEditProgressionTrack() {
  const { track, catalogExercises } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const isSubmitting = navigation.state === "submitting"

  const baselineEntry =
    track.entries.find((e) => e.level === 0) ?? track.entries[0]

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
          Edit progression track
        </h1>
        <p className="mt-2 text-muted-foreground">
          Update <span className="font-medium text-foreground">{track.name}</span>{" "}
          in your custom progression library.
        </p>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendUpIcon className="size-5 text-primary" />
            Track details
          </CardTitle>
          <CardDescription>
            Adjust the ladder order, baseline, or movement pattern.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Form method="post" className="space-y-6">
            <ProgressionTrackFormFields
              catalogExercises={catalogExercises}
              defaultValues={{
                name: track.name,
                movementPattern: track.movementPattern,
                minExperienceBand: track.minExperienceBand,
                description: track.description,
                exerciseIds: track.entries.map((e) => e.exerciseId),
                baselineExerciseId: baselineEntry?.exerciseId ?? "",
              }}
              fieldErrors={actionData?.fieldErrors}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </Form>

          <div className="border-t border-border/70 pt-4">
            <Form
              method="post"
              onSubmit={(e) => {
                if (
                  !window.confirm(
                    `Delete progression track "${track.name}"?`
                  )
                ) {
                  e.preventDefault()
                }
              }}
            >
              <input type="hidden" name="intent" value="delete-track" />
              <Button type="submit" variant="destructive" size="sm">
                <TrashIcon />
                Delete track
              </Button>
            </Form>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
