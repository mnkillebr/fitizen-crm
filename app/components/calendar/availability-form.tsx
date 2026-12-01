import { PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { Form, useNavigation } from "react-router"
import { useEffect, useState } from "react"

import { ResponsiveFormShell } from "~/components/calendar/responsive-form-shell"
import type { CalendarAvailabilitySchedule } from "~/components/calendar/calendar-types"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { WEEKDAY_LABELS } from "~/lib/calendar-form"
import { minuteOfDayToTimeLabel } from "~/lib/calendar-time"

type DayDraft = {
  isAvailable: boolean
  slots: Array<{ startTime: string; endTime: string }>
}

type AvailabilityFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  timeZone: string
  editing?: CalendarAvailabilitySchedule | null
  fieldErrors?: Record<string, string | undefined>
  formError?: string
}

function emptyDays(): DayDraft[] {
  return WEEKDAY_LABELS.map(() => ({
    isAvailable: false,
    slots: [{ startTime: "09:00", endTime: "17:00" }],
  }))
}

export function AvailabilityForm({
  open,
  onOpenChange,
  timeZone,
  editing,
  fieldErrors,
  formError,
}: AvailabilityFormProps) {
  const navigation = useNavigation()
  const busy = navigation.state !== "idle"
  const [name, setName] = useState("")
  const [days, setDays] = useState<DayDraft[]>(emptyDays)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setName(editing.name)
      const next = emptyDays()
      for (const day of editing.days) {
        next[day.dayOfWeek] = {
          isAvailable: day.isAvailable,
          slots:
            day.slots.length > 0
              ? day.slots.map((slot) => ({
                  startTime: minuteOfDayToTimeLabel(slot.startMinute),
                  endTime: minuteOfDayToTimeLabel(slot.endMinute),
                }))
              : [{ startTime: "09:00", endTime: "17:00" }],
        }
      }
      setDays(next)
      return
    }
    setName("")
    setDays(emptyDays())
  }, [open, editing])

  return (
    <ResponsiveFormShell
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit availability" : "Add availability"}
      description="Create a named weekly schedule clients can use for booking later."
    >
      <Form method="post" className="space-y-4">
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <input type="hidden" name="timeZone" value={editing?.timeZone ?? timeZone} />

        <div className="space-y-2">
          <Label htmlFor="scheduleName">Schedule name</Label>
          <Input
            id="scheduleName"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Regular hours"
          />
          {fieldErrors?.name ? (
            <p className="text-xs text-destructive">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div className="space-y-3">
          {WEEKDAY_LABELS.map((label, dayOfWeek) => {
            const day = days[dayOfWeek]
            return (
              <div
                key={label}
                className="rounded-lg border border-border/60 p-3 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor={`day-${dayOfWeek}`}>{label}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {day.isAvailable ? "Available" : "Unavailable"}
                    </span>
                    <input
                      type="checkbox"
                      name={`day_${dayOfWeek}_available`}
                      value="on"
                      checked={day.isAvailable}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setDays((current) =>
                          current.map((item, index) =>
                            index === dayOfWeek
                              ? { ...item, isAvailable: checked }
                              : item
                          )
                        )
                      }}
                      className="size-4"
                      id={`day-${dayOfWeek}`}
                    />
                  </div>
                </div>

                {day.isAvailable ? (
                  <div className="space-y-2">
                    {day.slots.map((slot, slotIndex) => (
                      <div
                        key={`${dayOfWeek}-${slotIndex}`}
                        className="flex flex-wrap items-end gap-2"
                      >
                        <div className="space-y-1">
                          <Label className="text-xs">Start</Label>
                          <Input
                            type="time"
                            name={`day_${dayOfWeek}_slot_${slotIndex}_start`}
                            value={slot.startTime}
                            onChange={(event) => {
                              const value = event.target.value
                              setDays((current) =>
                                current.map((item, index) => {
                                  if (index !== dayOfWeek) return item
                                  const slots = [...item.slots]
                                  slots[slotIndex] = {
                                    ...slots[slotIndex],
                                    startTime: value,
                                  }
                                  return { ...item, slots }
                                })
                              )
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">End</Label>
                          <Input
                            type="time"
                            name={`day_${dayOfWeek}_slot_${slotIndex}_end`}
                            value={slot.endTime}
                            onChange={(event) => {
                              const value = event.target.value
                              setDays((current) =>
                                current.map((item, index) => {
                                  if (index !== dayOfWeek) return item
                                  const slots = [...item.slots]
                                  slots[slotIndex] = {
                                    ...slots[slotIndex],
                                    endTime: value,
                                  }
                                  return { ...item, slots }
                                })
                              )
                            }}
                          />
                        </div>
                        {day.slots.length > 1 ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setDays((current) =>
                                current.map((item, index) => {
                                  if (index !== dayOfWeek) return item
                                  return {
                                    ...item,
                                    slots: item.slots.filter(
                                      (_, idx) => idx !== slotIndex
                                    ),
                                  }
                                })
                              )
                            }
                          >
                            <TrashIcon className="size-4" />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setDays((current) =>
                          current.map((item, index) =>
                            index === dayOfWeek
                              ? {
                                  ...item,
                                  slots: [
                                    ...item.slots,
                                    { startTime: "09:00", endTime: "12:00" },
                                  ],
                                }
                              : item
                          )
                        )
                      }
                    >
                      <PlusIcon className="size-4" />
                      Add time slot
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>

        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            name="intent"
            value={editing ? "update-availability" : "create-availability"}
            disabled={busy}
          >
            {editing ? "Save schedule" : "Create schedule"}
          </Button>
          {editing ? (
            <Button
              type="submit"
              name="intent"
              value="delete-availability"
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
