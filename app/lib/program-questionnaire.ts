import { z } from "zod"

import {
  ProgramRecurrenceCadence,
  TrainingExperienceBand,
  TrainingProgramGenerationMode,
  type ProgramRecurrenceCadenceValue,
  type TrainingExperienceBandValue,
  type TrainingProgramGenerationModeValue,
} from "../../db/schema"
import type { ExerciseMovementPatternValue } from "../../db/schema"

export const programRecurrenceCadenceValues =
  ProgramRecurrenceCadence.enumValues as readonly ProgramRecurrenceCadenceValue[]

export const recurrenceCadenceLabels: Record<
  ProgramRecurrenceCadenceValue,
  string
> = {
  weekly: "Weekly (same exercises every week)",
  biweekly: "Biweekly (A/B weeks — W1=W3, W2=W4)",
}

export type { ProgramRecurrenceCadenceValue }

export const programFrequencyValues = [2, 3, 4] as const
export type ProgramFrequency = (typeof programFrequencyValues)[number]

export const programSessionMinutesValues = [30, 45, 60, 90] as const
export type ProgramSessionMinutes = (typeof programSessionMinutesValues)[number]

export const programSportValues = [
  "none",
  "golf",
  "tennis",
  "basketball",
  "soccer",
  "running",
  "baseball",
  "softball",
  "volleyball",
  "hockey",
  "swimming",
  "other",
] as const
export type ProgramSport = (typeof programSportValues)[number]

export type DayTheme =
  | "push"
  | "pull"
  | "legs"
  | "upper"
  | "lower"
  | "full"

export type SplitDefinition = {
  key: string
  label: string
  frequency: ProgramFrequency
  dayThemes: DayTheme[]
}

export const SPLIT_CATALOG: SplitDefinition[] = [
  {
    key: "upper_lower",
    label: "Upper / Lower",
    frequency: 2,
    dayThemes: ["upper", "lower"],
  },
  {
    key: "full_full",
    label: "Full body ×2",
    frequency: 2,
    dayThemes: ["full", "full"],
  },
  {
    key: "push_pull_legs",
    label: "Push / Pull / Legs",
    frequency: 3,
    dayThemes: ["push", "pull", "legs"],
  },
  {
    key: "upper_lower_full",
    label: "Upper / Lower / Full",
    frequency: 3,
    dayThemes: ["upper", "lower", "full"],
  },
  {
    key: "full_full_full",
    label: "Full body ×3",
    frequency: 3,
    dayThemes: ["full", "full", "full"],
  },
  {
    key: "upper_lower_upper_lower",
    label: "Upper / Lower",
    frequency: 4,
    dayThemes: ["upper", "lower", "upper", "lower"],
  },
  {
    key: "full_full_full_full",
    label: "Full body ×4",
    frequency: 4,
    dayThemes: ["full", "full", "full", "full"],
  },
]

export const experienceBandValues =
  TrainingExperienceBand.enumValues as readonly TrainingExperienceBandValue[]

export const experienceBandLabels: Record<TrainingExperienceBandValue, string> =
  {
    beginner: "Beginner",
    returning: "Returning / rebuilding",
    intermediate: "Intermediate",
    advanced: "Advanced",
  }

export const sportLabels: Record<ProgramSport, string> = {
  none: "No sport",
  golf: "Golf",
  tennis: "Tennis",
  basketball: "Basketball",
  soccer: "Soccer",
  running: "Running",
  baseball: "Baseball",
  softball: "Softball",
  volleyball: "Volleyball",
  hockey: "Hockey",
  swimming: "Swimming",
  other: "Other",
}

/** Patterns emphasized by day theme for candidate pool hints. */
export const DAY_THEME_PATTERNS: Record<
  DayTheme,
  ExerciseMovementPatternValue[]
> = {
  push: ["horizontal_press", "vertical_press", "anti_extension"],
  pull: ["horizontal_pull", "vertical_pull", "anti_rotation"],
  legs: ["knee_dominant", "hip_dominant", "anti_lateral_flexion"],
  upper: [
    "horizontal_press",
    "vertical_press",
    "horizontal_pull",
    "vertical_pull",
  ],
  lower: ["knee_dominant", "hip_dominant", "carry"],
  full: [
    "knee_dominant",
    "hip_dominant",
    "horizontal_press",
    "horizontal_pull",
    "vertical_pull",
    "vertical_press",
  ],
}

/** Soft tag hints per sport for candidate scoring. */
export const SPORT_TAG_HINTS: Record<ProgramSport, string[]> = {
  none: [],
  golf: ["golf", "rotational", "hip_mobility", "shoulder_mobility"],
  tennis: ["rotational", "shoulder_mobility", "hip_mobility"],
  basketball: ["plyometric", "hip_mobility"],
  soccer: ["hip_mobility", "plyometric"],
  running: ["hip_mobility", "motor_control"],
  baseball: ["rotational", "shoulder_mobility", "golf"],
  softball: ["rotational", "shoulder_mobility"],
  volleyball: ["shoulder_mobility", "plyometric"],
  hockey: ["rotational", "hip_mobility"],
  swimming: ["shoulder_mobility", "core_emphasis"],
  other: [],
}

export const programQuestionnaireSchema = z.object({
  frequency: z.coerce
    .number()
    .refine((v): v is ProgramFrequency =>
      (programFrequencyValues as readonly number[]).includes(v)
    ),
  sessionMinutes: z.coerce
    .number()
    .refine((v): v is ProgramSessionMinutes =>
      (programSessionMinutesValues as readonly number[]).includes(v)
    ),
  splitKey: z.string().min(1),
  sport: z.enum(programSportValues),
  recurrenceCadence: z.enum(
    ProgramRecurrenceCadence.enumValues as [
      ProgramRecurrenceCadenceValue,
      ...ProgramRecurrenceCadenceValue[],
    ]
  ),
  weeklyCardioMinutes: z.coerce.number().int().min(0).max(300).default(60),
  experienceBand: z.enum(
    TrainingExperienceBand.enumValues as [
      TrainingExperienceBandValue,
      ...TrainingExperienceBandValue[],
    ]
  ),
  generationMode: z.enum(
    TrainingProgramGenerationMode.enumValues as [
      TrainingProgramGenerationModeValue,
      ...TrainingProgramGenerationModeValue[],
    ]
  ),
  preferredWeekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  priorProgramId: z.string().uuid().optional().nullable(),
  preferredTrackIds: z.array(z.string().uuid()).optional(),
  trackLevels: z.record(z.string().uuid(), z.coerce.number().int()).optional(),
  progressTrackIds: z.array(z.string().uuid()).optional(),
})

export type ProgramQuestionnaire = z.infer<typeof programQuestionnaireSchema>

export function splitsForFrequency(frequency: ProgramFrequency) {
  return SPLIT_CATALOG.filter((split) => split.frequency === frequency)
}

export function getSplitByKey(splitKey: string) {
  return SPLIT_CATALOG.find((split) => split.key === splitKey) ?? null
}

export function defaultSplitKeyForFrequency(frequency: ProgramFrequency) {
  return splitsForFrequency(frequency)[0]?.key ?? "push_pull_legs"
}

/** Starting RPE for week 1 of a fresh block by experience band. */
export function startingRpeForBand(
  band: TrainingExperienceBandValue
): number {
  switch (band) {
    case "beginner":
      return 5
    case "returning":
      return 6
    case "advanced":
      return 7
    case "intermediate":
    default:
      return 6
  }
}

export function parseProgramQuestionnaire(formData: FormData) {
  const weekdaysRaw = formData.getAll("preferredWeekdays").map(String)
  const preferredTrackIdsRaw = formData
    .getAll("preferredTrackIds")
    .map((v) => v.toString().trim())
    .filter(Boolean)
  const progressTrackIdsRaw = formData
    .getAll("progressTrackIds")
    .map((v) => v.toString().trim())
    .filter(Boolean)
  const trackLevels: Record<string, number> = {}
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("trackLevel:")) continue
    const trackId = key.slice("trackLevel:".length)
    const level = Number(value.toString())
    if (trackId && Number.isFinite(level)) {
      trackLevels[trackId] = level
    }
  }
  const priorProgramId = formData.get("priorProgramId")?.toString()

  return programQuestionnaireSchema.safeParse({
    frequency: formData.get("frequency")?.toString() ?? "",
    sessionMinutes: formData.get("sessionMinutes")?.toString() ?? "",
    splitKey: formData.get("splitKey")?.toString() ?? "",
    sport: formData.get("sport")?.toString() ?? "none",
    recurrenceCadence:
      formData.get("recurrenceCadence")?.toString() ?? "biweekly",
    weeklyCardioMinutes:
      formData.get("weeklyCardioMinutes")?.toString() ?? "60",
    experienceBand: formData.get("experienceBand")?.toString() ?? "intermediate",
    generationMode: formData.get("generationMode")?.toString() ?? "fresh",
    preferredWeekdays: weekdaysRaw.length
      ? weekdaysRaw
      : defaultWeekdaysForFrequency(
          Number(formData.get("frequency")?.toString() ?? "3")
        ),
    startDate: formData.get("startDate")?.toString() ?? "",
    priorProgramId: priorProgramId || null,
    preferredTrackIds: [...new Set(preferredTrackIdsRaw)],
    progressTrackIds: [...new Set(progressTrackIdsRaw)],
    trackLevels:
      Object.keys(trackLevels).length > 0 ? trackLevels : undefined,
  })
}

export function defaultWeekdaysForFrequency(frequency: number): number[] {
  // Mon=1, Wed=3, Fri=5, Sat=6
  if (frequency <= 2) return [1, 4]
  if (frequency === 3) return [1, 3, 5]
  return [1, 2, 4, 5]
}

export const weekdayLabels: Record<number, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
}
