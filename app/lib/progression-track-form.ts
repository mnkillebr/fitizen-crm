import { z } from "zod"

import {
  exerciseMovementPatternValues,
  type ExerciseMovementPattern,
} from "~/lib/exercise-form"
import { experienceBandValues } from "~/lib/program-questionnaire"
import type { TrainingExperienceBandValue } from "../../db/schema"

export const PROGRESSION_LEVEL_STEP = 10

export const progressionTrackFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Track name is required.")
      .max(120, "Track name must be 120 characters or fewer."),
    movementPattern: z.enum(
      exerciseMovementPatternValues as [
        ExerciseMovementPattern,
        ...ExerciseMovementPattern[],
      ],
      {
        error: "Select a movement pattern.",
      }
    ),
    minExperienceBand: z.enum(
      experienceBandValues as [
        TrainingExperienceBandValue,
        ...TrainingExperienceBandValue[],
      ],
      {
        error: "Select a minimum experience band.",
      }
    ),
    description: z
      .string()
      .trim()
      .max(500, "Description must be 500 characters or fewer.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    exerciseIds: z
      .array(z.string().uuid("Invalid exercise selection."))
      .min(1, "Add at least one exercise to the progression track."),
    baselineExerciseId: z
      .string()
      .uuid("Select a baseline exercise."),
  })
  .superRefine((data, ctx) => {
    if (new Set(data.exerciseIds).size !== data.exerciseIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["exerciseIds"],
        message: "Each exercise can only appear once on a track.",
      })
    }

    if (!data.exerciseIds.includes(data.baselineExerciseId)) {
      ctx.addIssue({
        code: "custom",
        path: ["baselineExerciseId"],
        message: "Baseline exercise must be included in the track.",
      })
    }
  })

export type ProgressionTrackFormFieldErrors = {
  name?: string
  movementPattern?: string
  minExperienceBand?: string
  description?: string
  exerciseIds?: string
  baselineExerciseId?: string
}

export function parseProgressionTrackFormData(formData: FormData) {
  const exerciseIds = formData
    .getAll("exerciseId")
    .map((v) => v.toString().trim())
    .filter(Boolean)

  return progressionTrackFormSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    movementPattern: formData.get("movementPattern")?.toString() ?? "",
    minExperienceBand:
      formData.get("minExperienceBand")?.toString() ?? "beginner",
    description: formData.get("description")?.toString() ?? "",
    exerciseIds,
    baselineExerciseId: formData.get("baselineExerciseId")?.toString() ?? "",
  })
}

export function getProgressionTrackFormFieldErrors(
  error: z.ZodError<z.infer<typeof progressionTrackFormSchema>>
): ProgressionTrackFormFieldErrors {
  const fieldErrors = error.flatten().fieldErrors
  return {
    name: fieldErrors.name?.[0],
    movementPattern: fieldErrors.movementPattern?.[0],
    minExperienceBand: fieldErrors.minExperienceBand?.[0],
    description: fieldErrors.description?.[0],
    exerciseIds: fieldErrors.exerciseIds?.[0],
    baselineExerciseId: fieldErrors.baselineExerciseId?.[0],
  }
}

export function computeTrackLevels(
  exerciseIds: string[],
  baselineExerciseId: string
): Array<{ exerciseId: string; level: number }> {
  const baselineIndex = Math.max(0, exerciseIds.indexOf(baselineExerciseId))
  return exerciseIds.map((exerciseId, index) => ({
    exerciseId,
    level: (index - baselineIndex) * PROGRESSION_LEVEL_STEP,
  }))
}

export function formatProgressionLevel(level: number): string {
  if (level === 0) return "0"
  return level > 0 ? `+${level}` : `${level}`
}
