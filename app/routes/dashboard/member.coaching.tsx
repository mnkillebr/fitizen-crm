import { Link, useLoaderData } from "react-router"

import type { Route } from "./+types/member.coaching"
import { SessionsPreviewCard } from "~/components/coaching/sessions-preview-card"
import { TrainingWeekPreviewCard } from "~/components/coaching/training-week-preview-card"
import { requireRole } from "~/lib/auth.server"
import {
  getTrainingRangeBounds,
  parseTrainingAnchor,
} from "~/lib/training-week"
import {
  getNextCalendarSessionForMember,
  getTrainingWorkoutsForMemberInRange,
  listCalendarSessionsForMemberInRange,
} from "../../../models/member-coaching.server"

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const anchor = parseTrainingAnchor(null)
  const { start, end, days } = getTrainingRangeBounds(anchor, 1)
  const now = new Date()

  const [workouts, nextSession, weekSessions] = await Promise.all([
    getTrainingWorkoutsForMemberInRange(user.id, start, end),
    getNextCalendarSessionForMember(user.id, now),
    listCalendarSessionsForMemberInRange(user.id, start, end),
  ])

  const upcomingThisWeekCount = weekSessions.filter(
    (session) => new Date(session.startsAt).getTime() >= now.getTime()
  ).length

  return {
    days,
    workouts,
    nextSession,
    upcomingThisWeekCount,
  }
}

export default function MemberCoachingPage() {
  const { days, workouts, nextSession, upcomingThisWeekCount } =
    useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Coaching</h1>
        <p className="mt-2 text-muted-foreground">
          Your training week and upcoming sessions with your coach.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TrainingWeekPreviewCard
          days={days}
          workouts={workouts}
          href="/dashboard/member/coaching/training"
        />
        <SessionsPreviewCard
          upcomingThisWeekCount={upcomingThisWeekCount}
          nextSession={nextSession}
          sessionsHref="/dashboard/member/coaching/sessions"
          getSessionHref={(sessionId) =>
            `/dashboard/member/coaching/sessions/${sessionId}`
          }
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Prefer the classic workouts list?{" "}
        <Link
          to="/dashboard/member/workouts"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Open workouts
        </Link>
        .
      </p>
    </div>
  )
}
