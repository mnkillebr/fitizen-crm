import { Form, useNavigation } from "react-router"
import { useEffect, useState } from "react"

import { ResponsiveFormShell } from "~/components/calendar/responsive-form-shell"
import type {
  CalendarClientOption,
  CalendarSessionEvent,
  CalendarSessionTypeOption,
  CalendarWorkoutTemplateOption,
} from "~/components/calendar/calendar-types"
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
import { Textarea } from "~/components/ui/textarea"
import {
  SESSION_DURATIONS,
  SESSION_LOCATIONS,
} from "~/lib/calendar-form"
import {
  formatDateInputInTimeZone,
  formatTimeInputInTimeZone,
} from "~/lib/calendar-time"

const locationLabels = {
  in_person: "In-person",
  phone: "Phone",
  video_call: "Video call",
} as const

type SessionFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  timeZone: string
  clients: CalendarClientOption[]
  sessionTypes: CalendarSessionTypeOption[]
  workoutTemplates: CalendarWorkoutTemplateOption[]
  editing?: CalendarSessionEvent | null
  defaultStartDate?: string | null
  defaultStartTime?: string | null
  fieldErrors?: Record<string, string | undefined>
  formError?: string
}

export function SessionForm({
  open,
  onOpenChange,
  timeZone,
  clients,
  sessionTypes,
  workoutTemplates,
  editing,
  defaultStartDate,
  defaultStartTime,
  fieldErrors,
  formError,
}: SessionFormProps) {
  const navigation = useNavigation()
  const busy = navigation.state !== "idle"
  const [typeMode, setTypeMode] = useState<"existing" | "new_type" | "custom">(
    "custom"
  )
  const [memberId, setMemberId] = useState("")
  const [sessionTypeId, setSessionTypeId] = useState("")
  const [title, setTitle] = useState("")
  const [durationMinutes, setDurationMinutes] = useState("60")
  const [location, setLocation] =
    useState<(typeof SESSION_LOCATIONS)[number]>("in_person")
  const [address, setAddress] = useState("")
  const [meetingUrl, setMeetingUrl] = useState("")
  const [description, setDescription] = useState("")
  const [startDate, setStartDate] = useState("")
  const [startTime, setStartTime] = useState("09:00")
  const [workoutTemplateId, setWorkoutTemplateId] = useState("")
  const [newTypeName, setNewTypeName] = useState("")

  useEffect(() => {
    if (!open) return
    if (editing) {
      setTypeMode(editing.sessionTypeId ? "existing" : "custom")
      setMemberId(editing.memberId)
      setSessionTypeId(editing.sessionTypeId ?? "")
      setTitle(editing.title)
      setDurationMinutes(String(editing.durationMinutes))
      setLocation(editing.location)
      setAddress(editing.address ?? "")
      setMeetingUrl(editing.meetingUrl ?? "")
      setDescription(editing.description ?? "")
      setStartDate(
        formatDateInputInTimeZone(new Date(editing.startsAt), timeZone)
      )
      setStartTime(
        formatTimeInputInTimeZone(new Date(editing.startsAt), timeZone)
      )
      setWorkoutTemplateId("")
      setNewTypeName("")
      return
    }

    const now = new Date()
    setTypeMode(sessionTypes.length > 0 ? "existing" : "custom")
    setMemberId(clients[0]?.id ?? "")
    setSessionTypeId(sessionTypes[0]?.id ?? "")
    setTitle(sessionTypes[0]?.name ?? "")
    setDurationMinutes(String(sessionTypes[0]?.durationMinutes ?? 60))
    setLocation(sessionTypes[0]?.location ?? "in_person")
    setAddress(sessionTypes[0]?.address ?? "")
    setMeetingUrl(sessionTypes[0]?.meetingUrl ?? "")
    setDescription(sessionTypes[0]?.description ?? "")
    setStartDate(
      defaultStartDate || formatDateInputInTimeZone(now, timeZone)
    )
    setStartTime(defaultStartTime || "09:00")
    setWorkoutTemplateId("")
    setNewTypeName("")
  }, [
    open,
    editing,
    clients,
    sessionTypes,
    timeZone,
    defaultStartDate,
    defaultStartTime,
  ])

  useEffect(() => {
    if (typeMode !== "existing" || !sessionTypeId) return
    const selected = sessionTypes.find((item) => item.id === sessionTypeId)
    if (!selected) return
    setTitle(selected.name)
    setDurationMinutes(String(selected.durationMinutes))
    setLocation(selected.location)
    setAddress(selected.address ?? "")
    setMeetingUrl(selected.meetingUrl ?? "")
    setDescription(selected.description ?? "")
  }, [typeMode, sessionTypeId, sessionTypes])

  return (
    <ResponsiveFormShell
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit session" : "Add session"}
      description="Schedule a client session on your calendar."
    >
      <Form method="post" className="space-y-4">
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
        <input type="hidden" name="timeZone" value={timeZone} />
        <input type="hidden" name="typeMode" value={typeMode} />

        <div className="space-y-2">
          <Label htmlFor="memberId">Client</Label>
          <Select
            value={memberId}
            onValueChange={(value) => {
              if (value) setMemberId(value)
            }}
          >
            <SelectTrigger id="memberId" className="w-full">
              <SelectValue placeholder="Select a client" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="hidden" name="memberId" value={memberId} />
          {fieldErrors?.memberId ? (
            <p className="text-xs text-destructive">{fieldErrors.memberId}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Session type</Label>
          <Select
            value={typeMode}
            onValueChange={(value) => {
              if (
                value === "existing" ||
                value === "new_type" ||
                value === "custom"
              ) {
                setTypeMode(value)
              }
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="existing">Use existing type</SelectItem>
              <SelectItem value="new_type">Create reusable type</SelectItem>
              <SelectItem value="custom">Custom one-off</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {typeMode === "existing" ? (
          <div className="space-y-2">
            <Label>Existing type</Label>
            <Select
              value={sessionTypeId}
              onValueChange={(value) => {
                if (value) setSessionTypeId(value)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a type" />
              </SelectTrigger>
              <SelectContent>
                {sessionTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input type="hidden" name="sessionTypeId" value={sessionTypeId} />
            {fieldErrors?.sessionTypeId ? (
              <p className="text-xs text-destructive">
                {fieldErrors.sessionTypeId}
              </p>
            ) : null}
          </div>
        ) : null}

        {typeMode === "new_type" ? (
          <div className="space-y-2">
            <Label htmlFor="newTypeName">New type name</Label>
            <Input
              id="newTypeName"
              name="newTypeName"
              value={newTypeName}
              onChange={(event) => setNewTypeName(event.target.value)}
            />
            {fieldErrors?.newTypeName ? (
              <p className="text-xs text-destructive">
                {fieldErrors.newTypeName}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          {fieldErrors?.title ? (
            <p className="text-xs text-destructive">{fieldErrors.title}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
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
            <input type="hidden" name="durationMinutes" value={durationMinutes} />
          </div>

          <div className="space-y-2">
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
        </div>

        {location === "in_person" ? (
          <div className="space-y-2">
            <Label htmlFor="address">Address (optional)</Label>
            <Input
              id="address"
              name="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </div>
        ) : null}

        {location === "video_call" ? (
          <div className="space-y-2">
            <Label htmlFor="meetingUrl">
              Meeting link (Google Meet, Zoom, Teams)
            </Label>
            <Input
              id="meetingUrl"
              name="meetingUrl"
              value={meetingUrl}
              onChange={(event) => setMeetingUrl(event.target.value)}
              placeholder="https://"
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="description">Description (optional)</Label>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="startDate">Start date</Label>
            <Input
              id="startDate"
              name="startDate"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="startTime">Start time</Label>
            <Input
              id="startTime"
              name="startTime"
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Assign workout template (optional)</Label>
          <Select
            value={workoutTemplateId || "__none__"}
            onValueChange={(value) =>
              setWorkoutTemplateId(!value || value === "__none__" ? "" : value)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="No workout assigned" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No workout assigned</SelectItem>
              {workoutTemplates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="hidden" name="workoutTemplateId" value={workoutTemplateId} />
          <p className="text-xs text-muted-foreground">
            Selecting a template assigns that workout to the client for this
            session&apos;s date and time.
          </p>
          {editing?.workoutId ? (
            <p className="text-xs text-muted-foreground">
              This session already has a linked workout. Choosing a template
              will assign a new one.
            </p>
          ) : null}
        </div>

        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            name="intent"
            value={editing ? "update-session" : "create-session"}
            disabled={busy}
          >
            {editing ? "Save session" : "Create session"}
          </Button>
          {editing ? (
            <>
              <Button
                type="submit"
                name="intent"
                value="cancel-session"
                variant="outline"
                disabled={busy}
                onClick={(event) => {
                  if (
                    !window.confirm(
                      editing.workoutId
                        ? "Cancel this session? The linked workout will stay assigned so the client can still review or log it."
                        : "Cancel this session?"
                    )
                  ) {
                    event.preventDefault()
                  }
                }}
              >
                Cancel session
              </Button>
              <Button
                type="submit"
                name="intent"
                value="delete-session"
                variant="destructive"
                disabled={busy}
                onClick={(event) => {
                  if (
                    !window.confirm(
                      editing.workoutId
                        ? "Delete this session and its unfinished linked workout?"
                        : "Delete this session?"
                    )
                  ) {
                    event.preventDefault()
                  }
                }}
              >
                {editing.workoutId ? "Delete session and workout" : "Delete"}
              </Button>
            </>
          ) : null}
        </div>
      </Form>
    </ResponsiveFormShell>
  )
}
