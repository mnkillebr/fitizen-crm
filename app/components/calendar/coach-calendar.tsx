import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react"
import { format, isSameMonth } from "date-fns"
import { useMemo } from "react"

import type {
  CalendarEvent,
  CalendarView,
} from "~/components/calendar/calendar-types"
import {
  durationToHeightPercent,
  eventsForDay,
  formatHourLabel,
  getDaysForView,
  getLocalMinuteOfDay,
  isToday,
  minuteToTopPercent,
  viewTitle,
} from "~/components/calendar/calendar-utils"
import { Button } from "~/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import {
  formatDateInputInTimeZone,
  minuteOfDayToTimeLabel,
} from "~/lib/calendar-time"
import { cn } from "~/lib/utils"

export type CalendarSlotSelection = {
  date: string
  time: string
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

function eventClassName(kind: CalendarEvent["kind"]) {
  if (kind === "session") {
    return "z-20 border-primary/40 bg-primary/15 text-foreground"
  }
  if (kind === "blocked") {
    return "z-10 border-destructive/30 bg-destructive/10 text-foreground"
  }
  return "z-0 border-emerald-500/20 bg-emerald-500/10 text-muted-foreground"
}

function eventStackOrder(kind: CalendarEvent["kind"]) {
  if (kind === "availability") return 0
  if (kind === "blocked") return 1
  return 2
}

function snapMinuteOfDay(minute: number) {
  const snapped = Math.round(minute / 15) * 15
  return Math.min(Math.max(snapped, 0), 23 * 60 + 45)
}

function TimedDayColumn({
  day,
  events,
  timeZone,
  onEventClick,
  onSlotClick,
}: {
  day: Date
  events: CalendarEvent[]
  timeZone: string
  onEventClick: (event: CalendarEvent) => void
  onSlotClick?: (slot: CalendarSlotSelection) => void
}) {
  const dayEvents = eventsForDay(events, day).slice().sort(
    (a, b) => eventStackOrder(a.kind) - eventStackOrder(b.kind)
  )

  return (
    <div
      className="relative min-h-[960px] cursor-pointer border-l border-border/50"
      onClick={(event) => {
        if (!onSlotClick) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.height <= 0) return
        const ratio = (event.clientY - rect.top) / rect.height
        const minute = snapMinuteOfDay(ratio * 24 * 60)
        onSlotClick({
          date: formatDateInputInTimeZone(day, timeZone),
          time: minuteOfDayToTimeLabel(minute),
        })
      }}
    >
      {HOURS.map((hour) => (
        <div
          key={hour}
          className="pointer-events-none absolute inset-x-0 border-t border-border/40"
          style={{ top: `${(hour / 24) * 100}%`, height: `${100 / 24}%` }}
        />
      ))}
      {dayEvents.map((event) => {
        const startMinute = getLocalMinuteOfDay(new Date(event.startsAt), timeZone)
        const endMinute = getLocalMinuteOfDay(new Date(event.endsAt), timeZone)
        const top = minuteToTopPercent(startMinute)
        const height = durationToHeightPercent(
          startMinute,
          Math.max(endMinute, startMinute + 15)
        )
        const isAvailability = event.kind === "availability"

        return (
          <button
            key={event.id}
            type="button"
            tabIndex={isAvailability ? -1 : undefined}
            aria-hidden={isAvailability || undefined}
            onClick={(clickEvent) => {
              // Availability is a visual band; let empty-slot clicks pass through.
              if (isAvailability) return
              clickEvent.stopPropagation()
              onEventClick(event)
            }}
            className={cn(
              "absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 text-left text-[11px] leading-tight",
              eventClassName(event.kind),
              isAvailability && "pointer-events-none"
            )}
            style={{ top: `${top}%`, height: `${height}%` }}
          >
            <span className="font-medium">
              {event.kind === "session"
                ? event.title
                : event.kind === "blocked"
                  ? event.title || "Blocked"
                  : event.scheduleName}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function CoachCalendar({
  view,
  onViewChange,
  anchor,
  onAnchorChange,
  events,
  timeZone,
  onEventClick,
  onSlotClick,
}: {
  view: CalendarView
  onViewChange: (view: CalendarView) => void
  anchor: Date
  onAnchorChange: (date: Date) => void
  events: CalendarEvent[]
  timeZone: string
  onEventClick: (event: CalendarEvent) => void
  onSlotClick?: (slot: CalendarSlotSelection) => void
}) {
  const days = useMemo(() => getDaysForView(anchor, view), [anchor, view])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() =>
              onAnchorChange(
                view === "month"
                  ? new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1)
                  : new Date(
                      anchor.getTime() -
                        (view === "week" ? 7 : 1) * 24 * 60 * 60 * 1000
                    )
              )
            }
            aria-label="Previous"
          >
            <CaretLeftIcon />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAnchorChange(new Date())}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() =>
              onAnchorChange(
                view === "month"
                  ? new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1)
                  : new Date(
                      anchor.getTime() +
                        (view === "week" ? 7 : 1) * 24 * 60 * 60 * 1000
                    )
              )
            }
            aria-label="Next"
          >
            <CaretRightIcon />
          </Button>
          <h2 className="text-lg font-semibold tracking-tight">
            {viewTitle(anchor, view)}
          </h2>
        </div>

        <Select
          value={view}
          onValueChange={(value) => {
            if (value === "day" || value === "week" || value === "month") {
              onViewChange(value)
            }
          }}
        >
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="day">Day</SelectItem>
            <SelectItem value="week">Week</SelectItem>
            <SelectItem value="month">Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {view === "month" ? (
        <div className="overflow-hidden rounded-xl border border-border/60">
          <div className="grid grid-cols-7 border-b border-border/60 bg-muted/30 text-center text-xs font-medium text-muted-foreground">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
              <div key={label} className="px-2 py-2">
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const dayEvents = eventsForDay(events, day).filter(
                (event) => event.kind !== "availability"
              )
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => {
                    onAnchorChange(day)
                    onViewChange("day")
                  }}
                  className={cn(
                    "min-h-28 border-r border-b border-border/50 p-2 text-left align-top",
                    !isSameMonth(day, anchor) && "bg-muted/20 text-muted-foreground",
                    isToday(day) && "bg-primary/5"
                  )}
                >
                  <div className="mb-2 text-xs font-medium">{format(day, "d")}</div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <div
                        key={event.id}
                        className={cn(
                          "truncate rounded px-1 py-0.5 text-[10px]",
                          eventClassName(event.kind)
                        )}
                        onClick={(clickEvent) => {
                          clickEvent.stopPropagation()
                          onEventClick(event)
                        }}
                      >
                        {event.kind === "session"
                          ? event.title
                          : event.title || "Blocked"}
                      </div>
                    ))}
                    {dayEvents.length > 3 ? (
                      <div className="text-[10px] text-muted-foreground">
                        +{dayEvents.length - 3} more
                      </div>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-auto rounded-xl border border-border/60">
          <div
            className="grid min-w-[640px]"
            style={{
              gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="border-b border-border/60 bg-muted/20" />
            {days.map((day) => (
              <div
                key={`head-${day.toISOString()}`}
                className={cn(
                  "border-b border-l border-border/60 px-2 py-2 text-center text-xs font-medium",
                  isToday(day) && "bg-primary/5 text-primary"
                )}
              >
                <div>{format(day, "EEE")}</div>
                <div className="text-sm">{format(day, "MMM d")}</div>
              </div>
            ))}

            <div className="relative min-h-[960px]">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="absolute inset-x-0 flex items-start justify-end pr-2 text-[10px] text-muted-foreground"
                  style={{ top: `${(hour / 24) * 100}%`, height: `${100 / 24}%` }}
                >
                  {formatHourLabel(hour)}
                </div>
              ))}
            </div>

            {days.map((day) => (
              <TimedDayColumn
                key={day.toISOString()}
                day={day}
                events={events}
                timeZone={timeZone}
                onEventClick={onEventClick}
                onSlotClick={onSlotClick}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
