import type { StrengthProgramTemplate } from "./types"

/**
 * Recommended 2×/week full-body strength structure.
 * Columns = Day 1 / Day 2.
 */
export const fullBody2xStrengthTemplate: StrengthProgramTemplate = {
  id: "full_body_2x",
  frequency: 2,
  theme: "full",
  label: "Full body 2× — pair + tri-set",
  days: [
    {
      dayIndex: 0,
      groups: [
        {
          type: "pair",
          label: "Pair One",
          slots: [
            {
              kind: "work",
              label: "Knee-dominant, Double-leg",
              patterns: ["knee_dominant"],
              tags: ["double_leg"],
            },
            {
              kind: "stretch",
              label: "Stretch — Chest or Quad",
              patterns: ["mobility"],
              tags: ["stretch_chest", "stretch_quad"],
            },
            {
              kind: "work",
              label: "Horizontal Press, Supine",
              patterns: ["horizontal_press"],
              tags: ["supine"],
            },
          ],
        },
        {
          type: "tri_set",
          label: "Tri-set One",
          slots: [
            {
              kind: "work",
              label: "Vertical Pull",
              patterns: ["vertical_pull"],
            },
            {
              kind: "stretch",
              label: "Stretch — Lat or Hamstrings",
              patterns: ["mobility"],
              tags: ["stretch_lat", "stretch_hamstrings"],
            },
            {
              kind: "work",
              label: "Hip Dominant — Bent Leg",
              patterns: ["hip_dominant"],
              tags: ["bent_leg"],
            },
            {
              kind: "work",
              label: "Rotary or Rehab/Specialty",
              patterns: ["anti_rotation", "motor_control", "other"],
              tags: ["rotary", "rehab"],
            },
          ],
        },
      ],
    },
    {
      dayIndex: 1,
      groups: [
        {
          type: "pair",
          label: "Pair One",
          slots: [
            {
              kind: "work",
              label: "Knee-dominant, Single-leg",
              patterns: ["knee_dominant"],
              tags: ["single_leg"],
            },
            {
              kind: "stretch",
              label: "Stretch — Chest or Quad",
              patterns: ["mobility"],
              tags: ["stretch_chest", "stretch_quad"],
            },
            {
              kind: "work",
              label: "Incline Press",
              patterns: ["horizontal_press", "vertical_press"],
              tags: ["incline"],
            },
          ],
        },
        {
          type: "tri_set",
          label: "Tri-set One",
          slots: [
            {
              kind: "work",
              label: "Horizontal Pull",
              patterns: ["horizontal_pull"],
            },
            {
              kind: "stretch",
              label: "Stretch — Lat or Hamstrings",
              patterns: ["mobility"],
              tags: ["stretch_lat", "stretch_hamstrings"],
            },
            {
              kind: "work",
              label: "Hip Dominant — Straight Leg",
              patterns: ["hip_dominant"],
              tags: ["straight_leg"],
            },
            {
              kind: "work",
              label: "Rotary or Rehab/Specialty",
              patterns: ["anti_rotation", "motor_control", "other"],
              tags: ["rotary", "rehab"],
            },
          ],
        },
      ],
    },
  ],
}
