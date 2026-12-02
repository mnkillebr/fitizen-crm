import { CalendarBlankIcon } from "@phosphor-icons/react"
import { Link } from "react-router"

import { Badge } from "~/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { workoutStyleLabels } from "~/lib/workout-builder"
import { workoutStatusLabels } from "~/lib/workout-log-form"
import type { TodayTrainingItem } from "../../models/today-training.server"

const sessionLocationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

type TodayTrainingCardProps = {
  item: TodayTrainingItem
  /** Build preview href when a workout can be opened. */
  getWorkoutHref?: (workoutId: string) => string
  emptyTitle?: string
  emptyDescription?: string
}

export function TodayTrainingCard({
  item,
  getWorkoutHref,
  emptyTitle = "Nothing scheduled today",
  emptyDescription = "No session or workout is assigned for today.",
}: TodayTrainingCardProps) {
  if (item.kind === "none") {
    return (
      <Card>
        <CardHeader>
          <CalendarBlankIcon className="size-5 text-primary" />
          <CardTitle className="text-lg">Today</CardTitle>
          <CardDescription>
            Your scheduled session or assigned workout for today.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed p-6 text-center">
            <p className="text-sm font-medium">{emptyTitle}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {emptyDescription}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (item.kind === "session") {
    const workoutId = item.workoutId
    const href =
      workoutId && getWorkoutHref ? getWorkoutHref(workoutId) : undefined
    const content = (
      <div className="rounded-md border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Session
            </p>
            <p className="mt-1 font-medium">{item.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {new Date(item.startsAt).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              · {item.durationMinutes} min ·{" "}
              {sessionLocationLabels[item.location]}
            </p>
            {item.workoutTitle || item.workoutStyle ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Workout: {item.workoutTitle ?? "Assigned workout"}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No workout linked to this session.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.workoutStyle ? (
              <Badge variant="secondary">
                {workoutStyleLabels[item.workoutStyle]}
              </Badge>
            ) : null}
            {item.workoutStatus ? (
              <Badge variant="secondary">
                {workoutStatusLabels[item.workoutStatus]}
              </Badge>
            ) : null}
          </div>
        </div>
        {href ? (
          <p className="mt-3 text-xs font-medium text-primary">Preview workout</p>
        ) : null}
      </div>
    )

    return (
      <Card>
        <CardHeader>
          <CalendarBlankIcon className="size-5 text-primary" />
          <CardTitle className="text-lg">Today</CardTitle>
          <CardDescription>
            Your scheduled session for today.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {href ? (
            <Link to={href} className="block">
              {content}
            </Link>
          ) : (
            content
          )}
        </CardContent>
      </Card>
    )
  }

  const href = getWorkoutHref?.(item.workoutId)
  const content = (
    <div className="rounded-md border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Assigned workout
          </p>
          <p className="mt-1 font-medium">{item.title ?? "Scheduled workout"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(item.workoutDate).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{workoutStyleLabels[item.style]}</Badge>
          <Badge variant="secondary">{workoutStatusLabels[item.status]}</Badge>
        </div>
      </div>
      {href ? (
        <p className="mt-3 text-xs font-medium text-primary">Preview workout</p>
      ) : null}
    </div>
  )

  return (
    <Card>
      <CardHeader>
        <CalendarBlankIcon className="size-5 text-primary" />
        <CardTitle className="text-lg">Today</CardTitle>
        <CardDescription>
          Your assigned workout for today.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {href ? (
          <Link to={href} className="block">
            {content}
          </Link>
        ) : (
          content
        )}
      </CardContent>
    </Card>
  )
}
