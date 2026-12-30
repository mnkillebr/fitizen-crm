import { describe, expect, it } from "vitest"

import type { BlueprintSlot } from "~/lib/program-blueprint"
import {
  applyPreferredTrackOverrides,
  claimCountForFamilySlots,
  nextRungLevel,
  resolveTrackLevels,
} from "~/lib/program-track-selection"

function workSlot(
  patterns: BlueprintSlot["patterns"],
  label: string
): BlueprintSlot {
  return {
    role: "strength",
    patterns,
    slotCount: 1,
    setBudget: 3,
    preferRotate: true,
    excludeExerciseIds: [],
    label,
  }
}

describe("claimCountForFamilySlots", () => {
  it("claims every slot when a family has one or two work slots", () => {
    expect(claimCountForFamilySlots(1)).toBe(1)
    expect(claimCountForFamilySlots(2)).toBe(2)
  })

  it("leaves one complementary slot when a family has three or more", () => {
    expect(claimCountForFamilySlots(3)).toBe(2)
  })
})

describe("applyPreferredTrackOverrides", () => {
  const overhead = {
    id: "11111111-1111-4111-8111-111111111111",
    movementPattern: "vertical_press" as const,
  }

  it("converts both press slots when a session has two presses", () => {
    const slots = [
      workSlot(["horizontal_press"], "Horizontal Press"),
      workSlot(["vertical_press"], "Vertical Press"),
    ]
    const next = applyPreferredTrackOverrides(slots, [overhead])
    expect(next.map((slot) => slot.preferredTrackId)).toEqual([
      overhead.id,
      overhead.id,
    ])
    expect(next.every((slot) => slot.patterns[0] === "vertical_press")).toBe(
      true
    )
  })

  it("claims two of three press slots and leaves one complementary", () => {
    const slots = [
      workSlot(["horizontal_press"], "Press 1"),
      workSlot(["horizontal_press"], "Press 2"),
      workSlot(["vertical_press"], "Press 3"),
    ]
    const next = applyPreferredTrackOverrides(slots, [overhead])
    const claimed = next.filter((slot) => slot.preferredTrackId === overhead.id)
    const leftover = next.filter((slot) => !slot.preferredTrackId)
    expect(claimed).toHaveLength(2)
    expect(leftover).toHaveLength(1)
    expect(leftover[0]?.patterns).toEqual(["horizontal_press"])
  })
})

describe("resolveTrackLevels", () => {
  it("defaults missing tracks to baseline and advances checked continue tracks", () => {
    const resolved = resolveTrackLevels({
      trackIds: ["a", "b"],
      storedLevels: { a: 0 },
      progressTrackIds: ["a"],
      entriesByTrackId: {
        a: [{ level: -10 }, { level: 0 }, { level: 10 }],
        b: [{ level: 0 }, { level: 10 }],
      },
    })
    expect(resolved).toEqual({ a: 10, b: 0 })
  })
})

describe("nextRungLevel", () => {
  it("returns the next higher rung or stays put at the top", () => {
    expect(nextRungLevel([{ level: 0 }, { level: 10 }], 0)).toBe(10)
    expect(nextRungLevel([{ level: 0 }, { level: 10 }], 10)).toBe(10)
  })
})
