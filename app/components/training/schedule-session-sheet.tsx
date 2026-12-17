import { Form, useNavigation } from "react-router"
import { useEffect, useState } from "react"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { SESSION_DURATIONS, SESSION_LOCATIONS } from "~/lib/calendar-form"
import type { TrainingWorkoutSummary } from "../../../models/workout.server"

const locationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

type UnlinkedSessionOption = {
  id: string
  title: string
  startsAt: string
  dateKey: string
  durationMinutes: number
  location: (typeof SESSION_LOCATIONS)[number]
}

type ScheduleSessionSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  workout: TrainingWorkoutSummary | null
  timeZone: string
  unlinkedSessions: UnlinkedSessionOption[]
  formError?: string | null
}

export function ScheduleSessionSheet({
  open,
  onOpenChange,
  workout,
  timeZone,
  unlinkedSessions,
  formError,
}: ScheduleSessionSheetProps) {
  const navigation = useNavigation()
  const busy =
    navigation.state !== "idle" &&
    navigation.formData?.get("intent") === "schedule-session"
  const [startTime, setStartTime] = useState("09:00")
  const [durationMinutes, setDurationMinutes] = useState("60")
  const [location, setLocation] =
    useState<(typeof SESSION_LOCATIONS)[number]>("in_person")

  const matchingSession = workout
    ? unlinkedSessions.find((session) => session.dateKey === workout.dateKey)
    : undefined

  useEffect(() => {
    if (!open) return
    setStartTime("09:00")
    setDurationMinutes(
      matchingSession ? String(matchingSession.durationMinutes) : "60"
    )
    setLocation(matchingSession?.location ?? "in_person")
  }, [
    open,
    matchingSession?.id,
    matchingSession?.durationMinutes,
    matchingSession?.location,
  ])

  if (!workout) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Schedule session</SheetTitle>
          <SheetDescription>
            Put {workout.title ?? "this workout"} on the calendar. Rescheduling
            the session will move the workout with it.
          </SheetDescription>
        </SheetHeader>

        <Form method="post" className="flex flex-1 flex-col gap-4 px-6 pb-2">
          <input type="hidden" name="intent" value="schedule-session" />
          <input type="hidden" name="workoutId" value={workout.id} />
          <input type="hidden" name="startDate" value={workout.dateKey} />
          <input type="hidden" name="timeZone" value={timeZone} />

          {matchingSession ? (
            <p className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
              An unlinked session already exists on this day (
              {matchingSession.title} · {matchingSession.durationMinutes} min).
              Scheduling will attach this workout to that session and keep its
              current time.
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="schedule-start-time">Start time</Label>
                <Input
                  id="schedule-start-time"
                  name="startTime"
                  type="time"
                  required
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration</Label>
                <Select
                  value={durationMinutes}
                  onValueChange={(value) => {
                    if (value) setDurationMinutes(value)
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SESSION_DURATIONS.map((duration) => (
                      <SelectItem key={duration} value={String(duration)}>
                        {duration} min
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input
                  type="hidden"
                  name="durationMinutes"
                  value={durationMinutes}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Location</Label>
                <Select
                  value={location}
                  onValueChange={(value) => {
                    if (
                      value === "in_person" ||
                      value === "phone" ||
                      value === "video_call"
                    ) {
                      setLocation(value)
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SESSION_LOCATIONS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {locationLabels[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input type="hidden" name="location" value={location} />
              </div>
            </>
          )}

          {matchingSession ? (
            <>
              <input type="hidden" name="startTime" value="09:00" />
              <input
                type="hidden"
                name="durationMinutes"
                value={String(matchingSession.durationMinutes)}
              />
              <input
                type="hidden"
                name="location"
                value={matchingSession.location}
              />
            </>
          ) : null}

          {formError ? (
            <p className="text-sm text-destructive">{formError}</p>
          ) : null}

          <SheetFooter className="px-0">
            <Button type="submit" disabled={busy}>
              {busy
                ? matchingSession
                  ? "Linking session..."
                  : "Creating session..."
                : matchingSession
                  ? "Link to existing session"
                  : "Create session"}
            </Button>
          </SheetFooter>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
