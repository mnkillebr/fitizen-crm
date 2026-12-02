import { CalendarBlankIcon } from "@phosphor-icons/react"
import { Link } from "react-router"

import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import type { MemberCalendarSession } from "../../../models/member-coaching.server"

const locationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

type SessionsPreviewCardProps = {
  upcomingThisWeekCount: number
  nextSession: MemberCalendarSession | null
  sessionsHref: string
  getSessionHref: (sessionId: string) => string
}

export function SessionsPreviewCard({
  upcomingThisWeekCount,
  nextSession,
  sessionsHref,
  getSessionHref,
}: SessionsPreviewCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CalendarBlankIcon className="size-5 text-primary" />
        <CardTitle className="text-lg">Sessions</CardTitle>
        <CardDescription>
          {upcomingThisWeekCount === 0
            ? "No sessions scheduled this week."
            : `${upcomingThisWeekCount} upcoming session${
                upcomingThisWeekCount === 1 ? "" : "s"
              } this week.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {nextSession ? (
          <Link
            to={getSessionHref(nextSession.id)}
            className="block rounded-md border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Next session
            </p>
            <p className="mt-1 font-medium">{nextSession.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {new Date(nextSession.startsAt).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              · {nextSession.durationMinutes} min ·{" "}
              {locationLabels[nextSession.location]}
            </p>
            <p className="mt-3 text-xs font-medium text-primary">View details</p>
          </Link>
        ) : (
          <div className="rounded-md border border-dashed p-6 text-center">
            <p className="text-sm font-medium">No upcoming sessions</p>
            <p className="mt-1 text-sm text-muted-foreground">
              When your coach books a meeting, it will show up here.
            </p>
          </div>
        )}
        <Button variant="outline" size="sm" asChild>
          <Link to={sessionsHref}>View all</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
