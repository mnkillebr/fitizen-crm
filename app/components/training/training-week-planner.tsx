import { CaretLeftIcon, CaretRightIcon, PlusIcon } from "@phosphor-icons/react"
import { Link, useNavigate, useNavigation, useSearchParams } from "react-router"
import { useEffect, useMemo, useRef, useState } from "react"

import { AssignWorkoutSheet } from "~/components/training/assign-workout-sheet"
import { ScheduleSessionSheet } from "~/components/training/schedule-session-sheet"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { cn } from "~/lib/utils"
import {
  formatTrainingRangeLabel,
  getTrainingDisplayStatus,
  shiftTrainingAnchor,
  startOfWeekDateInput,
  trainingDisplayStatusLabels,
  trainingKindLabels,
  type TrainingSpanWeeks,
} from "~/lib/training-week"
import type { TrainingWorkoutSummary } from "../../../models/workout.server"
import type { WorkoutTemplateSelect } from "../../../models/workout-template.server"

type TrainingWeekPlannerProps = {
  mode?: "coach" | "member"
  anchor: string
  endDate: string
  span: TrainingSpanWeeks
  days: string[]
  workouts: TrainingWorkoutSummary[]
  templates?: WorkoutTemplateSelect[]
  assignError?: string | null
  scheduleError?: string | null
  scheduledSession?: boolean
  timeZone?: string
  unlinkedSessions?: Array<{
    id: string
    title: string
    startsAt: string
    dateKey: string
    durationMinutes: number
    location: "in_person" | "phone" | "video_call"
  }>
  getWorkoutHref: (workout: TrainingWorkoutSummary) => string
  /** Member mode: build create URL for a day. */
  getCreateHref?: (date: string) => string
  /** Member mode: edit link for own ad-hoc workouts. */
  getEditHref?: (workout: TrainingWorkoutSummary) => string | null
  memberId?: string
}

function dayLabelParts(dateInput: string) {
  const date = new Date(`${dateInput}T12:00:00`)
  return {
    weekday: date.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(),
    day: date.toLocaleDateString(undefined, { day: "2-digit" }),
    full: date.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    }),
  }
}

function isSameLocalDay(dateInput: string, now = new Date()) {
  const today = new Date(now)
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, "0")
  const dd = String(today.getDate()).padStart(2, "0")
  return dateInput === `${yyyy}-${mm}-${dd}`
}

function WorkoutCard({
  workout,
  href,
  editHref,
  onSchedule,
}: {
  workout: TrainingWorkoutSummary
  href: string
  editHref?: string | null
  onSchedule?: () => void
}) {
  const displayStatus = getTrainingDisplayStatus(
    workout.status,
    new Date(workout.workoutDate)
  )
  const showStatusBadge = displayStatus !== "scheduled"
  const kindLabel =
    workout.createdById && workout.kind === "assigned"
      ? "My workout"
      : trainingKindLabels[workout.kind]

  return (
    <div className="rounded-lg border bg-background p-3 transition-colors hover:border-primary/40 hover:bg-muted/20">
      <Link to={href} className="block">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {kindLabel}
            </p>
            <p className="mt-1 text-sm font-semibold uppercase tracking-wide">
              {workout.title ??
                (workout.kind === "session"
                  ? "Session workout"
                  : "Assigned workout")}
            </p>
          </div>
          <Badge
            variant={
              displayStatus === "missed" || displayStatus === "no_show"
                ? "destructive"
                : workout.kind === "session"
                  ? "default"
                  : "outline"
            }
          >
            {showStatusBadge
              ? trainingDisplayStatusLabels[displayStatus]
              : workout.kind === "session"
                ? "Session"
                : workout.createdById
                  ? "Mine"
                  : "Assigned"}
          </Badge>
        </div>
        {workout.blocks.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {workout.blocks.slice(0, 3).map((block) => (
              <li
                key={block.id}
                className="rounded-md bg-muted/50 px-2 py-1.5 text-xs text-muted-foreground"
              >
                <span className="font-medium text-foreground">
                  {block.name ?? "Block"}
                </span>
                <span className="mt-0.5 block">
                  {block.exerciseCount} exercise
                  {block.exerciseCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            {workout.exerciseCount} exercise
            {workout.exerciseCount === 1 ? "" : "s"}
          </p>
        )}
      </Link>
      {editHref ? (
        <Button variant="ghost" size="sm" className="mt-2 w-full" asChild>
          <Link to={editHref}>Edit</Link>
        </Button>
      ) : null}
      {onSchedule ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2 w-full"
          onClick={onSchedule}
        >
          Schedule session
        </Button>
      ) : null}
    </div>
  )
}

export function TrainingWeekPlanner({
  mode = "coach",
  anchor,
  endDate,
  span,
  days,
  workouts,
  templates = [],
  assignError,
  scheduleError,
  scheduledSession = false,
  timeZone = "UTC",
  unlinkedSessions = [],
  getWorkoutHref,
  getCreateHref,
  getEditHref,
  memberId,
}: TrainingWeekPlannerProps) {
  const navigate = useNavigate()
  const navigation = useNavigation()
  const [, setSearchParams] = useSearchParams()
  const [assignDate, setAssignDate] = useState<string | null>(null)
  const [scheduleWorkout, setScheduleWorkout] =
    useState<TrainingWorkoutSummary | null>(null)
  const submittedScheduleRef = useRef(false)

  useEffect(() => {
    const intent = navigation.formData?.get("intent")
    if (navigation.state !== "idle" && intent === "schedule-session") {
      submittedScheduleRef.current = true
      return
    }

    if (navigation.state === "idle" && submittedScheduleRef.current) {
      if (scheduleError) {
        submittedScheduleRef.current = false
        return
      }
      if (scheduledSession) {
        submittedScheduleRef.current = false
        setScheduleWorkout(null)
      }
    }
  }, [navigation.state, navigation.formData, scheduledSession, scheduleError])

  const canScheduleWorkout = (workout: TrainingWorkoutSummary) =>
    mode === "coach" &&
    workout.kind === "assigned" &&
    workout.status !== "completed"

  const workoutsByDay = useMemo(() => {
    const map = new Map<string, TrainingWorkoutSummary[]>()
    for (const day of days) map.set(day, [])
    for (const workout of workouts) {
      const list = map.get(workout.dateKey)
      if (list) list.push(workout)
      else map.set(workout.dateKey, [workout])
    }
    return map
  }, [days, workouts])

  const updateParams = (next: {
    span?: TrainingSpanWeeks
    anchor?: string
  }) => {
    const params = new URLSearchParams()
    params.set("span", String(next.span ?? span))
    params.set("anchor", next.anchor ?? anchor)
    setSearchParams(params)
  }

  const weeks = useMemo(() => {
    const chunks: string[][] = []
    for (let i = 0; i < days.length; i += 7) {
      chunks.push(days.slice(i, i + 7))
    }
    return chunks
  }, [days])

  const assignDateLabel = assignDate ? dayLabelParts(assignDate).full : ""

  const onAddDay = (day: string) => {
    if (mode === "member" && getCreateHref) {
      navigate(getCreateHref(day))
      return
    }
    setAssignDate(day)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateParams({
                anchor: startOfWeekDateInput(new Date()),
              })
            }
          >
            Today
          </Button>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Previous range"
              onClick={() =>
                updateParams({
                  anchor: shiftTrainingAnchor(anchor, span, -1),
                })
              }
            >
              <CaretLeftIcon />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Next range"
              onClick={() =>
                updateParams({
                  anchor: shiftTrainingAnchor(anchor, span, 1),
                })
              }
            >
              <CaretRightIcon />
            </Button>
          </div>
          <p className="text-sm font-medium">
            {formatTrainingRangeLabel(anchor, endDate)}
          </p>
        </div>

        <div className="inline-flex rounded-lg border p-1">
          {([1, 2, 4] as TrainingSpanWeeks[]).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={span === value ? "default" : "ghost"}
              className="rounded-md"
              onClick={() => updateParams({ span: value })}
            >
              {value} week{value === 1 ? "" : "s"}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3 sm:hidden">
        {days.map((day) => {
          const labels = dayLabelParts(day)
          const dayWorkouts = workoutsByDay.get(day) ?? []
          const isToday = isSameLocalDay(day)

          return (
            <div key={day} className="flex gap-3">
              <div className="w-12 shrink-0 pt-3 text-center">
                <p className="text-xs font-medium text-muted-foreground">
                  {labels.weekday}
                </p>
                <p
                  className={cn(
                    "mt-1 text-sm font-semibold",
                    isToday &&
                      "mx-auto flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  )}
                >
                  {labels.day}
                </p>
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                {dayWorkouts.length > 0 ? (
                  dayWorkouts.map((workout) => (
                    <WorkoutCard
                      key={workout.id}
                      workout={workout}
                      href={getWorkoutHref(workout)}
                      editHref={
                        memberId &&
                        workout.createdById === memberId &&
                        getEditHref
                          ? getEditHref(workout)
                          : null
                      }
                      onSchedule={
                        canScheduleWorkout(workout)
                          ? () => setScheduleWorkout(workout)
                          : undefined
                      }
                    />
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddDay(day)}
                    className="flex h-16 w-full items-center justify-center rounded-lg border border-dashed bg-muted/20 text-primary transition-colors hover:bg-muted/40"
                    aria-label={
                      mode === "member"
                        ? `Add workout on ${labels.full}`
                        : `Assign workout on ${labels.full}`
                    }
                  >
                    <PlusIcon className="size-5" />
                  </button>
                )}
                {dayWorkouts.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => onAddDay(day)}
                  >
                    <PlusIcon />
                    {mode === "member" ? "Add workout" : "Assign workout"}
                  </Button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      <div className="hidden space-y-6 sm:block">
        {weeks.map((weekDays) => (
          <div
            key={weekDays[0]}
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${weekDays.length}, minmax(0, 1fr))`,
            }}
          >
            {weekDays.map((day) => {
              const labels = dayLabelParts(day)
              const dayWorkouts = workoutsByDay.get(day) ?? []
              const isToday = isSameLocalDay(day)

              return (
                <div
                  key={day}
                  className="min-h-48 rounded-lg border bg-muted/15 p-2"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {labels.weekday}
                      </p>
                      <p
                        className={cn(
                          "text-sm font-semibold",
                          isToday &&
                            "inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
                        )}
                      >
                        {labels.day}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={
                        mode === "member"
                          ? `Add workout on ${labels.full}`
                          : `Assign workout on ${labels.full}`
                      }
                      onClick={() => onAddDay(day)}
                    >
                      <PlusIcon />
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {dayWorkouts.map((workout) => (
                      <WorkoutCard
                        key={workout.id}
                        workout={workout}
                        href={getWorkoutHref(workout)}
                        editHref={
                          memberId &&
                          workout.createdById === memberId &&
                          getEditHref
                            ? getEditHref(workout)
                            : null
                        }
                        onSchedule={
                          canScheduleWorkout(workout)
                            ? () => setScheduleWorkout(workout)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {mode === "coach" ? (
        <AssignWorkoutSheet
          open={Boolean(assignDate)}
          onOpenChange={(open) => {
            if (!open) setAssignDate(null)
          }}
          dateLabel={assignDateLabel}
          workoutDate={assignDate ?? ""}
          templates={templates}
          formError={assignError}
        />
      ) : null}

      {mode === "coach" ? (
        <ScheduleSessionSheet
          open={Boolean(scheduleWorkout)}
          onOpenChange={(open) => {
            if (!open) setScheduleWorkout(null)
          }}
          workout={scheduleWorkout}
          timeZone={timeZone}
          unlinkedSessions={unlinkedSessions}
          formError={scheduleError}
        />
      ) : null}
    </div>
  )
}
