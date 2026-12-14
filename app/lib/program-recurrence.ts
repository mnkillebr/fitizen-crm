import type { ProgramRecurrenceCadenceValue } from "~/lib/program-questionnaire"

export function recurrenceVariant(
  cadence: ProgramRecurrenceCadenceValue,
  weekIndex: number
): number {
  if (cadence === "weekly") return 0
  return (weekIndex - 1) % 2
}

/** First week index (1-based) that realizes a variant. */
export function canonicalWeekForVariant(
  cadence: ProgramRecurrenceCadenceValue,
  variant: number
): number {
  if (cadence === "weekly") return 1
  return variant === 0 ? 1 : 2
}

export function isCanonicalWeek(
  cadence: ProgramRecurrenceCadenceValue,
  weekIndex: number
): boolean {
  return (
    weekIndex ===
    canonicalWeekForVariant(cadence, recurrenceVariant(cadence, weekIndex))
  )
}

export function slotCacheKey(
  variant: number,
  dayIndex: number,
  slotIndex: number
): string {
  return `${variant}:${dayIndex}:${slotIndex}`
}
