import type { ExerciseMovementPatternValue } from "../../../../db/schema"
import type { ProgramFrequency } from "~/lib/program-questionnaire"

/** Work lift vs interstitial stretch inside a pair/tri-set. */
export type StrengthSlotKind = "work" | "stretch"

/**
 * Soft modifiers used for candidate scoring / LLM hints.
 * Not all are queryable columns yet — tags help selection.
 */
export type StrengthSlotTag =
  | "double_leg"
  | "single_leg"
  | "bent_leg"
  | "straight_leg"
  | "single_arm"
  | "single_leg"
  | "supine"
  | "incline"
  | "stretch_lat"
  | "stretch_chest"
  | "stretch_quad"
  | "stretch_hamstrings"
  | "stretch_rotational"
  | "rotary"
  | "rehab"
  | "anti_extension"
  | "anti_flexion"
  | "anti_lateral_flexion"
  | "anti_rotation"
  | "arms"
  | "triceps"
  | "biceps"

export type StrengthGroupType = "pair" | "tri_set"

export type StrengthSlotSpec = {
  kind: StrengthSlotKind
  /** Human-readable cue from the programming template. */
  label: string
  patterns: ExerciseMovementPatternValue[]
  tags?: StrengthSlotTag[]
}

export type StrengthGroupSpec = {
  type: StrengthGroupType
  label: string
  slots: StrengthSlotSpec[]
}

export type StrengthDayTemplate = {
  dayIndex: number
  groups: StrengthGroupSpec[]
}

/**
 * Strength template themes — usually match questionnaire `splitKey`.
 * Full-body splits (`full_full`, `full_full_full`, …) resolve to `full`.
 */
export type StrengthTemplateTheme =
  | "full"
  | "upper_lower"
  | "upper_lower_full"
  | "push_pull_legs"

export type StrengthProgramTemplate = {
  id: string
  frequency: ProgramFrequency
  theme: StrengthTemplateTheme
  label: string
  days: StrengthDayTemplate[]
}
