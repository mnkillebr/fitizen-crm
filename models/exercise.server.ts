import { and, asc, count, eq, ilike, or, type SQL } from "drizzle-orm"

import db from "../db"
import {
  Exercise,
  WorkoutLog,
  WorkoutLogEntry,
  type ExerciseEquipmentValue,
  type ExerciseMovementPatternValue,
  type ExerciseMovementRoleValue,
  type ExercisePlaneOfMotionValue,
  type ExerciseSupportValue,
  type ExerciseMuscleGroupValue,
} from "../db/schema"

export type {
  ExerciseEquipmentValue,
  ExerciseMovementPatternValue,
  ExerciseMovementRoleValue,
  ExercisePlaneOfMotionValue,
  ExerciseSupportValue,
  ExerciseMuscleGroupValue,
} from "../db/schema"

export type ExerciseInsert = typeof Exercise.$inferInsert
export type ExerciseSelect = typeof Exercise.$inferSelect

/** Fields collected by the coach exercise create/edit form. */
export type ExerciseFormInput = {
  name: string
  description?: string | null
  videoUrl?: string | null
  muscleGroup: ExerciseMuscleGroupValue
  planeOfMotion: ExercisePlaneOfMotionValue
  support: ExerciseSupportValue
  equipment: ExerciseEquipmentValue
  movementRole: ExerciseMovementRoleValue
  movementPattern: ExerciseMovementPatternValue
  isBaseline: boolean
  tags: string[]
}

export type ExerciseUpdate = Partial<
  Pick<
    ExerciseInsert,
    | "name"
    | "description"
    | "videoUrl"
    | "muscleGroup"
    | "planeOfMotion"
    | "support"
    | "equipment"
    | "movementRole"
    | "movementPattern"
    | "isBaseline"
    | "tags"
    | "isSystem"
    | "createdById"
  >
>

/** Logged performance for an exercise, ordered by session date for volume calculations. */
export type ExerciseLogVolumePoint = {
  exerciseName: string
  completedAt: Date | null
  actualReps: number | null
  actualDistance: number | null
  actualDurationSeconds: number | null
  actualWeight: number | null
  roundNumber: number
  setNumber: number | null
  prescriptionMode: "reps" | "time" | "distance" | null
}

/** System library exercises plus rows owned by this coach. */
function coachCatalogCondition(coachId: string) {
  return or(eq(Exercise.isSystem, true), eq(Exercise.createdById, coachId))
}

export type CoachExerciseFilters = {
  search?: string
  muscleGroup?: ExerciseMuscleGroupValue
  planeOfMotion?: ExercisePlaneOfMotionValue
  support?: ExerciseSupportValue
  equipment?: ExerciseEquipmentValue
  movementRole?: ExerciseMovementRoleValue
  movementPattern?: ExerciseMovementPatternValue
}

export type CoachExerciseListPage = {
  exercises: ExerciseSelect[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

function coachExerciseWhere(coachId: string, filters?: CoachExerciseFilters) {
  const conditions: Array<SQL | undefined> = [coachCatalogCondition(coachId)]

  const search = filters?.search?.trim()
  if (search) {
    conditions.push(ilike(Exercise.name, `%${search}%`))
  }

  if (filters?.muscleGroup) {
    conditions.push(eq(Exercise.muscleGroup, filters.muscleGroup))
  }

  if (filters?.planeOfMotion) {
    conditions.push(eq(Exercise.planeOfMotion, filters.planeOfMotion))
  }

  if (filters?.support) {
    conditions.push(eq(Exercise.support, filters.support))
  }

  if (filters?.equipment) {
    conditions.push(eq(Exercise.equipment, filters.equipment))
  }

  if (filters?.movementRole) {
    conditions.push(eq(Exercise.movementRole, filters.movementRole))
  }

  if (filters?.movementPattern) {
    conditions.push(eq(Exercise.movementPattern, filters.movementPattern))
  }

  return and(...conditions)
}

export function createExercise(input: Omit<ExerciseInsert, "id" | "createdAt" | "updatedAt">) {
  const now = new Date()

  return db
    .insert(Exercise)
    .values({
      ...input,
      updatedAt: now,
    })
    .returning()
}

export function createCoachExercise(coachId: string, input: ExerciseFormInput) {
  return createExercise({
    name: input.name,
    description: input.description ?? null,
    videoUrl: input.videoUrl ?? null,
    muscleGroup: input.muscleGroup,
    planeOfMotion: input.planeOfMotion,
    support: input.support,
    equipment: input.equipment,
    movementRole: input.movementRole,
    movementPattern: input.movementPattern,
    isBaseline: input.isBaseline,
    tags: input.tags,
    isSystem: false,
    createdById: coachId,
  })
}

export function getExerciseById(id: string) {
  return db.select().from(Exercise).where(eq(Exercise.id, id))
}

/** Owned coach exercise only (not system library). Used for edit/delete. */
export function getOwnedCoachExerciseById(coachId: string, exerciseId: string) {
  return db
    .select()
    .from(Exercise)
    .where(
      and(
        eq(Exercise.id, exerciseId),
        eq(Exercise.createdById, coachId),
        eq(Exercise.isSystem, false)
      )
    )
}

/**
 * Exercises a coach may edit.
 * Admins may also edit shared system library rows.
 */
export function getEditableCoachExerciseById(
  coachId: string,
  exerciseId: string,
  options?: { isAdmin?: boolean }
) {
  if (options?.isAdmin) {
    return db
      .select()
      .from(Exercise)
      .where(and(eq(Exercise.id, exerciseId), coachCatalogCondition(coachId)))
  }

  return getOwnedCoachExerciseById(coachId, exerciseId)
}

/** Any exercise in the coach catalog (system library or owned). */
export function getCoachExerciseById(coachId: string, exerciseId: string) {
  return db
    .select()
    .from(Exercise)
    .where(and(eq(Exercise.id, exerciseId), coachCatalogCondition(coachId)))
}

export function getCoachExercises(coachId: string, filters?: CoachExerciseFilters) {
  return db
    .select()
    .from(Exercise)
    .where(coachExerciseWhere(coachId, filters))
    .orderBy(asc(Exercise.name))
}

export async function listCoachExercises(
  coachId: string,
  filters: CoachExerciseFilters | undefined,
  options: { page: number; pageSize: number }
): Promise<CoachExerciseListPage> {
  const where = coachExerciseWhere(coachId, filters)
  const pageSize = Math.max(1, options.pageSize)

  const [countRow] = await db
    .select({ total: count() })
    .from(Exercise)
    .where(where)

  const total = countRow?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(Math.max(1, options.page), totalPages)
  const offset = (page - 1) * pageSize

  const exercises = await db
    .select()
    .from(Exercise)
    .where(where)
    .orderBy(asc(Exercise.name))
    .limit(pageSize)
    .offset(offset)

  return { exercises, total, page, pageSize, totalPages }
}

export function getExercises(filters?: {
  createdById?: string
  search?: string
  isSystem?: boolean
}) {
  const conditions = []

  if (filters?.createdById) {
    conditions.push(eq(Exercise.createdById, filters.createdById))
  }

  if (filters?.isSystem !== undefined) {
    conditions.push(eq(Exercise.isSystem, filters.isSystem))
  }

  if (filters?.search) {
    conditions.push(ilike(Exercise.name, `%${filters.search}%`))
  }

  const query = db.select().from(Exercise).orderBy(asc(Exercise.name))

  if (conditions.length === 1) {
    return query.where(conditions[0])
  }

  if (conditions.length > 1) {
    return query.where(and(...conditions))
  }

  return query
}

export type LoggedExerciseOption = {
  id: string
  name: string
}

/** Distinct exercises the member has logged in completed workouts. */
export function getLoggedExercisesForMember(
  memberId: string
): Promise<LoggedExerciseOption[]> {
  return db
    .selectDistinct({
      id: Exercise.id,
      name: Exercise.name,
    })
    .from(WorkoutLogEntry)
    .innerJoin(WorkoutLog, eq(WorkoutLogEntry.workoutLogId, WorkoutLog.id))
    .innerJoin(Exercise, eq(WorkoutLogEntry.exerciseId, Exercise.id))
    .where(
      and(eq(WorkoutLog.memberId, memberId), eq(WorkoutLog.status, "completed"))
    )
    .orderBy(asc(Exercise.name))
}

/**
 * Workout log entries for an exercise, ordered by session date.
 * Use `actualReps` / `actualWeight` for volume lifted (sets × reps × load)
 * `actualDurationSeconds` / `actualWeight` for volume duration (sets × duration × load)
 * and `actualDistance` / `actualWeight` for work volume (sets x distance x load).
 */
export function getExerciseLogEntries(
  memberId: string,
  exerciseId: string
): Promise<ExerciseLogVolumePoint[]> {
  return db
    .select({
      exerciseName: Exercise.name,
      completedAt: WorkoutLog.completedAt,
      actualReps: WorkoutLogEntry.actualReps,
      actualDistance: WorkoutLogEntry.actualDistance,
      actualDurationSeconds: WorkoutLogEntry.actualDurationSeconds,
      actualWeight: WorkoutLogEntry.actualWeight,
      roundNumber: WorkoutLogEntry.roundNumber,
      setNumber: WorkoutLogEntry.setNumber,
      prescriptionMode: WorkoutLogEntry.prescriptionMode,
    })
    .from(WorkoutLogEntry)
    .innerJoin(WorkoutLog, eq(WorkoutLogEntry.workoutLogId, WorkoutLog.id))
    .innerJoin(Exercise, eq(WorkoutLogEntry.exerciseId, Exercise.id))
    .where(
      and(
        eq(WorkoutLog.memberId, memberId),
        eq(WorkoutLogEntry.exerciseId, exerciseId),
        eq(WorkoutLog.status, "completed")
      )
    )
    .orderBy(asc(WorkoutLog.completedAt), asc(WorkoutLogEntry.roundNumber), asc(WorkoutLogEntry.setNumber))
}

export function updateExercise(id: string, input: ExerciseUpdate) {
  return db
    .update(Exercise)
    .set({
      ...input,
      updatedAt: new Date(),
    })
    .where(eq(Exercise.id, id))
    .returning()
}

export async function updateCoachExercise(
  coachId: string,
  exerciseId: string,
  input: ExerciseFormInput,
  options?: { isAdmin?: boolean }
) {
  const exercises = await getEditableCoachExerciseById(
    coachId,
    exerciseId,
    options
  )

  if (!exercises[0]) {
    return null
  }

  return updateExercise(exerciseId, {
    name: input.name,
    description: input.description ?? null,
    videoUrl: input.videoUrl ?? null,
    muscleGroup: input.muscleGroup,
    planeOfMotion: input.planeOfMotion,
    support: input.support,
    equipment: input.equipment,
    movementRole: input.movementRole,
    movementPattern: input.movementPattern,
    isBaseline: input.isBaseline,
    tags: input.tags,
  })
}

export function deleteExercise(id: string) {
  return db.delete(Exercise).where(eq(Exercise.id, id)).returning()
}

export type DeleteExerciseResult =
  | { ok: true; exercise: ExerciseSelect }
  | { ok: false; reason: "not_found" | "in_use" | "system" }

export async function deleteCoachExercise(
  coachId: string,
  exerciseId: string
): Promise<DeleteExerciseResult> {
  const accessible = await getCoachExerciseById(coachId, exerciseId)
  const exercise = accessible[0]

  if (!exercise) {
    return { ok: false, reason: "not_found" }
  }

  if (exercise.isSystem || exercise.createdById !== coachId) {
    return { ok: false, reason: "system" }
  }

  try {
    const deleted = await deleteExercise(exerciseId)
    return { ok: true, exercise: deleted[0] }
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      return { ok: false, reason: "in_use" }
    }

    throw error
  }
}
