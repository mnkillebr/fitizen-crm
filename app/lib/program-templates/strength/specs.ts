import type { ExerciseMovementPatternValue } from "../../../../db/schema"
import type {
  StrengthDayTemplate,
  StrengthGroupSpec,
  StrengthSlotSpec,
  StrengthSlotTag,
} from "./types"

type WorkSlotInput = {
  label: string
  patterns: ExerciseMovementPatternValue[]
  tags?: StrengthSlotTag[]
}

type StretchSlotInput = {
  label: string
  tags?: StrengthSlotTag[]
}

export function workSlot(input: WorkSlotInput): StrengthSlotSpec {
  return {
    kind: "work",
    label: input.label,
    patterns: input.patterns,
    tags: input.tags,
  }
}

export function stretchSlot(input: StretchSlotInput): StrengthSlotSpec {
  return {
    kind: "stretch",
    label: input.label,
    patterns: ["mobility"],
    tags: input.tags,
  }
}

/** Pair: work → stretch → work */
export function pairGroup(
  label: string,
  a: WorkSlotInput,
  stretch: StretchSlotInput,
  b: WorkSlotInput
): StrengthGroupSpec {
  return {
    type: "pair",
    label,
    slots: [workSlot(a), stretchSlot(stretch), workSlot(b)],
  }
}

/** Tri-set / giant set with ordered slots. */
export function triSetGroup(
  label: string,
  slots: StrengthSlotSpec[]
): StrengthGroupSpec {
  return { type: "tri_set", label, slots }
}

export function dayTemplate(
  dayIndex: number,
  groups: StrengthGroupSpec[]
): StrengthDayTemplate {
  return { dayIndex, groups }
}

export function rotaryFinisher(
  label = "Rotary or Rehab/Specialty"
): StrengthSlotSpec {
  return workSlot({
    label,
    patterns: ["anti_rotation", "motor_control", "other"],
    tags: ["rotary", "rehab"],
  })
}
