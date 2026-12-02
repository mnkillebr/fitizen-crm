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
import type { NextCalendarSessionForClient } from "../../models/calendar-session.server"

const sessionLocationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

type NextSessionCardProps = {
  session: NextCalendarSessionForClient | null
  getWorkoutHref?: (workoutId: string) => string
  calendarHref?: string
}

export function NextSessionCard({
  session,
  getWorkoutHref,
  calendarHref = "/dashboard/coach/calendar",
}: NextSessionCardProps) {
  if (!session) {
    return (
      <Card>
        <CardHeader>
          <CalendarBlankIcon className="size-5 text-primary" />
          <CardTitle className="text-lg">Next session</CardTitle>
          <CardDescription>
            Upcoming meeting with this client.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed p-6 text-center">
            <p className="text-sm font-medium">No upcoming session</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Schedule a session on the calendar to see it here.
            </p>
            <Link
              to={calendarHref}
              className="mt-3 inline-block text-xs font-medium text-primary"
            >
              Open calendar
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  const workoutHref =
    session.workoutId && getWorkoutHref
      ? getWorkoutHref(session.workoutId)
      : undefined

  const content = (
    <div className="rounded-md border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Session
          </p>
          <p className="mt-1 font-medium">{session.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(session.startsAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {session.durationMinutes} min ·{" "}
            {sessionLocationLabels[session.location]}
          </p>
          {session.workoutTitle || session.workoutStyle ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Workout: {session.workoutTitle ?? "Assigned workout"}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              No workout linked to this session.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {session.workoutStyle ? (
            <Badge variant="secondary">
              {workoutStyleLabels[session.workoutStyle]}
            </Badge>
          ) : null}
          {session.workoutStatus ? (
            <Badge variant="secondary">
              {workoutStatusLabels[session.workoutStatus]}
            </Badge>
          ) : null}
        </div>
      </div>
      {workoutHref ? (
        <p className="mt-3 text-xs font-medium text-primary">Preview workout</p>
      ) : (
        <p className="mt-3 text-xs font-medium text-primary">View on calendar</p>
      )}
    </div>
  )

  return (
    <Card>
      <CardHeader>
        <CalendarBlankIcon className="size-5 text-primary" />
        <CardTitle className="text-lg">Next session</CardTitle>
        <CardDescription>
          Upcoming meeting with this client.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {workoutHref ? (
          <Link to={workoutHref} className="block">
            {content}
          </Link>
        ) : (
          <Link to={calendarHref} className="block">
            {content}
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
