import type { ExerciseMovementPatternValue } from "../../db/schema"
import type { BlueprintSlot } from "~/lib/program-blueprint"

export type TrackFamily = "press" | "pull" | "lower" | "core"

export const TRACK_FAMILY_PATTERNS: Record<
  TrackFamily,
  readonly ExerciseMovementPatternValue[]
> = {
  press: ["horizontal_press", "vertical_press"],
  pull: ["horizontal_pull", "vertical_pull"],
  lower: ["knee_dominant", "hip_dominant"],
  core: [
    "anti_extension",
    "anti_rotation",
    "anti_lateral_flexion",
    "anti_flexion",
    "carry",
  ],
}

const PATTERN_TO_FAMILY = new Map<ExerciseMovementPatternValue, TrackFamily>(
  (Object.entries(TRACK_FAMILY_PATTERNS) as Array<
    [TrackFamily, readonly ExerciseMovementPatternValue[]]
  >).flatMap(([family, patterns]) =>
    patterns.map((pattern) => [pattern, family] as const)
  )
)

export function familyForPattern(
  pattern: ExerciseMovementPatternValue
): TrackFamily | null {
  return PATTERN_TO_FAMILY.get(pattern) ?? null
}

export function familyForSlot(slot: BlueprintSlot): TrackFamily | null {
  if (slot.role !== "strength" || slot.isStretch) return null
  for (const pattern of slot.patterns) {
    const family = familyForPattern(pattern)
    if (family) return family
  }
  return null
}

export function pickRungForLevel(
  entries: Array<{ exerciseId: string; level: number }>,
  targetLevel: number
): { exerciseId: string; level: number } | null {
  if (entries.length === 0) return null
  let best = entries[0]
  let bestDist = Math.abs(best.level - targetLevel)
  for (let i = 1; i < entries.length; i += 1) {
    const entry = entries[i]
    const dist = Math.abs(entry.level - targetLevel)
    if (dist < bestDist || (dist === bestDist && entry.level < best.level)) {
      best = entry
      bestDist = dist
    }
  }
  return best
}

export function nextRungLevel(
  entries: Array<{ level: number }>,
  currentLevel: number
): number {
  const higher = entries
    .map((entry) => entry.level)
    .filter((level) => level > currentLevel)
    .sort((a, b) => a - b)
  return higher[0] ?? currentLevel
}

export function claimCountForFamilySlots(slotCount: number): number {
  if (slotCount <= 0) return 0
  if (slotCount <= 2) return slotCount
  return slotCount - 1
}

type PreferredTrack = {
  id: string
  movementPattern: ExerciseMovementPatternValue
}

/**
 * Rewrite strength work slots so selected tracks claim volume in their family.
 * 1–2 slots: all claimed. 3+ slots: leave one complementary slot.
 */
export function applyPreferredTrackOverrides(
  slots: BlueprintSlot[],
  preferredTracks: PreferredTrack[]
): BlueprintSlot[] {
  if (preferredTracks.length === 0) return slots

  const tracksByFamily = new Map<TrackFamily, PreferredTrack[]>()
  for (const track of preferredTracks) {
    const family = familyForPattern(track.movementPattern)
    if (!family) continue
    const list = tracksByFamily.get(family) ?? []
    list.push(track)
    tracksByFamily.set(family, list)
  }

  if (tracksByFamily.size === 0) return slots

  const slotIndexesByFamily = new Map<TrackFamily, number[]>()
  slots.forEach((slot, index) => {
    const family = familyForSlot(slot)
    if (!family || !tracksByFamily.has(family)) return
    const list = slotIndexesByFamily.get(family) ?? []
    list.push(index)
    slotIndexesByFamily.set(family, list)
  })

  const next = slots.map((slot) => ({ ...slot, patterns: [...slot.patterns] }))

  for (const [family, indexes] of slotIndexesByFamily) {
    const familyTracks = tracksByFamily.get(family) ?? []
    if (familyTracks.length === 0) continue

    const claimCount = claimCountForFamilySlots(indexes.length)
    const preferredPatterns = new Set(
      familyTracks.map((track) => track.movementPattern)
    )

    const ranked = [...indexes].sort((a, b) => {
      const aMatch = next[a].patterns.some((p) => preferredPatterns.has(p))
      const bMatch = next[b].patterns.some((p) => preferredPatterns.has(p))
      if (aMatch === bMatch) return a - b
      return aMatch ? -1 : 1
    })

    const claimed = ranked.slice(0, claimCount)
    claimed.forEach((slotIndex, claimIndex) => {
      const track = familyTracks[claimIndex % familyTracks.length]
      next[slotIndex] = {
        ...next[slotIndex],
        patterns: [track.movementPattern],
        preferredTrackId: track.id,
        label: next[slotIndex].label,
      }
    })
  }

  return next
}

export function resolveTrackLevels(input: {
  trackIds: string[]
  storedLevels: Record<string, number>
  submittedLevels?: Record<string, number>
  progressTrackIds?: string[]
  entriesByTrackId: Record<string, Array<{ level: number }>>
}): Record<string, number> {
  const progress = new Set(input.progressTrackIds ?? [])
  const resolved: Record<string, number> = {}

  for (const trackId of input.trackIds) {
    const stored = input.storedLevels[trackId] ?? 0
    const submitted = input.submittedLevels?.[trackId]
    const entries = input.entriesByTrackId[trackId] ?? []
    let level = submitted ?? stored
    if (progress.has(trackId) && (submitted == null || submitted === stored)) {
      level = nextRungLevel(entries, stored)
    }
    resolved[trackId] = level
  }

  return resolved
}
