import { describe, expect, it } from "vitest"

import {
  canonicalWeekForVariant,
  isCanonicalWeek,
  recurrenceVariant,
  slotCacheKey,
} from "~/lib/program-recurrence"

describe("recurrenceVariant", () => {
  it("locks weekly to variant 0", () => {
    expect(recurrenceVariant("weekly", 1)).toBe(0)
    expect(recurrenceVariant("weekly", 2)).toBe(0)
    expect(recurrenceVariant("weekly", 3)).toBe(0)
    expect(recurrenceVariant("weekly", 4)).toBe(0)
  })

  it("alternates biweekly A/B", () => {
    expect(recurrenceVariant("biweekly", 1)).toBe(0)
    expect(recurrenceVariant("biweekly", 2)).toBe(1)
    expect(recurrenceVariant("biweekly", 3)).toBe(0)
    expect(recurrenceVariant("biweekly", 4)).toBe(1)
  })
})

describe("canonical weeks", () => {
  it("treats only week 1 as canonical for weekly", () => {
    expect(isCanonicalWeek("weekly", 1)).toBe(true)
    expect(isCanonicalWeek("weekly", 2)).toBe(false)
    expect(canonicalWeekForVariant("weekly", 0)).toBe(1)
  })

  it("treats weeks 1 and 2 as canonical for biweekly", () => {
    expect(isCanonicalWeek("biweekly", 1)).toBe(true)
    expect(isCanonicalWeek("biweekly", 2)).toBe(true)
    expect(isCanonicalWeek("biweekly", 3)).toBe(false)
    expect(isCanonicalWeek("biweekly", 4)).toBe(false)
    expect(canonicalWeekForVariant("biweekly", 0)).toBe(1)
    expect(canonicalWeekForVariant("biweekly", 1)).toBe(2)
  })
})

describe("slotCacheKey", () => {
  it("encodes variant day and slot", () => {
    expect(slotCacheKey(0, 2, 4)).toBe("0:2:4")
  })
})
