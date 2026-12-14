import { describe, expect, it } from "vitest"

import {
  buildProgramBlueprint,
  planeBiasForSession,
  scheduleCardioDates,
  scheduleSessionDates,
} from "~/lib/program-blueprint"
import type { ProgramQuestionnaire } from "~/lib/program-questionnaire"

const baseQuestionnaire: ProgramQuestionnaire = {
  frequency: 3,
  sessionMinutes: 60,
  splitKey: "push_pull_legs",
  sport: "golf",
  recurrenceCadence: "biweekly",
  weeklyCardioMinutes: 60,
  experienceBand: "intermediate",
  generationMode: "fresh",
  preferredWeekdays: [1, 3, 5],
  startDate: "2026-03-02",
  priorProgramId: null,
}

describe("planeBiasForSession", () => {
  it("alternates day-to-day for 3x across weeks", () => {
    expect(planeBiasForSession(3, 1, 0)).toBe("linear")
    expect(planeBiasForSession(3, 1, 1)).toBe("multi")
    expect(planeBiasForSession(3, 1, 2)).toBe("linear")
    expect(planeBiasForSession(3, 2, 0)).toBe("multi")
    expect(planeBiasForSession(3, 2, 1)).toBe("linear")
    expect(planeBiasForSession(3, 2, 2)).toBe("multi")
  })

  it("gives two linear and two lateral days for 4x each week", () => {
    for (const week of [1, 2, 3, 4]) {
      const biases = [0, 1, 2, 3].map((day) =>
        planeBiasForSession(4, week, day)
      )
      expect(biases).toEqual(["linear", "multi", "linear", "multi"])
      expect(biases.filter((b) => b === "linear")).toHaveLength(2)
      expect(biases.filter((b) => b === "multi")).toHaveLength(2)
    }
  })

  it("alternates day-to-day for 2x", () => {
    expect(planeBiasForSession(2, 1, 0)).toBe("linear")
    expect(planeBiasForSession(2, 1, 1)).toBe("multi")
    expect(planeBiasForSession(2, 2, 0)).toBe("linear")
    expect(planeBiasForSession(2, 2, 1)).toBe("multi")
  })
})

describe("buildProgramBlueprint", () => {
  it("emits 12 strength sessions and 4 cardio weeks for 3x PPL", () => {
    const blueprint = buildProgramBlueprint({
      questionnaire: baseQuestionnaire,
    })

    expect(blueprint.sessions).toHaveLength(12)
    expect(blueprint.cardioWeeks).toHaveLength(4)
    expect(blueprint.sessions[0]?.theme).toBe("push")
    expect(blueprint.sessions[0]?.planeBias).toBe("linear")
    expect(blueprint.sessions[1]?.planeBias).toBe("multi")
    expect(blueprint.sessions[0]?.slots[0]?.role).toBe("prep")
    expect(blueprint.sessions[0]?.slots[1]?.role).toBe("power")
    expect(
      blueprint.sessions[0]?.slots.some((s) => s.groupType === "pair")
    ).toBe(true)
    expect(
      blueprint.sessions[0]?.slots.some((s) => s.groupType === "tri_set")
    ).toBe(true)
  })

  it("expands push-pull-legs strength template slots", () => {
    const blueprint = buildProgramBlueprint({
      questionnaire: baseQuestionnaire,
    })
    const pushDay = blueprint.sessions[0]
    const strengthSlots = pushDay?.slots.filter((s) => s.groupId) ?? []
    expect(strengthSlots.length).toBeGreaterThan(3)
    expect(strengthSlots.every((s) => s.slotCount === 1)).toBe(true)
    expect(strengthSlots.some((s) => s.isStretch)).toBe(true)
    expect(strengthSlots.some((s) => s.label?.includes("Horizontal Press"))).toBe(
      true
    )
  })

  it("expands upper-lower 2x and upper-lower-full 3x templates", () => {
    const upperLower = buildProgramBlueprint({
      questionnaire: {
        ...baseQuestionnaire,
        frequency: 2,
        splitKey: "upper_lower",
        preferredWeekdays: [1, 4],
      },
    })
    expect(upperLower.sessions).toHaveLength(8)
    expect(upperLower.sessions[0]?.theme).toBe("upper")
    expect(
      upperLower.sessions[0]?.slots.some((s) => s.groupType === "pair")
    ).toBe(true)

    const upperLowerFull = buildProgramBlueprint({
      questionnaire: {
        ...baseQuestionnaire,
        frequency: 3,
        splitKey: "upper_lower_full",
      },
    })
    expect(upperLowerFull.sessions).toHaveLength(12)
    expect(upperLowerFull.sessions.map((s) => s.theme).slice(0, 3)).toEqual([
      "upper",
      "lower",
      "full",
    ])
    expect(
      upperLowerFull.sessions[2]?.slots.some((s) => s.groupId)
    ).toBe(true)
  })

  it("uses day-alternating plane bias for 3x (3 linear + 3 multi per 2 weeks)", () => {
    const blueprint = buildProgramBlueprint({
      questionnaire: baseQuestionnaire,
    })
    const firstTwoWeeks = blueprint.sessions.filter((s) => s.weekIndex <= 2)
    expect(firstTwoWeeks.map((s) => s.planeBias)).toEqual([
      "linear",
      "multi",
      "linear",
      "multi",
      "linear",
      "multi",
    ])
  })

  it("raises RPE into week 3 then deloads week 4", () => {
    const blueprint = buildProgramBlueprint({
      questionnaire: baseQuestionnaire,
      startingRpeOverride: 6,
    })
    const rpeByWeek = [1, 2, 3, 4].map(
      (week) =>
        blueprint.sessions.find((s) => s.weekIndex === week)?.targetRpe
    )
    expect(rpeByWeek).toEqual([6, 7, 8, 6])
  })
})

describe("scheduleSessionDates", () => {
  it("schedules frequency days across 4 weeks", () => {
    const dates = scheduleSessionDates("2026-03-02", [1, 3, 5], 3, 4)
    expect(dates).toHaveLength(12)
    expect(dates[0]?.getDay()).toBe(1)
  })
})

describe("scheduleCardioDates", () => {
  it("places cardio on Sundays", () => {
    const dates = scheduleCardioDates("2026-03-02", 4)
    expect(dates).toHaveLength(4)
    expect(dates.every((d) => d.getDay() === 0)).toBe(true)
  })
})
