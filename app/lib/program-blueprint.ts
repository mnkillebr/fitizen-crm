import type {
  ExerciseMovementPatternValue,
  ExerciseMovementRoleValue,
  TrainingExperienceBandValue,
} from "../../db/schema"
import {
  DAY_THEME_PATTERNS,
  getSplitByKey,
  startingRpeForBand,
  type DayTheme,
  type ProgramFrequency,
  type ProgramQuestionnaire,
  type ProgramSessionMinutes,
} from "~/lib/program-questionnaire"
import {
  getStrengthDayForSplit,
  type StrengthDayTemplate,
  type StrengthGroupType,
  type StrengthSlotTag,
} from "~/lib/program-templates/strength"

export type PlaneBias = "linear" | "multi"

export type BlueprintSlot = {
  role: ExerciseMovementRoleValue
  patterns: ExerciseMovementPatternValue[]
  slotCount: number
  setBudget: number
  preferRotate: boolean
  excludeExerciseIds: string[]
  groupId?: string
  groupType?: StrengthGroupType
  groupLabel?: string
  isStretch?: boolean
  tags?: StrengthSlotTag[]
  label?: string
  /** When set, this slot is pinned to a coach-selected progression track. */
  preferredTrackId?: string
}

export type BlueprintSession = {
  weekIndex: number
  dayIndex: number
  theme: DayTheme
  title: string
  planeBias: PlaneBias
  targetRpe: number
  strengthRounds: number
  slots: BlueprintSlot[]
  sessionMinutes: ProgramSessionMinutes
}

export type BlueprintCardioWeek = {
  weekIndex: number
  targetMinutes: number
  title: string
}

export type ProgramBlueprint = {
  sessions: BlueprintSession[]
  cardioWeeks: BlueprintCardioWeek[]
  weeks: number
}

const PREP_MINUTES = 10
const POWER_MINUTES = 8

/**
 * Alternate linear vs lateral (multi) by training day, not by whole week.
 * - 2x/3x: continuous day-to-day alternation across weeks
 * - 4x: L/M/L/M within each week
 */
export function planeBiasForSession(
  frequency: number,
  weekIndex: number,
  dayIndex: number
): PlaneBias {
  const sessionOrdinal = (weekIndex - 1) * frequency + dayIndex
  return sessionOrdinal % 2 === 0 ? "linear" : "multi"
}

function rpeForWeek(
  weekIndex: number,
  startingRpe: number
): { targetRpe: number; strengthRounds: number } {
  switch (weekIndex) {
    case 1:
      return { targetRpe: startingRpe, strengthRounds: 3 }
    case 2:
      return { targetRpe: Math.min(10, startingRpe + 1), strengthRounds: 3 }
    case 3:
      return {
        targetRpe: Math.min(10, startingRpe + 2),
        strengthRounds: 4,
      }
    case 4:
    default:
      return { targetRpe: startingRpe, strengthRounds: 3 }
  }
}

function strengthSetBudget(sessionMinutes: ProgramSessionMinutes): number {
  const remaining = Math.max(10, sessionMinutes - PREP_MINUTES - POWER_MINUTES)
  return Math.max(8, Math.round(remaining / 2))
}

function prepPatterns(theme: DayTheme, planeBias: PlaneBias): ExerciseMovementPatternValue[] {
  const base: ExerciseMovementPatternValue[] =
    planeBias === "multi"
      ? ["mobility", "motor_control", "anti_rotation"]
      : ["mobility", "motor_control"]
  if (theme === "legs" || theme === "lower") {
    return [...base, "hip_dominant"]
  }
  return base
}

function powerPatterns(planeBias: PlaneBias): ExerciseMovementPatternValue[] {
  return planeBias === "multi"
    ? ["plyometric", "ladder", "anti_rotation"]
    : ["plyometric", "ladder"]
}

function strengthPatterns(
  theme: DayTheme,
  planeBias: PlaneBias
): ExerciseMovementPatternValue[] {
  const themePatterns = DAY_THEME_PATTERNS[theme]
  if (planeBias === "multi") {
    return [
      ...themePatterns,
      "anti_rotation",
      "anti_lateral_flexion",
      "carry",
    ]
  }
  return themePatterns
}

function slotCountsForMinutes(sessionMinutes: ProgramSessionMinutes): {
  prep: number
  power: number
  strength: number
} {
  if (sessionMinutes <= 30) return { prep: 2, power: 1, strength: 3 }
  if (sessionMinutes <= 45) return { prep: 3, power: 2, strength: 4 }
  if (sessionMinutes <= 60) return { prep: 3, power: 2, strength: 5 }
  return { prep: 4, power: 3, strength: 6 }
}

/** Expand a strength day template into per-exercise strength slots. */
export function expandStrengthDayTemplate(
  dayTemplate: StrengthDayTemplate,
  options: {
    setBudget: number
    excludeExerciseIds: string[]
    planeBias: PlaneBias
  }
): BlueprintSlot[] {
  const slots: BlueprintSlot[] = []

  dayTemplate.groups.forEach((group, groupIndex) => {
    const groupId = `strength-${group.type}-${groupIndex}`
    const workSlots = group.slots.filter((s) => s.kind === "work")
    const setBudgetPerWork = Math.max(
      1,
      Math.round(options.setBudget / Math.max(1, workSlots.length))
    )

    group.slots.forEach((spec) => {
      const isStretch = spec.kind === "stretch"
      let patterns = [...spec.patterns]

      if (
        !isStretch &&
        options.planeBias === "multi" &&
        (spec.tags?.includes("rotary") ||
          patterns.includes("anti_rotation"))
      ) {
        patterns = ["anti_rotation", "anti_lateral_flexion", ...patterns]
      }

      slots.push({
        role: isStretch ? "prep" : "strength",
        patterns,
        slotCount: 1,
        setBudget: isStretch ? 1 : setBudgetPerWork,
        preferRotate: true,
        excludeExerciseIds: options.excludeExerciseIds,
        groupId,
        groupType: group.type,
        groupLabel: group.label,
        isStretch,
        tags: spec.tags,
        label: spec.label,
      })
    })
  })

  return slots
}

function legacyStrengthSlot(
  theme: DayTheme,
  planeBias: PlaneBias,
  counts: { strength: number },
  setBudget: number,
  excludeExerciseIds: string[]
): BlueprintSlot {
  return {
    role: "strength",
    patterns: strengthPatterns(theme, planeBias),
    slotCount: counts.strength,
    setBudget,
    preferRotate: true,
    excludeExerciseIds,
    groupId: "strength-legacy",
    groupType: "tri_set",
    groupLabel: "Resistance",
    label: "Strength circuit",
  }
}

export type BlueprintOptions = {
  questionnaire: ProgramQuestionnaire
  excludeExerciseIds?: string[]
  startingRpeOverride?: number
  weeks?: number
}

export function buildProgramBlueprint(
  options: BlueprintOptions
): ProgramBlueprint {
  const { questionnaire } = options
  const weeks = options.weeks ?? 4
  const split = getSplitByKey(questionnaire.splitKey)
  if (!split) {
    throw new Error(`Unknown split key: ${questionnaire.splitKey}`)
  }

  const startingRpe =
    options.startingRpeOverride ??
    startingRpeForBand(questionnaire.experienceBand as TrainingExperienceBandValue)
  const exclude = options.excludeExerciseIds ?? []
  const counts = slotCountsForMinutes(questionnaire.sessionMinutes)
  const setBudget = strengthSetBudget(questionnaire.sessionMinutes)
  const frequency = split.dayThemes.length as ProgramFrequency

  const sessions: BlueprintSession[] = []

  for (let weekIndex = 1; weekIndex <= weeks; weekIndex += 1) {
    const { targetRpe, strengthRounds } = rpeForWeek(weekIndex, startingRpe)

    split.dayThemes.forEach((theme, dayIndex) => {
      const planeBias = planeBiasForSession(frequency, weekIndex, dayIndex)

      const slots: BlueprintSlot[] = [
        {
          role: "prep",
          patterns: prepPatterns(theme, planeBias),
          slotCount: counts.prep,
          setBudget: counts.prep,
          preferRotate: true,
          excludeExerciseIds: exclude,
          label: "Movement Prep",
        },
        {
          role: "power",
          patterns: powerPatterns(planeBias),
          slotCount: counts.power,
          setBudget: counts.power,
          preferRotate: true,
          excludeExerciseIds: exclude,
          label: "Power / Agility",
        },
      ]

      const templatedDay = getStrengthDayForSplit(
        questionnaire.splitKey,
        frequency,
        dayIndex
      )

      if (templatedDay) {
        slots.push(
          ...expandStrengthDayTemplate(templatedDay, {
            setBudget,
            excludeExerciseIds: exclude,
            planeBias,
          })
        )
      } else {
        slots.push(
          legacyStrengthSlot(theme, planeBias, counts, setBudget, exclude)
        )
      }

      sessions.push({
        weekIndex,
        dayIndex,
        theme,
        title: `W${weekIndex} ${themeLabel(theme)}`,
        planeBias,
        targetRpe,
        strengthRounds,
        slots,
        sessionMinutes: questionnaire.sessionMinutes,
      })
    })
  }

  const cardioWeeks: BlueprintCardioWeek[] = Array.from(
    { length: weeks },
    (_, i) => ({
      weekIndex: i + 1,
      targetMinutes: questionnaire.weeklyCardioMinutes,
      title: `W${i + 1} Cardio (${questionnaire.weeklyCardioMinutes} min)`,
    })
  )

  return { sessions, cardioWeeks, weeks }
}

function themeLabel(theme: DayTheme): string {
  switch (theme) {
    case "push":
      return "Push"
    case "pull":
      return "Pull"
    case "legs":
      return "Legs"
    case "upper":
      return "Upper"
    case "lower":
      return "Lower"
    case "full":
      return "Full body"
  }
}

export function scheduleSessionDates(
  startDateIso: string,
  preferredWeekdays: number[],
  frequency: number,
  weeks: number
): Date[] {
  const start = new Date(`${startDateIso}T12:00:00`)
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid start date")
  }

  const day = start.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const weekStart = new Date(start)
  weekStart.setDate(start.getDate() + mondayOffset)

  const weekdays =
    preferredWeekdays.length >= frequency
      ? [...preferredWeekdays].sort((a, b) => a - b).slice(0, frequency)
      : defaultSortedWeekdays(frequency)

  const dates: Date[] = []
  for (let w = 0; w < weeks; w += 1) {
    for (const weekday of weekdays) {
      const date = new Date(weekStart)
      const offsetFromMonday = weekday === 0 ? 6 : weekday - 1
      date.setDate(weekStart.getDate() + w * 7 + offsetFromMonday)
      dates.push(date)
    }
  }

  return dates
}

function defaultSortedWeekdays(frequency: number): number[] {
  if (frequency <= 2) return [1, 4]
  if (frequency === 3) return [1, 3, 5]
  return [1, 2, 4, 5]
}

export function scheduleCardioDates(
  startDateIso: string,
  weeks: number
): Date[] {
  const start = new Date(`${startDateIso}T12:00:00`)
  const day = start.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const weekStart = new Date(start)
  weekStart.setDate(start.getDate() + mondayOffset)

  return Array.from({ length: weeks }, (_, w) => {
    const date = new Date(weekStart)
    date.setDate(weekStart.getDate() + w * 7 + 6)
    return date
  })
}
