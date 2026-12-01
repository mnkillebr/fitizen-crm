import { and, asc, eq } from "drizzle-orm"

import db from "../db"
import {
  AvailabilityDay,
  AvailabilitySchedule,
  AvailabilitySlot,
} from "../db/schema"
import type { AvailabilityFormValues } from "~/lib/calendar-form"
import { timeLabelToMinuteOfDay } from "~/lib/calendar-time"

export type AvailabilityScheduleRow = typeof AvailabilitySchedule.$inferSelect

export type AvailabilityScheduleDetail = AvailabilityScheduleRow & {
  days: Array<
    typeof AvailabilityDay.$inferSelect & {
      slots: Array<typeof AvailabilitySlot.$inferSelect>
    }
  >
}

export async function listAvailabilitySchedulesForCoach(coachId: string) {
  const schedules = await db
    .select()
    .from(AvailabilitySchedule)
    .where(eq(AvailabilitySchedule.coachId, coachId))
    .orderBy(asc(AvailabilitySchedule.name))

  const details: AvailabilityScheduleDetail[] = []
  for (const schedule of schedules) {
    const detail = await getAvailabilityScheduleDetail(coachId, schedule.id)
    if (detail) details.push(detail)
  }
  return details
}

export async function getAvailabilityScheduleDetail(
  coachId: string,
  scheduleId: string
): Promise<AvailabilityScheduleDetail | null> {
  const [schedule] = await db
    .select()
    .from(AvailabilitySchedule)
    .where(
      and(
        eq(AvailabilitySchedule.id, scheduleId),
        eq(AvailabilitySchedule.coachId, coachId)
      )
    )
    .limit(1)

  if (!schedule) return null

  const days = await db
    .select()
    .from(AvailabilityDay)
    .where(eq(AvailabilityDay.scheduleId, schedule.id))
    .orderBy(asc(AvailabilityDay.dayOfWeek))

  const daysWithSlots = []
  for (const day of days) {
    const slots = await db
      .select()
      .from(AvailabilitySlot)
      .where(eq(AvailabilitySlot.dayId, day.id))
      .orderBy(asc(AvailabilitySlot.startMinute))
    daysWithSlots.push({ ...day, slots })
  }

  return { ...schedule, days: daysWithSlots }
}

async function replaceScheduleDays(
  scheduleId: string,
  days: AvailabilityFormValues["days"]
) {
  const existingDays = await db
    .select({ id: AvailabilityDay.id })
    .from(AvailabilityDay)
    .where(eq(AvailabilityDay.scheduleId, scheduleId))

  for (const day of existingDays) {
    await db.delete(AvailabilitySlot).where(eq(AvailabilitySlot.dayId, day.id))
  }
  await db
    .delete(AvailabilityDay)
    .where(eq(AvailabilityDay.scheduleId, scheduleId))

  for (const day of days) {
    const [dayRow] = await db
      .insert(AvailabilityDay)
      .values({
        scheduleId,
        dayOfWeek: day.dayOfWeek,
        isAvailable: day.isAvailable,
      })
      .returning()

    if (!day.isAvailable || day.slots.length === 0) continue

    await db.insert(AvailabilitySlot).values(
      day.slots.map((slot) => ({
        dayId: dayRow.id,
        startMinute: timeLabelToMinuteOfDay(slot.startTime),
        endMinute: timeLabelToMinuteOfDay(slot.endTime),
      }))
    )
  }
}

export async function createAvailabilitySchedule(
  coachId: string,
  values: AvailabilityFormValues
) {
  const now = new Date()
  const [schedule] = await db
    .insert(AvailabilitySchedule)
    .values({
      coachId,
      name: values.name,
      timeZone: values.timeZone,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  await replaceScheduleDays(schedule.id, values.days)
  return getAvailabilityScheduleDetail(coachId, schedule.id)
}

export async function updateAvailabilitySchedule(
  coachId: string,
  scheduleId: string,
  values: AvailabilityFormValues
) {
  const [schedule] = await db
    .update(AvailabilitySchedule)
    .set({
      name: values.name,
      timeZone: values.timeZone,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(AvailabilitySchedule.id, scheduleId),
        eq(AvailabilitySchedule.coachId, coachId)
      )
    )
    .returning()

  if (!schedule) return null

  await replaceScheduleDays(schedule.id, values.days)
  return getAvailabilityScheduleDetail(coachId, schedule.id)
}

export async function deleteAvailabilitySchedule(
  coachId: string,
  scheduleId: string
) {
  const [row] = await db
    .delete(AvailabilitySchedule)
    .where(
      and(
        eq(AvailabilitySchedule.id, scheduleId),
        eq(AvailabilitySchedule.coachId, coachId)
      )
    )
    .returning()
  return row
}
