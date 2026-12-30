import type { ProgramQuestionnaire } from "~/lib/program-questionnaire"
import { resolveTrackLevels } from "~/lib/program-track-selection"
import {
  listMemberTrackLevels,
  memberTrackLevelMap,
  upsertMemberTrackLevels,
} from "../../models/member-track-level.server"
import type { ProgressionTrackWithEntries } from "../../models/progression-track.server"
import { getPriorProgramExerciseIds } from "../../models/training-program.server"

export function priorTrackIdsFromExercises(
  tracks: ProgressionTrackWithEntries[],
  exerciseIds: string[]
): string[] {
  const used = new Set(exerciseIds)
  return tracks
    .filter((track) => track.entries.some((entry) => used.has(entry.exerciseId)))
    .map((track) => track.id)
}

export async function loadGenerateTrackContext(
  memberId: string,
  tracks: ProgressionTrackWithEntries[],
  priorProgramId: string | null
) {
  const [levelRows, priorExerciseIds] = await Promise.all([
    listMemberTrackLevels(memberId),
    priorProgramId
      ? getPriorProgramExerciseIds(priorProgramId)
      : Promise.resolve([] as string[]),
  ])

  return {
    memberTrackLevels: memberTrackLevelMap(levelRows),
    priorTrackIds: priorTrackIdsFromExercises(tracks, priorExerciseIds),
  }
}

export async function persistResolvedTrackLevels(
  memberId: string,
  questionnaire: ProgramQuestionnaire,
  tracks: ProgressionTrackWithEntries[]
): Promise<ProgramQuestionnaire> {
  const stored = memberTrackLevelMap(await listMemberTrackLevels(memberId))
  const resolved = resolveTrackLevels({
    trackIds: tracks.map((track) => track.id),
    storedLevels: stored,
    submittedLevels: questionnaire.trackLevels,
    progressTrackIds:
      questionnaire.generationMode === "continue"
        ? questionnaire.progressTrackIds
        : undefined,
    entriesByTrackId: Object.fromEntries(
      tracks.map((track) => [
        track.id,
        track.entries.map((entry) => ({ level: entry.level })),
      ])
    ),
  })

  await upsertMemberTrackLevels(memberId, resolved)

  return {
    ...questionnaire,
    trackLevels: resolved,
  }
}
