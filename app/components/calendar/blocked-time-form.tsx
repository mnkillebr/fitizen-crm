import { Form, useNavigation } from "react-router"
import { useEffect, useState } from "react"

import { ResponsiveFormShell } from "~/components/calendar/responsive-form-shell"
import type { CalendarBlockedEvent } from "~/components/calendar/calendar-types"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  formatDateInputInTimeZone,
  formatTimeInputInTimeZone,
} from "~/lib/calendar-time"

type BlockedTimeFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  timeZone: string
  editing?: CalendarBlockedEvent | null
  fieldErrors?: Record<string, string | undefined>
  formError?: string
}

export function BlockedTimeForm({
  open,
  onOpenChange,
  timeZone,
  editing,
  fieldErrors,
  formError,
}: BlockedTimeFormProps) {
  const navigation = useNavigation()
  const busy = navigation.state !== "idle"
  const [title, setTitle] = useState("")
  const [allDay, setAllDay] = useState(false)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [startTime, setStartTime] = useState("09:00")
  const [endTime, setEndTime] = useState("10:00")

  useEffect(() => {
    if (!open) return
    if (editing) {
      setTitle(editing.title ?? "")
      setAllDay(editing.allDay)
      setStartDate(
        formatDateInputInTimeZone(new Date(editing.startsAt), timeZone)
      )
      setEndDate(formatDateInputInTimeZone(new Date(editing.endsAt), timeZone))
      setStartTime(
        formatTimeInputInTimeZone(new Date(editing.startsAt), timeZone)
      )
      setEndTime(formatTimeInputInTimeZone(new Date(editing.endsAt), timeZone))
      return
    }
    const today = formatDateInputInTimeZone(new Date(), timeZone)
    setTitle("")
    setAllDay(false)
    setStartDate(today)
    setEndDate(today)
    setStartTime("09:00")
    setEndTime("10:00")
  }, [open, editing, timeZone])

  return (
    <ResponsiveFormShell
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit blocked time" : "Add blocked time"}
      description="Block time on your calendar so it cannot be booked."
    >
      <Form method="post" className="space-y-4">
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <input type="hidden" name="timeZone" value={timeZone} />

        <div className="space-y-2">
          <Label htmlFor="blockTitle">Title (optional)</Label>
          <Input
            id="blockTitle"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Personal time"
          />
        </div>

        <label className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm">
          <span>All day / multi-day block</span>
          <input
            type="checkbox"
            name="allDay"
            value="on"
            checked={allDay}
            onChange={(event) => setAllDay(event.target.checked)}
            className="size-4"
          />
        </label>

        {allDay ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="blockStartDate">Start date</Label>
              <Input
                id="blockStartDate"
                name="startDate"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="blockEndDate">End date</Label>
              <Input
                id="blockEndDate"
                name="endDate"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
              {fieldErrors?.endDate ? (
                <p className="text-xs text-destructive">{fieldErrors.endDate}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="timedStartDate">Date</Label>
              <Input
                id="timedStartDate"
                name="startDate"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="blockStartTime">Start time</Label>
                <Input
                  id="blockStartTime"
                  name="startTime"
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="blockEndTime">End time</Label>
                <Input
                  id="blockEndTime"
                  name="endTime"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
                {fieldErrors?.endTime ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.endTime}
                  </p>
                ) : null}
              </div>
            </div>
          </>
        )}

        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            name="intent"
            value={editing ? "update-block" : "create-block"}
            disabled={busy}
          >
            {editing ? "Save block" : "Create block"}
          </Button>
          {editing ? (
            <Button
              type="submit"
              name="intent"
              value="delete-block"
              variant="destructive"
              disabled={busy}
            >
              Delete
            </Button>
          ) : null}
        </div>
      </Form>
    </ResponsiveFormShell>
  )
}
