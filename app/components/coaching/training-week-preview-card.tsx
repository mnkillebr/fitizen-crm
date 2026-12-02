import { BarbellIcon } from "@phosphor-icons/react"
import { Link } from "react-router"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { cn } from "~/lib/utils"
import { getTrainingDisplayStatus } from "~/lib/training-week"
import type { TrainingWorkoutSummary } from "../../../models/workout.server"

type TrainingWeekPreviewCardProps = {
  days: string[]
  workouts: TrainingWorkoutSummary[]
  href: string
}

function dayParts(dateInput: string) {
  const date = new Date(`${dateInput}T12:00:00`)
  return {
    weekday: date.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: "numeric" }),
  }
}

function markerForDay(workouts: TrainingWorkoutSummary[]) {
  if (workouts.length === 0) return "empty" as const
  const statuses = workouts.map((w) =>
    getTrainingDisplayStatus(w.status, new Date(w.workoutDate))
  )
  if (statuses.some((s) => s === "completed")) return "completed" as const
  if (statuses.some((s) => s === "missed" || s === "no_show")) return "missed" as const
  if (workouts.some((w) => w.kind === "session")) return "session" as const
  return "assigned" as const
}

const markerClass = {
  empty: "bg-muted",
  assigned: "bg-primary/70",
  session: "bg-primary",
  completed: "bg-emerald-500",
  missed: "bg-destructive",
} as const

export function TrainingWeekPreviewCard({
  days,
  workouts,
  href,
}: TrainingWeekPreviewCardProps) {
  const byDay = new Map<string, TrainingWorkoutSummary[]>()
  for (const day of days) byDay.set(day, [])
  for (const workout of workouts) {
    const list = byDay.get(workout.dateKey) ?? []
    list.push(workout)
    byDay.set(workout.dateKey, list)
  }

  const weekDays = days.slice(0, 7)

  return (
    <Link to={href} className="rounded-xl transition-colors hover:bg-muted/30">
      <Card className="h-full transition-colors hover:border-primary/40">
        <CardHeader>
          <BarbellIcon className="size-5 text-primary" />
          <CardTitle className="text-lg">Training</CardTitle>
          <CardDescription>
            This week at a glance — sessions, assigned workouts, and progress.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((day) => {
              const parts = dayParts(day)
              const marker = markerForDay(byDay.get(day) ?? [])
              return (
                <div key={day} className="text-center">
                  <p className="text-[10px] font-medium text-muted-foreground">
                    {parts.weekday.slice(0, 1)}
                  </p>
                  <p className="mt-1 text-xs font-semibold">{parts.day}</p>
                  <span
                    className={cn(
                      "mx-auto mt-2 block size-2 rounded-full",
                      markerClass[marker]
                    )}
                  />
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-xs font-medium text-primary">Open training</p>
        </CardContent>
      </Card>
    </Link>
  )
}
