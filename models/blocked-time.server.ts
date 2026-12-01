import { and, asc, eq, gt, lt } from "drizzle-orm"

import db from "../db"
import { BlockedTime } from "../db/schema"

export type BlockedTimeRow = typeof BlockedTime.$inferSelect
export type BlockedTimeInsert = typeof BlockedTime.$inferInsert

export function listBlockedTimesForCoachInRange(
  coachId: string,
  rangeStart: Date,
  rangeEnd: Date
) {
  return db
    .select()
    .from(BlockedTime)
    .where(
      and(
        eq(BlockedTime.coachId, coachId),
        lt(BlockedTime.startsAt, rangeEnd),
        gt(BlockedTime.endsAt, rangeStart)
      )
    )
    .orderBy(asc(BlockedTime.startsAt))
}

export function getBlockedTimeForCoach(coachId: string, blockedTimeId: string) {
  return db
    .select()
    .from(BlockedTime)
    .where(
      and(
        eq(BlockedTime.id, blockedTimeId),
        eq(BlockedTime.coachId, coachId)
      )
    )
    .limit(1)
}

export async function createBlockedTime(
  input: Omit<BlockedTimeInsert, "id" | "createdAt" | "updatedAt">
) {
  const now = new Date()
  const [row] = await db
    .insert(BlockedTime)
    .values({
      ...input,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
  return row
}

export async function updateBlockedTime(
  coachId: string,
  blockedTimeId: string,
  input: Partial<
    Omit<BlockedTimeInsert, "id" | "coachId" | "createdAt" | "updatedAt">
  >
) {
  const [row] = await db
    .update(BlockedTime)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(
      and(eq(BlockedTime.id, blockedTimeId), eq(BlockedTime.coachId, coachId))
    )
    .returning()
  return row
}

export async function deleteBlockedTime(coachId: string, blockedTimeId: string) {
  const [row] = await db
    .delete(BlockedTime)
    .where(
      and(eq(BlockedTime.id, blockedTimeId), eq(BlockedTime.coachId, coachId))
    )
    .returning()
  return row
}
