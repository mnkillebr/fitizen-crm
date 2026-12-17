import { ArrowLeftIcon } from "@phosphor-icons/react"
import { Link, useLoaderData } from "react-router"

import type { Route } from "./+types/member.coaching.training"
import { TrainingWeekPlanner } from "~/components/training/training-week-planner"
import { Button } from "~/components/ui/button"
import { requireRole } from "~/lib/auth.server"
import {
  getTrainingRangeBounds,
  parseTrainingAnchor,
  parseTrainingSpan,
} from "~/lib/training-week"
import { getTrainingWorkoutsForMemberInRange } from "../../../models/member-coaching.server"

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const searchParams = new URL(request.url).searchParams
  const span = parseTrainingSpan(searchParams.get("span"))
  const anchor = parseTrainingAnchor(searchParams.get("anchor"))
  const { start, end, endDate, days } = getTrainingRangeBounds(anchor, span)

  const workouts = await getTrainingWorkoutsForMemberInRange(
    user.id,
    start,
    end
  )

  return {
    memberId: user.id,
    span,
    anchor,
    endDate,
    days,
    workouts,
  }
}

export default function MemberCoachingTrainingPage() {
  const { memberId, span, anchor, endDate, days, workouts } =
    useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member/coaching">
            <ArrowLeftIcon />
            Back to coaching
          </Link>
        </Button>

        <h1 className="text-3xl font-semibold tracking-tight">Training</h1>
        <p className="mt-2 text-muted-foreground">
          View assigned workouts and sessions, or add your own for a day.
          Start a workout on its scheduled day to log it.
        </p>
      </div>

      <TrainingWeekPlanner
        mode="member"
        memberId={memberId}
        anchor={anchor}
        endDate={endDate}
        span={span}
        days={days}
        workouts={workouts}
        getWorkoutHref={(workout) =>
          workout.status === "completed" && workout.completedLogId
            ? `/dashboard/member/workout-log/${workout.completedLogId}`
            : `/dashboard/member/coaching/workouts/${workout.id}`
        }
        getCreateHref={(date) =>
          `/dashboard/member/coaching/training/new?date=${date}`
        }
        getEditHref={(workout) =>
          workout.status === "scheduled"
            ? `/dashboard/member/coaching/training/${workout.id}/edit`
            : null
        }
      />
    </div>
  )
}
