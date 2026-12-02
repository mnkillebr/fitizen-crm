import { ArrowLeftIcon, CalendarBlankIcon } from "@phosphor-icons/react"
import { Link, useLoaderData } from "react-router"

import type { Route } from "./+types/member.coaching.sessions"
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
import { listUpcomingAndPastSessionsForMember } from "../../../models/member-coaching.server"

const locationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const { upcoming, past } = await listUpcomingAndPastSessionsForMember(
    user.id,
    new Date()
  )
  return { upcoming, past }
}

function SessionRow({
  session,
}: {
  session: Awaited<
    ReturnType<typeof listUpcomingAndPastSessionsForMember>
  >["upcoming"][number]
}) {
  return (
    <Link
      to={`/dashboard/member/coaching/sessions/${session.id}`}
      className="block rounded-md border p-4 transition-colors hover:border-primary/40 hover:bg-muted/20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{session.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(session.startsAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {session.durationMinutes} min ·{" "}
            {locationLabels[session.location]}
          </p>
          {session.workoutTitle ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Workout: {session.workoutTitle}
            </p>
          ) : null}
        </div>
        <Badge variant="secondary">{locationLabels[session.location]}</Badge>
      </div>
    </Link>
  )
}

export default function MemberCoachingSessionsPage() {
  const { upcoming, past } = useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member/coaching">
            <ArrowLeftIcon />
            Back to coaching
          </Link>
        </Button>

        <h1 className="text-3xl font-semibold tracking-tight">Sessions</h1>
        <p className="mt-2 text-muted-foreground">
          Upcoming and past meetings with your coach.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarBlankIcon className="size-5 text-primary" />
            Upcoming
          </CardTitle>
          <CardDescription>
            Scheduled sessions that have not started yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcoming.length > 0 ? (
            upcoming.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))
          ) : (
            <div className="rounded-md border border-dashed p-6 text-center">
              <p className="text-sm font-medium">No upcoming sessions</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarBlankIcon className="size-5 text-primary" />
            Past
          </CardTitle>
          <CardDescription>Previous sessions.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {past.length > 0 ? (
            past.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))
          ) : (
            <div className="rounded-md border border-dashed p-6 text-center">
              <p className="text-sm font-medium">No past sessions yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
