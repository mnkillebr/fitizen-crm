import { and, asc, eq } from "drizzle-orm"

import db from "../db"
import { SessionType } from "../db/schema"

export type SessionTypeRow = typeof SessionType.$inferSelect
export type SessionTypeInsert = typeof SessionType.$inferInsert

export function listSessionTypesForCoach(coachId: string) {
  return db
    .select()
    .from(SessionType)
    .where(eq(SessionType.coachId, coachId))
    .orderBy(asc(SessionType.name))
}

export function getSessionTypeForCoach(coachId: string, sessionTypeId: string) {
  return db
    .select()
    .from(SessionType)
    .where(
      and(eq(SessionType.id, sessionTypeId), eq(SessionType.coachId, coachId))
    )
    .limit(1)
}

export async function createSessionType(
  input: Omit<SessionTypeInsert, "id" | "createdAt" | "updatedAt">
) {
  const now = new Date()
  const [row] = await db
    .insert(SessionType)
    .values({
      ...input,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
  return row
}

export async function updateSessionType(
  coachId: string,
  sessionTypeId: string,
  input: Partial<
    Omit<SessionTypeInsert, "id" | "coachId" | "createdAt" | "updatedAt">
  >
) {
  const [row] = await db
    .update(SessionType)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(
      and(eq(SessionType.id, sessionTypeId), eq(SessionType.coachId, coachId))
    )
    .returning()
  return row
}

export async function deleteSessionType(coachId: string, sessionTypeId: string) {
  const [row] = await db
    .delete(SessionType)
    .where(
      and(eq(SessionType.id, sessionTypeId), eq(SessionType.coachId, coachId))
    )
    .returning()
  return row
}
