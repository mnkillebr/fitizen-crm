import { z } from "zod"

import {
  addMinutesToDate,
  timeLabelToMinuteOfDay,
  zonedAllDayRangeToUtc,
  zonedDateTimeToUtc,
} from "~/lib/calendar-time"

export const SESSION_DURATIONS = [15, 30, 45, 60, 90, 120] as const
export const SESSION_LOCATIONS = ["in_person", "phone", "video_call"] as const
export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))

const timeZoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required")
  .max(100, "Timezone is too long")

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")

const timeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, "Enter a valid time")

export const sessionFormSchema = z
  .object({
    id: optionalText,
    memberId: z.string().uuid("Select a client"),
    sessionTypeId: optionalText,
    workoutTemplateId: optionalText,
    typeMode: z.enum(["existing", "new_type", "custom"]),
    title: z.string().trim().min(1, "Title is required").max(200),
    description: optionalText,
    durationMinutes: z.coerce
      .number()
      .refine(
        (value): value is (typeof SESSION_DURATIONS)[number] =>
          SESSION_DURATIONS.includes(value as (typeof SESSION_DURATIONS)[number]),
        "Select a valid duration"
      ),
    location: z.enum(SESSION_LOCATIONS),
    address: optionalText,
    meetingUrl: optionalText,
    startDate: dateSchema,
    startTime: timeSchema,
    timeZone: timeZoneSchema,
    newTypeName: optionalText,
  })
  .superRefine((value, ctx) => {
    if (value.typeMode === "existing" && !value.sessionTypeId) {
      ctx.addIssue({
        code: "custom",
        path: ["sessionTypeId"],
        message: "Select a session type",
      })
    }
    if (value.typeMode === "new_type" && !value.newTypeName) {
      ctx.addIssue({
        code: "custom",
        path: ["newTypeName"],
        message: "Enter a name for the new session type",
      })
    }
    if (value.location === "in_person") {
      // address optional
    } else if (value.address) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "Address is only used for in-person sessions",
      })
    }
    if (value.location === "video_call") {
      // meetingUrl optional
    } else if (value.meetingUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["meetingUrl"],
        message: "Meeting link is only used for video calls",
      })
    }
  })

export type SessionFormValues = z.infer<typeof sessionFormSchema>

export function parseSessionFormData(formData: FormData) {
  return sessionFormSchema.safeParse({
    id: formData.get("id")?.toString() ?? "",
    memberId: formData.get("memberId")?.toString() ?? "",
    sessionTypeId: formData.get("sessionTypeId")?.toString() ?? "",
    workoutTemplateId: formData.get("workoutTemplateId")?.toString() ?? "",
    typeMode: formData.get("typeMode")?.toString() ?? "custom",
    title: formData.get("title")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    durationMinutes: formData.get("durationMinutes")?.toString() ?? "",
    location: formData.get("location")?.toString() ?? "",
    address: formData.get("address")?.toString() ?? "",
    meetingUrl: formData.get("meetingUrl")?.toString() ?? "",
    startDate: formData.get("startDate")?.toString() ?? "",
    startTime: formData.get("startTime")?.toString() ?? "",
    timeZone: formData.get("timeZone")?.toString() ?? "",
    newTypeName: formData.get("newTypeName")?.toString() ?? "",
  })
}

export function sessionFormToUtcRange(values: SessionFormValues) {
  const startsAt = zonedDateTimeToUtc(
    values.startDate,
    values.startTime,
    values.timeZone
  )
  return {
    startsAt,
    endsAt: addMinutesToDate(startsAt, values.durationMinutes),
  }
}

const availabilitySlotSchema = z
  .object({
    startTime: timeSchema,
    endTime: timeSchema,
  })
  .superRefine((slot, ctx) => {
    if (timeLabelToMinuteOfDay(slot.startTime) >= timeLabelToMinuteOfDay(slot.endTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time",
      })
    }
  })

const availabilityDaySchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  isAvailable: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
    .optional()
    .transform((value) => value === "on" || value === "true" || value === "1"),
  slots: z.array(availabilitySlotSchema).default([]),
})

export const availabilityFormSchema = z.object({
  id: optionalText,
  name: z.string().trim().min(1, "Schedule name is required").max(120),
  timeZone: timeZoneSchema,
  days: z.array(availabilityDaySchema).length(7),
})

export type AvailabilityFormValues = z.infer<typeof availabilityFormSchema>

export function parseAvailabilityFormData(formData: FormData) {
  const days = WEEKDAY_LABELS.map((_, dayOfWeek) => {
    const slots: Array<{ startTime: string; endTime: string }> = []
    let index = 0
    while (true) {
      const startTime = formData
        .get(`day_${dayOfWeek}_slot_${index}_start`)
        ?.toString()
      const endTime = formData
        .get(`day_${dayOfWeek}_slot_${index}_end`)
        ?.toString()
      if (!startTime && !endTime) break
      slots.push({
        startTime: startTime ?? "",
        endTime: endTime ?? "",
      })
      index += 1
    }

    return {
      dayOfWeek,
      isAvailable: formData.get(`day_${dayOfWeek}_available`)?.toString() ?? "",
      slots,
    }
  })

  return availabilityFormSchema.safeParse({
    id: formData.get("id")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
    timeZone: formData.get("timeZone")?.toString() ?? "",
    days,
  })
}

export const blockedTimeFormSchema = z
  .object({
    id: optionalText,
    title: optionalText,
    allDay: z
      .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("")])
      .optional()
      .transform((value) => value === "on" || value === "true" || value === "1"),
    startDate: dateSchema,
    endDate: optionalText,
    startTime: optionalText,
    endTime: optionalText,
    timeZone: timeZoneSchema,
  })
  .superRefine((value, ctx) => {
    if (value.allDay) {
      if (!value.endDate) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "End date is required for all-day blocks",
        })
      } else if (value.endDate < value.startDate) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "End date must be on or after start date",
        })
      }
    } else {
      if (!value.startTime) {
        ctx.addIssue({
          code: "custom",
          path: ["startTime"],
          message: "Start time is required",
        })
      }
      if (!value.endTime) {
        ctx.addIssue({
          code: "custom",
          path: ["endTime"],
          message: "End time is required",
        })
      }
      if (
        value.startTime &&
        value.endTime &&
        timeLabelToMinuteOfDay(value.startTime) >=
          timeLabelToMinuteOfDay(value.endTime)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["endTime"],
          message: "End time must be after start time",
        })
      }
    }
  })

export type BlockedTimeFormValues = z.infer<typeof blockedTimeFormSchema>

export function parseBlockedTimeFormData(formData: FormData) {
  return blockedTimeFormSchema.safeParse({
    id: formData.get("id")?.toString() ?? "",
    title: formData.get("title")?.toString() ?? "",
    allDay: formData.get("allDay")?.toString() ?? "",
    startDate: formData.get("startDate")?.toString() ?? "",
    endDate: formData.get("endDate")?.toString() ?? "",
    startTime: formData.get("startTime")?.toString() ?? "",
    endTime: formData.get("endTime")?.toString() ?? "",
    timeZone: formData.get("timeZone")?.toString() ?? "",
  })
}

export function blockedTimeFormToUtcRange(values: BlockedTimeFormValues) {
  if (values.allDay) {
    return zonedAllDayRangeToUtc(
      values.startDate,
      values.endDate ?? values.startDate,
      values.timeZone
    )
  }

  return {
    startsAt: zonedDateTimeToUtc(
      values.startDate,
      values.startTime!,
      values.timeZone
    ),
    endsAt: zonedDateTimeToUtc(
      values.startDate,
      values.endTime!,
      values.timeZone
    ),
  }
}

export function flattenFieldErrors<T extends z.ZodType>(
  error: z.ZodError<z.infer<T>>
): Record<string, string | undefined> {
  const flattened = error.flatten().fieldErrors
  const result: Record<string, string | undefined> = {}
  for (const [key, messages] of Object.entries(flattened)) {
    result[key] = Array.isArray(messages) ? messages[0] : undefined
  }
  return result
}
