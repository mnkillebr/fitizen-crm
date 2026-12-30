import {
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
  TrendUpIcon,
} from "@phosphor-icons/react"
import { Form, Link, useActionData, useLoaderData, useSearchParams } from "react-router"

import type { Route } from "./+types/coach.progressions"
import { Badge } from "~/components/ui/badge"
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
  exerciseMovementPatternLabels,
  exerciseMovementPatternValues,
  type ExerciseMovementPattern,
} from "~/lib/exercise-form"
import { experienceBandLabels } from "~/lib/program-questionnaire"
import { formatProgressionLevel } from "~/lib/progression-track-form"
import {
  deleteCoachProgressionTrack,
  listCoachProgressionTracks,
} from "../../../models/progression-track.server"

function parsePatternFilter(raw: string | null): ExerciseMovementPattern | undefined {
  if (!raw) return undefined
  return (exerciseMovementPatternValues as readonly string[]).includes(raw)
    ? (raw as ExerciseMovementPattern)
    : undefined
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const url = new URL(request.url)
  const movementPattern = parsePatternFilter(
    url.searchParams.get("movementPattern")
  )
  const tracks = await listCoachProgressionTracks(user.id, { movementPattern })

  return { tracks, movementPattern: movementPattern ?? "" }
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const formData = await request.formData()
  const intent = formData.get("intent")

  if (intent !== "delete-track") {
    return null
  }

  const trackId = formData.get("trackId")?.toString()
  if (!trackId) {
    return { deleteError: "Progression track not found." }
  }

  const result = await deleteCoachProgressionTrack(user.id, trackId)

  if (!result.ok) {
    if (result.reason === "system") {
      return {
        deleteError: "System library progression tracks cannot be deleted.",
      }
    }
    return { deleteError: "Progression track not found." }
  }

  return { deletedTrackName: result.track.name }
}

export default function CoachProgressions() {
  const { tracks, movementPattern } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [, setSearchParams] = useSearchParams()

  const customTracks = tracks.filter((t) => !t.isSystem)
  const systemTracks = tracks.filter((t) => t.isSystem)

  function handlePatternChange(value: string) {
    if (value) {
      setSearchParams({ movementPattern: value })
    } else {
      setSearchParams({})
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Progression tracks
          </h1>
          <p className="mt-2 text-muted-foreground">
            Difficulty ladders grouped by movement pattern. Level 0 is the
            baseline; regressions step down by 10 and progressions step up by
            10.
          </p>
        </div>

        <Button asChild>
          <Link to="/dashboard/progressions/new">
            <PlusIcon />
            New progression track
          </Link>
        </Button>
      </div>

      {actionData && "deleteError" in actionData && actionData.deleteError ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {actionData.deleteError}
        </div>
      ) : null}

      {actionData &&
      "deletedTrackName" in actionData &&
      actionData.deletedTrackName ? (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">
          Deleted progression track{" "}
          <span className="font-medium">{actionData.deletedTrackName}</span>.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor="pattern-filter"
          className="text-sm font-medium text-muted-foreground"
        >
          Movement pattern
        </label>
        <select
          id="pattern-filter"
          value={movementPattern}
          onChange={(e) => handlePatternChange(e.target.value)}
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <option value="">All movement patterns</option>
          {exerciseMovementPatternValues.map((pattern) => (
            <option key={pattern} value={pattern}>
              {exerciseMovementPatternLabels[pattern]}
            </option>
          ))}
        </select>
        <span className="text-sm text-muted-foreground">
          {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
        </span>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your custom tracks</h2>
          <Badge variant="secondary">{customTracks.length}</Badge>
        </div>

        {customTracks.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              You haven&apos;t created any custom progression tracks
              {movementPattern ? " for this movement pattern" : ""} yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {customTracks.map((track) => (
              <Card key={track.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <TrendUpIcon className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{track.name}</span>
                      </CardTitle>
                      <CardDescription className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {exerciseMovementPatternLabels[track.movementPattern]}
                        </Badge>
                        <Badge variant="secondary">Custom</Badge>
                        {track.minExperienceBand !== "beginner" ? (
                          <Badge variant="outline">
                            Min: {experienceBandLabels[track.minExperienceBand]}
                          </Badge>
                        ) : null}
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="icon-sm" asChild>
                        <Link
                          to={`/dashboard/progressions/${track.id}/edit`}
                          aria-label={`Edit ${track.name}`}
                          title="Edit track"
                        >
                          <PencilSimpleIcon />
                        </Link>
                      </Button>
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
                        <input type="hidden" name="trackId" value={track.id} />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${track.name}`}
                          title="Delete track"
                        >
                          <TrashIcon />
                        </Button>
                      </Form>
                    </div>
                  </div>
                  {track.description ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {track.description}
                    </p>
                  ) : null}
                </CardHeader>
                <CardContent className="pt-0">
                  <ol className="space-y-1.5">
                    {track.entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Badge
                          variant={entry.level === 0 ? "default" : "secondary"}
                          className="w-11 justify-center font-mono text-xs"
                        >
                          {formatProgressionLevel(entry.level)}
                        </Badge>
                        <span className="truncate">{entry.exerciseName}</span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">System library tracks</h2>
          <Badge variant="secondary">{systemTracks.length}</Badge>
        </div>

        {systemTracks.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No system progression tracks match this filter.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {systemTracks.map((track) => (
              <Card key={track.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendUpIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{track.name}</span>
                  </CardTitle>
                  <CardDescription className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {exerciseMovementPatternLabels[track.movementPattern]}
                    </Badge>
                    <Badge variant="secondary">System</Badge>
                  </CardDescription>
                  {track.description ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {track.description}
                    </p>
                  ) : null}
                </CardHeader>
                <CardContent className="pt-0">
                  <ol className="space-y-1.5">
                    {track.entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Badge
                          variant={entry.level === 0 ? "default" : "secondary"}
                          className="w-11 justify-center font-mono text-xs"
                        >
                          {formatProgressionLevel(entry.level)}
                        </Badge>
                        <span className="truncate">{entry.exerciseName}</span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
