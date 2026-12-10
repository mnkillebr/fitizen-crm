import type { StrengthProgramTemplate } from "./types"

/**
 * Recommended 3×/week full-body strength structure.
 * Columns = Day 1 / Day 2 / Day 3.
 */
export const fullBody3xStrengthTemplate: StrengthProgramTemplate = {
  id: "full_body_3x",
  frequency: 3,
  theme: "full",
  label: "Full body 3× — pair + tri-set",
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
              label: "Stretch — Lat",
              patterns: ["mobility"],
              tags: ["stretch_lat"],
            },
            {
              kind: "work",
              label: "Vertical Pull",
              patterns: ["vertical_pull"],
            },
          ],
        },
        {
          type: "tri_set",
          label: "Tri-set One",
          slots: [
            {
              kind: "work",
              label: "Knee-dominant, Single-leg",
              patterns: ["knee_dominant"],
              tags: ["single_leg"],
            },
            {
              kind: "work",
              label: "Horizontal Press, Incline",
              patterns: ["horizontal_press"],
              tags: ["incline"],
            },
            {
              kind: "stretch",
              label: "Stretch — Hamstrings",
              patterns: ["mobility"],
              tags: ["stretch_hamstrings"],
            },
            {
              kind: "work",
              label: "Hip-dominant Straight-leg",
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
    {
      dayIndex: 1,
      groups: [
        {
          type: "pair",
          label: "Pair One",
          slots: [
            {
              kind: "work",
              label: "Horizontal Press, Supine",
              patterns: ["horizontal_press"],
              tags: ["supine"],
            },
            {
              kind: "stretch",
              label: "Stretch — Chest",
              patterns: ["mobility"],
              tags: ["stretch_chest"],
            },
            {
              kind: "work",
              label: "Knee-dominant, Single-leg",
              patterns: ["knee_dominant"],
              tags: ["single_leg"],
            },
          ],
        },
        {
          type: "tri_set",
          label: "Tri-set One",
          slots: [
            {
              kind: "work",
              label: "Vertical Press",
              patterns: ["vertical_press"],
            },
            {
              kind: "work",
              label: "Horizontal Pull",
              patterns: ["horizontal_pull"],
            },
            {
              kind: "stretch",
              label: "Stretch — Rotational",
              patterns: ["mobility"],
              tags: ["stretch_rotational"],
            },
            {
              kind: "work",
              label: "Hip-dominant Bent-leg",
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
      dayIndex: 2,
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
              label: "Stretch — Lat",
              patterns: ["mobility"],
              tags: ["stretch_lat"],
            },
            {
              kind: "work",
              label: "Vertical Pull",
              patterns: ["vertical_pull"],
            },
          ],
        },
        {
          type: "tri_set",
          label: "Tri-set One",
          slots: [
            {
              kind: "work",
              label: "Horizontal Press",
              patterns: ["horizontal_press"],
            },
            {
              kind: "work",
              label: "Horizontal Pull",
              patterns: ["horizontal_pull"],
            },
            {
              kind: "stretch",
              label: "Stretch — Hamstrings",
              patterns: ["mobility"],
              tags: ["stretch_hamstrings"],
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
