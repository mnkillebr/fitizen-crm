import { describe, expect, it } from "vitest"

import { buildStrengthTrendSlides } from "~/lib/strength-trends"
import type { ExerciseLogVolumePoint } from "../../models/exercise.server"
import type { LoggedExerciseOption } from "../../models/exercise.server"

const exercise: LoggedExerciseOption = {
  id: "ex-1",
  name: "Back Squat",
}

function set(
  overrides: Partial<ExerciseLogVolumePoint> & { completedAt: Date }
): ExerciseLogVolumePoint {
  return {
    exerciseName: "Back Squat",
    actualReps: 8,
    actualDistance: null,
    actualDurationSeconds: null,
    actualWeight: 135,
    roundNumber: 1,
    setNumber: 1,
    prescriptionMode: "reps",
    ...overrides,
  }
}

describe("buildStrengthTrendSlides", () => {
  it("attaches set, effort, and load details to each chart point", () => {
    const completedAt = new Date("2026-12-10T15:00:00.000Z")
    const slides = buildStrengthTrendSlides(
      [{ exerciseId: "ex-1", metric: "volume" }],
      [exercise],
      {
        "ex-1": [
          set({ completedAt, setNumber: 1, actualReps: 8, actualWeight: 135 }),
          set({ completedAt, setNumber: 2, actualReps: 6, actualWeight: 155 }),
        ],
      }
    )

    expect(slides[0]?.chart.data).toHaveLength(1)
    expect(slides[0]?.chart.data[0]?.sets).toEqual([
      { label: "Set 1", effort: "8 reps", load: "135 lbs" },
      { label: "Set 2", effort: "6 reps", load: "155 lbs" },
    ])
  })

  it("marks the heaviest set used for estimated 1RM", () => {
    const completedAt = new Date("2026-12-10T15:00:00.000Z")
    const slides = buildStrengthTrendSlides(
      [{ exerciseId: "ex-1", metric: "e1rm" }],
      [exercise],
      {
        "ex-1": [
          set({ completedAt, setNumber: 1, actualReps: 8, actualWeight: 135 }),
          set({ completedAt, setNumber: 2, actualReps: 5, actualWeight: 185 }),
        ],
      }
    )

    expect(slides[0]?.chart.data[0]?.sets).toEqual([
      { label: "Set 1", effort: "8 reps", load: "135 lbs" },
      {
        label: "Set 2",
        effort: "5 reps",
        load: "185 lbs",
        usedForEstimate: true,
      },
    ])
  })

  it("labels every circuit round as a set", () => {
    const completedAt = new Date("2026-12-10T15:00:00.000Z")
    const slides = buildStrengthTrendSlides(
      [{ exerciseId: "ex-1", metric: "volume" }],
      [exercise],
      {
        "ex-1": [
          set({
            completedAt,
            roundNumber: 1,
            setNumber: null,
            actualReps: 8,
            actualWeight: 135,
          }),
          set({
            completedAt,
            roundNumber: 2,
            setNumber: null,
            actualReps: 8,
            actualWeight: 135,
          }),
          set({
            completedAt,
            roundNumber: 3,
            setNumber: null,
            actualReps: 8,
            actualWeight: 135,
          }),
        ],
      }
    )

    expect(slides[0]?.chart.data[0]?.sets.map((item) => item.label)).toEqual([
      "Set 1",
      "Set 2",
      "Set 3",
    ])
  })
})
