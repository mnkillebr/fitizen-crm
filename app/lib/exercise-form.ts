import { z } from "zod"

import {
  ExerciseEquipment,
  ExerciseMovementPattern,
  ExerciseMovementRole,
  ExercisePlaneOfMotion,
  ExerciseSupport,
  ExerciseMuscleGroup,
  type ExerciseEquipmentValue,
  type ExerciseMovementPatternValue,
  type ExerciseMovementRoleValue,
  type ExercisePlaneOfMotionValue,
  type ExerciseMuscleGroupValue,
  type ExerciseSupportValue,
} from "../../db/schema"

export const exerciseMuscleGroupValues =
  ExerciseMuscleGroup.enumValues as readonly ExerciseMuscleGroupValue[]
export const exercisePlaneOfMotionValues =
  ExercisePlaneOfMotion.enumValues as readonly ExercisePlaneOfMotionValue[]

export const exerciseSupportValues =
  ExerciseSupport.enumValues as readonly ExerciseSupportValue[]

export const exerciseEquipmentValues =
  ExerciseEquipment.enumValues as readonly ExerciseEquipmentValue[]

export const exerciseMovementRoleValues =
  ExerciseMovementRole.enumValues as readonly ExerciseMovementRoleValue[]

export const exerciseMovementPatternValues =
  ExerciseMovementPattern.enumValues as readonly ExerciseMovementPatternValue[]

export type ExercisePlaneOfMotion = ExercisePlaneOfMotionValue
export type ExerciseMuscleGroup = ExerciseMuscleGroupValue
export type ExerciseSupport = ExerciseSupportValue
export type ExerciseEquipment = ExerciseEquipmentValue
export type ExerciseMovementRole = ExerciseMovementRoleValue
export type ExerciseMovementPattern = ExerciseMovementPatternValue

export const exercisePlaneOfMotionLabels: Record<ExercisePlaneOfMotion, string> = {
  sagittal: "Sagittal",
  frontal: "Frontal",
  transverse: "Transverse",
}

export const exerciseSupportLabels: Record<ExerciseSupport, string> = {
  unilateral: "Unilateral",
  bilateral: "Bilateral",
  dynamic: "Dynamic",
}

export const exerciseMuscleGroupLabels: Record<ExerciseMuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
  legs: "Legs",
  core: "Core",
}

export const exerciseEquipmentLabels: Record<ExerciseEquipment, string> = {
  machine: "Machine",
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  resistance_band: "Resistance band",
  cable: "Cable",
  bodyweight: "Bodyweight",
  trx: "TRX",
  rings: "Rings",
  foam_roller: "Foam roller",
  stability_ball: "Stability ball",
  medicine_ball: "Medicine ball",
  sandbag: "Sandbag",
  sled: "Sled",
  rower: "Rower",
  ski_erg: "Ski erg",
  parallettes: "Parallettes",
  trap_bar: "Trap bar",
  glider: "Glider",
  plyo_box: "Plyo box",
  landmine: "Landmine",
  dowel: "Dowel",
  plate: "Plate",
}

export const exerciseMovementRoleLabels: Record<ExerciseMovementRole, string> = {
  prep: "Movement prep",
  power: "Power / agility",
  strength: "Resistance",
  cardio: "Cardio",
}

export const exerciseMovementPatternLabels: Record<
  ExerciseMovementPattern,
  string
> = {
  knee_dominant: "Knee dominant",
  hip_dominant: "Hip dominant",
  horizontal_press: "Horizontal press",
  vertical_press: "Vertical press",
  horizontal_pull: "Horizontal pull",
  vertical_pull: "Vertical pull",
  anti_flexion: "Anti-flexion",
  anti_extension: "Anti-extension",
  anti_rotation: "Anti-rotation",
  anti_lateral_flexion: "Anti-lateral flexion",
  carry: "Carry",
  motor_control: "Motor control",
  ladder: "Ladder",
  plyometric: "Plyometric",
  mobility: "Mobility",
  arms: "Arms",
  cardio: "Cardio",
  other: "Other",
}

function parseTagsInput(raw: string | undefined): string[] {
  if (!raw?.trim()) {
    return []
  }

  return [
    ...new Set(
      raw
        .split(/[,]+/)
        .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "_"))
        .filter(Boolean)
    ),
  ]
}

export const exerciseFormSchema = z.object({
  name: z.string().trim().min(1, "Exercise name is required").max(120),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  videoUrl: z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : value))
    .pipe(z.union([z.undefined(), z.url("Enter a valid video URL")])),
  muscleGroup: z.enum(exerciseMuscleGroupValues, {
    error: "Select a muscle group",
  }),
  planeOfMotion: z.enum(exercisePlaneOfMotionValues, {
    error: "Select a plane of motion",
  }),
  support: z.enum(exerciseSupportValues, {
    error: "Select unilateral or bilateral support",
  }),
  equipment: z.enum(exerciseEquipmentValues, {
    error: "Select an equipment type",
  }),
  movementRole: z.enum(exerciseMovementRoleValues, {
    error: "Select a movement role",
  }),
  movementPattern: z.enum(exerciseMovementPatternValues, {
    error: "Select a movement pattern",
  }),
  isBaseline: z.boolean(),
  tags: z.array(z.string().trim().min(1)).max(20),
})

export type ExerciseFormValues = z.infer<typeof exerciseFormSchema>

export type ExerciseFormFieldErrors = Partial<
  Record<keyof ExerciseFormValues, string | undefined>
>

export function parseExerciseFormData(formData: FormData) {
  return exerciseFormSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    videoUrl: formData.get("videoUrl")?.toString() ?? "",
    muscleGroup: formData.get("muscleGroup")?.toString() ?? "",
    planeOfMotion: formData.get("planeOfMotion")?.toString() ?? "",
    support: formData.get("support")?.toString() ?? "",
    equipment: formData.get("equipment")?.toString() ?? "",
    movementRole: formData.get("movementRole")?.toString() ?? "",
    movementPattern: formData.get("movementPattern")?.toString() ?? "",
    isBaseline: formData.get("isBaseline") === "on" || formData.get("isBaseline") === "true",
    tags: parseTagsInput(formData.get("tags")?.toString()),
  })
}

export function getExerciseFormFieldErrors(
  error: z.ZodError<ExerciseFormValues>
): ExerciseFormFieldErrors {
  const fieldErrors = error.flatten().fieldErrors

  return {
    name: fieldErrors.name?.[0],
    description: fieldErrors.description?.[0],
    videoUrl: fieldErrors.videoUrl?.[0],
    muscleGroup: fieldErrors.muscleGroup?.[0],
    planeOfMotion: fieldErrors.planeOfMotion?.[0],
    support: fieldErrors.support?.[0],
    equipment: fieldErrors.equipment?.[0],
    movementRole: fieldErrors.movementRole?.[0],
    movementPattern: fieldErrors.movementPattern?.[0],
    isBaseline: fieldErrors.isBaseline?.[0],
    tags: fieldErrors.tags?.[0],
  }
}
