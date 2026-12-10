import type { ProgramFrequency } from "~/lib/program-questionnaire"
import { fullBody2xStrengthTemplate } from "./full-body-2x"
import { fullBody3xStrengthTemplate } from "./full-body-3x"
import { fullBody4xStrengthTemplate } from "./full-body-4x"
import { pushPullLegs3xStrengthTemplate } from "./push-pull-legs-3x"
import { upperLower2xStrengthTemplate } from "./upper-lower-2x"
import { upperLower3xStrengthTemplate } from "./upper-lower-full-3x"
import type {
  StrengthDayTemplate,
  StrengthProgramTemplate,
  StrengthTemplateTheme,
} from "./types"

export type {
  StrengthDayTemplate,
  StrengthGroupSpec,
  StrengthGroupType,
  StrengthProgramTemplate,
  StrengthSlotKind,
  StrengthSlotSpec,
  StrengthSlotTag,
  StrengthTemplateTheme,
} from "./types"

export const STRENGTH_TEMPLATES: StrengthProgramTemplate[] = [
  fullBody2xStrengthTemplate,
  fullBody3xStrengthTemplate,
  fullBody4xStrengthTemplate,
  upperLower2xStrengthTemplate,
  upperLower3xStrengthTemplate,
  pushPullLegs3xStrengthTemplate,
]

/** Map questionnaire splitKey → strength template theme. */
export function strengthThemeForSplitKey(
  splitKey: string
): StrengthTemplateTheme | null {
  if (
    splitKey === "full_full" ||
    splitKey === "full_full_full" ||
    splitKey === "full_full_full_full"
  ) {
    return "full"
  }

  if (
    splitKey === "upper_lower" ||
    splitKey === "upper_lower_full" ||
    splitKey === "push_pull_legs"
  ) {
    return splitKey
  }

  return null
}

export function getStrengthTemplate(
  theme: StrengthTemplateTheme,
  frequency: ProgramFrequency
): StrengthProgramTemplate | null {
  return (
    STRENGTH_TEMPLATES.find(
      (template) =>
        template.theme === theme && template.frequency === frequency
    ) ?? null
  )
}

export function getStrengthTemplateForSplit(
  splitKey: string,
  frequency: ProgramFrequency
): StrengthProgramTemplate | null {
  const theme = strengthThemeForSplitKey(splitKey)
  if (!theme) return null
  return getStrengthTemplate(theme, frequency)
}

export function getStrengthDayForSplit(
  splitKey: string,
  frequency: ProgramFrequency,
  dayIndex: number
): StrengthDayTemplate | null {
  const template = getStrengthTemplateForSplit(splitKey, frequency)
  if (!template?.days.length) return null

  return (
    template.days.find((day) => day.dayIndex === dayIndex) ??
    template.days[dayIndex % template.days.length] ??
    null
  )
}

/** @deprecated Prefer getStrengthTemplateForSplit */
export function getFullBodyStrengthTemplate(
  frequency: ProgramFrequency
): StrengthProgramTemplate | null {
  return getStrengthTemplate("full", frequency)
}

/** @deprecated Prefer getStrengthDayForSplit */
export function getFullBodyStrengthDay(
  frequency: ProgramFrequency,
  dayIndex: number
): StrengthDayTemplate | null {
  return getStrengthDayForSplit(
    frequency === 2
      ? "full_full"
      : frequency === 4
        ? "full_full_full_full"
        : "full_full_full",
    frequency,
    dayIndex
  )
}
