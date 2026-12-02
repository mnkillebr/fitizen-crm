import { ArrowLeftIcon, CalendarBlankIcon } from "@phosphor-icons/react"
import { Link, useLoaderData } from "react-router"

import type { Route } from "./+types/member.coaching.sessions.$sessionId"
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
import { workoutStyleLabels } from "~/lib/workout-builder"
import { getCalendarSessionForMember } from "../../../models/member-coaching.server"

const locationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const session = await getCalendarSessionForMember(user.id, params.sessionId)
  if (!session) {
    throw new Response("Session not found", { status: 404 })
  }
  return { session }
}

export default function MemberCoachingSessionDetailPage() {
  const { session } = useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member/coaching/sessions">
            <ArrowLeftIcon />
            Back to sessions
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {session.title}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {new Date(session.startsAt).toLocaleString(undefined, {
                dateStyle: "full",
                timeStyle: "short",
              })}
            </p>
          </div>
          <Badge variant="secondary">{locationLabels[session.location]}</Badge>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarBlankIcon className="size-5 text-primary" />
            Session details
          </CardTitle>
          <CardDescription>
            {session.durationMinutes} minutes ·{" "}
            {locationLabels[session.location]}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {session.description ? (
            <p className="leading-relaxed text-muted-foreground">
              {session.description}
            </p>
          ) : null}
          {session.location === "in_person" && session.address ? (
            <p>
              <span className="font-medium">Address: </span>
              {session.address}
            </p>
          ) : null}
          {(session.location === "phone" ||
            session.location === "video_call") &&
          session.meetingUrl ? (
            <p>
              <span className="font-medium">Meeting link: </span>
              <a
                href={session.meetingUrl}
                className="text-primary underline-offset-4 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                {session.meetingUrl}
              </a>
            </p>
          ) : null}
          {session.workoutId ? (
            <div className="rounded-md border p-4">
              <p className="font-medium">
                Linked workout: {session.workoutTitle ?? "Workout"}
              </p>
              {session.workoutStyle ? (
                <p className="mt-1 text-muted-foreground">
                  {workoutStyleLabels[session.workoutStyle]}
                </p>
              ) : null}
              <Button variant="outline" size="sm" className="mt-3" asChild>
                <Link
                  to={`/dashboard/member/coaching/workouts/${session.workoutId}`}
                >
                  View workout
                </Link>
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground">
              No workout is linked to this session.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
