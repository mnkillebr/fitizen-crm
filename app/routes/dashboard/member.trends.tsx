import { ArrowLeftIcon } from "@phosphor-icons/react"
import { Link, useLoaderData } from "react-router"

import type { Route } from "./+types/member.trends"
import { StrengthTrends } from "~/components/strength-trends"
import { Button } from "~/components/ui/button"
import { requireRole } from "~/lib/auth.server"
import {
  buildStrengthTrendSlides,
  getUniqueExerciseIds,
  parseTrendIndex,
  resolveTrendSelections,
} from "~/lib/strength-trends"
import {
  getExerciseLogEntries,
  getLoggedExercisesForMember,
  type ExerciseLogVolumePoint,
} from "../../../models/exercise.server"
import {
  getPreviousCompletedLogForMember,
  getUpcomingWorkoutForMember,
} from "../../../models/workout.server"

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const searchParams = new URL(request.url).searchParams

  const [upcomingWorkout, previousWorkout, loggedExercises] = await Promise.all([
    getUpcomingWorkoutForMember(user.id),
    getPreviousCompletedLogForMember(user.id),
    getLoggedExercisesForMember(user.id),
  ])

  const trendSelections = resolveTrendSelections(searchParams, loggedExercises)
  const uniqueExerciseIds = getUniqueExerciseIds(trendSelections)
  const logEntries = await Promise.all(
    uniqueExerciseIds.map((exerciseId) =>
      getExerciseLogEntries(user.id, exerciseId)
    )
  )
  const logsByExerciseId = Object.fromEntries(
    uniqueExerciseIds.map((exerciseId, index) => [
      exerciseId,
      logEntries[index] as ExerciseLogVolumePoint[],
    ])
  )
  const trendSlides = buildStrengthTrendSlides(
    trendSelections,
    loggedExercises,
    logsByExerciseId
  )
  const trendIndex = parseTrendIndex(searchParams.get("t"))

  return {
    upcomingWorkout,
    previousWorkout,
    loggedExercises,
    trendSlides,
    trendIndex,
  }
}

export default function MemberWorkouts() {
  const {
    upcomingWorkout,
    previousWorkout,
    loggedExercises,
    trendSlides,
    trendIndex,
  } = useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to="/dashboard/member">
            <ArrowLeftIcon />
            Back to dashboard
          </Link>
        </Button>

        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Strength Trends</h1>
          <p className="mt-2 text-muted-foreground">
            Track your strength and volume over time.
          </p>
        </div>
      </div>

      <StrengthTrends
        exercises={loggedExercises}
        slides={trendSlides}
        trendIndex={trendIndex}
        description="Track your strength and volume over time."
      />
    </div>
  )
}
