import { and, eq, inArray } from "drizzle-orm"

import db from "../db"
import { MemberTrackLevel } from "../db/schema"

export type MemberTrackLevelSelect = typeof MemberTrackLevel.$inferSelect

export async function listMemberTrackLevels(
  memberId: string
): Promise<MemberTrackLevelSelect[]> {
  return db
    .select()
    .from(MemberTrackLevel)
    .where(eq(MemberTrackLevel.memberId, memberId))
}

export function memberTrackLevelMap(
  rows: MemberTrackLevelSelect[]
): Record<string, number> {
  return Object.fromEntries(rows.map((row) => [row.trackId, row.currentLevel]))
}

/** Upsert chosen rungs for a member. Tracks omitted from `levels` keep their stored value. */
export async function upsertMemberTrackLevels(
  memberId: string,
  levels: Record<string, number>
) {
  const entries = Object.entries(levels)
  if (entries.length === 0) return

  const trackIds = entries.map(([trackId]) => trackId)
  const existing = await db
    .select()
    .from(MemberTrackLevel)
    .where(
      and(
        eq(MemberTrackLevel.memberId, memberId),
        inArray(MemberTrackLevel.trackId, trackIds)
      )
    )

  const existingByTrack = new Map(existing.map((row) => [row.trackId, row]))
  const now = new Date()

  for (const [trackId, currentLevel] of entries) {
    const row = existingByTrack.get(trackId)
    if (row) {
      if (row.currentLevel === currentLevel) continue
      await db
        .update(MemberTrackLevel)
        .set({ currentLevel, updatedAt: now })
        .where(eq(MemberTrackLevel.id, row.id))
    } else {
      await db.insert(MemberTrackLevel).values({
        memberId,
        trackId,
        currentLevel,
        updatedAt: now,
      })
    }
  }
}
