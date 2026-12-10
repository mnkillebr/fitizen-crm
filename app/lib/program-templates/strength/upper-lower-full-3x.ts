import type { StrengthProgramTemplate } from "./types"

/**
 * Recommended 3×/week upper-lower strength structure.
 * Columns = Day 1 / Day 2 / Day 3.
 */
export const upperLower3xStrengthTemplate: StrengthProgramTemplate = {
  id: "upper_lower_3x",
  frequency: 3,
  theme: "upper_lower_full",
  label: "Upper Lower Full Split 3× — pair + tri-set",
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
              label: "Vertical Press or Rehab/Specialty",
              patterns: ["vertical_press", "motor_control", "other"],
              tags: ["rehab"],
            },
            {
              kind: "stretch",
              label: "Stretch — Rotational",
              patterns: ["mobility"],
              tags: ["stretch_rotational"],
            },
            {
              kind: "work",
              label: "Horizontal Pull",
              patterns: ["horizontal_pull"],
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
              label: "Knee-dominant, Double-leg",
              patterns: ["knee_dominant"],
              tags: ["double_leg"],
            },
            {
              kind: "stretch",
              label: "Stretch — Quad",
              patterns: ["mobility"],
              tags: ["stretch_quad"],
            },
            {
              kind: "work",
              label: "Hip-dominant, Straight-leg",
              patterns: ["hip_dominant"],
              tags: ["straight_leg"],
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
              kind: "stretch",
              label: "Stretch — Hamstrings",
              patterns: ["mobility"],
              tags: ["stretch_hamstrings"],
            },
            {
              kind: "work",
              label: "Hip Dominant, Bent Leg",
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
              label: "Horizontal Press, Incline",
              patterns: ["horizontal_press"],
              tags: ["incline"],
            },
            {
              kind: "stretch",
              label: "Stretch — Chest",
              patterns: ["mobility"],
              tags: ["stretch_chest"],
            },
            {
              kind: "work",
              label: "Hip-dominant Straight-leg",
              patterns: ["hip_dominant"],
              tags: ["straight_leg"],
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
              label: "Stretch — Rotational",
              patterns: ["mobility"],
              tags: ["stretch_rotational"],
            },
            {
              kind: "work",
              label: "Knee-dominant, Single-leg",
              patterns: ["knee_dominant"],
              tags: ["single_leg"],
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
