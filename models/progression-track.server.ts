import { randomBytes } from "node:crypto"

import { and, asc, eq, inArray, or } from "drizzle-orm"

import db from "../db"
import {
  Exercise,
  ProgressionTrack,
  ProgressionTrackExercise,
  type ExerciseMovementPatternValue,
  type TrainingExperienceBandValue,
} from "../db/schema"

export type ProgressionTrackSelect = typeof ProgressionTrack.$inferSelect

export type ProgressionTrackEntryDetail = {
  id: string
  exerciseId: string
  exerciseName: string
  exerciseMovementPattern: ExerciseMovementPatternValue
  level: number
}

export type ProgressionTrackWithEntries = ProgressionTrackSelect & {
  entries: ProgressionTrackEntryDetail[]
}

export type CatalogExerciseOption = {
  id: string
  name: string
  movementPattern: ExerciseMovementPatternValue
  isSystem: boolean
}

export type ProgressionTrackWriteInput = {
  name: string
  movementPattern: ExerciseMovementPatternValue
  minExperienceBand: TrainingExperienceBandValue
  description?: string | null
  entries: Array<{ exerciseId: string; level: number }>
}

function makeCoachTrackSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  const suffix = randomBytes(4).toString("hex")
  return `coach-${base || "track"}-${suffix}`
}

async function attachEntries(
  tracks: ProgressionTrackSelect[]
): Promise<ProgressionTrackWithEntries[]> {
  if (tracks.length === 0) {
    return []
  }

  const trackIds = tracks.map((t) => t.id)
  const rows = await db
    .select({
      id: ProgressionTrackExercise.id,
      trackId: ProgressionTrackExercise.trackId,
      exerciseId: ProgressionTrackExercise.exerciseId,
      level: ProgressionTrackExercise.level,
      exerciseName: Exercise.name,
      exerciseMovementPattern: Exercise.movementPattern,
    })
    .from(ProgressionTrackExercise)
    .innerJoin(Exercise, eq(ProgressionTrackExercise.exerciseId, Exercise.id))
    .where(inArray(ProgressionTrackExercise.trackId, trackIds))
    .orderBy(asc(ProgressionTrackExercise.level))

  const byTrackId = new Map<string, ProgressionTrackEntryDetail[]>()
  for (const row of rows) {
    const list = byTrackId.get(row.trackId) ?? []
    list.push({
      id: row.id,
      exerciseId: row.exerciseId,
      exerciseName: row.exerciseName,
      exerciseMovementPattern: row.exerciseMovementPattern,
      level: row.level,
    })
    byTrackId.set(row.trackId, list)
  }

  return tracks.map((track) => ({
    ...track,
    entries: byTrackId.get(track.id) ?? [],
  }))
}

/** Lists system tracks plus tracks owned by the coach, with ordered exercise ladders. */
export async function listCoachProgressionTracks(
  coachId: string,
  filters?: { movementPattern?: ExerciseMovementPatternValue }
): Promise<ProgressionTrackWithEntries[]> {
  const conditions = [
    or(
      eq(ProgressionTrack.isSystem, true),
      eq(ProgressionTrack.createdById, coachId)
    ),
  ]

  if (filters?.movementPattern) {
    conditions.push(
      eq(ProgressionTrack.movementPattern, filters.movementPattern)
    )
  }

  const tracks = await db
    .select()
    .from(ProgressionTrack)
    .where(and(...conditions))
    .orderBy(
      asc(ProgressionTrack.isSystem),
      asc(ProgressionTrack.movementPattern),
      asc(ProgressionTrack.name)
    )

  return attachEntries(tracks)
}

/** Returns a coach-owned track (non-system) with its ordered entries, or null. */
export async function getOwnedCoachProgressionTrackById(
  coachId: string,
  trackId: string
): Promise<ProgressionTrackWithEntries | null> {
  const [track] = await db
    .select()
    .from(ProgressionTrack)
    .where(
      and(
        eq(ProgressionTrack.id, trackId),
        eq(ProgressionTrack.createdById, coachId),
        eq(ProgressionTrack.isSystem, false)
      )
    )
    .limit(1)

  if (!track) {
    return null
  }

  const [withEntries] = await attachEntries([track])
  return withEntries ?? null
}

/** All exercises visible to the coach (system + coach-owned) for building ladders. */
export async function listCoachCatalogExercisesForTracks(
  coachId: string
): Promise<CatalogExerciseOption[]> {
  return db
    .select({
      id: Exercise.id,
      name: Exercise.name,
      movementPattern: Exercise.movementPattern,
      isSystem: Exercise.isSystem,
    })
    .from(Exercise)
    .where(or(eq(Exercise.isSystem, true), eq(Exercise.createdById, coachId)))
    .orderBy(asc(Exercise.name))
}

async function assertExercisesAccessibleToCoach(
  coachId: string,
  exerciseIds: string[]
): Promise<boolean> {
  if (exerciseIds.length === 0) return false
  const uniqueIds = [...new Set(exerciseIds)]
  const rows = await db
    .select({ id: Exercise.id })
    .from(Exercise)
    .where(
      and(
        inArray(Exercise.id, uniqueIds),
        or(eq(Exercise.isSystem, true), eq(Exercise.createdById, coachId))
      )
    )
  return rows.length === uniqueIds.length
}

export async function createCoachProgressionTrack(
  coachId: string,
  input: ProgressionTrackWriteInput
): Promise<
  | { ok: true; track: ProgressionTrackSelect }
  | { ok: false; reason: "invalid_exercises" }
> {
  const accessible = await assertExercisesAccessibleToCoach(
    coachId,
    input.entries.map((e) => e.exerciseId)
  )
  if (!accessible) {
    return { ok: false, reason: "invalid_exercises" }
  }

  const track = await db.transaction(async (tx) => {
    const now = new Date()
    const [created] = await tx
      .insert(ProgressionTrack)
      .values({
        slug: makeCoachTrackSlug(input.name),
        name: input.name,
        movementPattern: input.movementPattern,
        minExperienceBand: input.minExperienceBand,
        description: input.description ?? null,
        isSystem: false,
        createdById: coachId,
        updatedAt: now,
      })
      .returning()

    await tx.insert(ProgressionTrackExercise).values(
      input.entries.map((entry) => ({
        trackId: created.id,
        exerciseId: entry.exerciseId,
        level: entry.level,
      }))
    )

    return created
  })

  return { ok: true, track }
}

export async function updateCoachProgressionTrack(
  coachId: string,
  trackId: string,
  input: ProgressionTrackWriteInput
): Promise<
  | { ok: true; track: ProgressionTrackSelect }
  | { ok: false; reason: "not_found" | "invalid_exercises" }
> {
  const [existing] = await db
    .select()
    .from(ProgressionTrack)
    .where(
      and(
        eq(ProgressionTrack.id, trackId),
        eq(ProgressionTrack.createdById, coachId),
        eq(ProgressionTrack.isSystem, false)
      )
    )
    .limit(1)

  if (!existing) {
    return { ok: false, reason: "not_found" }
  }

  const accessible = await assertExercisesAccessibleToCoach(
    coachId,
    input.entries.map((e) => e.exerciseId)
  )
  if (!accessible) {
    return { ok: false, reason: "invalid_exercises" }
  }

  const updated = await db.transaction(async (tx) => {
    const now = new Date()
    const [row] = await tx
      .update(ProgressionTrack)
      .set({
        name: input.name,
        movementPattern: input.movementPattern,
        minExperienceBand: input.minExperienceBand,
        description: input.description ?? null,
        updatedAt: now,
      })
      .where(eq(ProgressionTrack.id, trackId))
      .returning()

    await tx
      .delete(ProgressionTrackExercise)
      .where(eq(ProgressionTrackExercise.trackId, trackId))

    await tx.insert(ProgressionTrackExercise).values(
      input.entries.map((entry) => ({
        trackId,
        exerciseId: entry.exerciseId,
        level: entry.level,
      }))
    )

    return row
  })

  return { ok: true, track: updated }
}

export async function deleteCoachProgressionTrack(
  coachId: string,
  trackId: string
): Promise<
  | { ok: true; track: ProgressionTrackSelect }
  | { ok: false; reason: "not_found" | "system" }
> {
  const [existing] = await db
    .select()
    .from(ProgressionTrack)
    .where(eq(ProgressionTrack.id, trackId))
    .limit(1)

  if (!existing) {
    return { ok: false, reason: "not_found" }
  }

  if (existing.isSystem) {
    return { ok: false, reason: "system" }
  }

  if (existing.createdById !== coachId) {
    return { ok: false, reason: "not_found" }
  }

  await db.delete(ProgressionTrack).where(eq(ProgressionTrack.id, trackId))
  return { ok: true, track: existing }
}
