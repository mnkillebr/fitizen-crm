import { ArrowLeftIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useSearchParams,
} from "react-router"

import type { Route } from "./+types/coach.client.$clientId.training.generate"
import { ProgramGenerateWizard } from "~/components/training/program-generate-wizard"
import { Button } from "~/components/ui/button"
import { requireApprovedCoach } from "~/lib/auth.server"
import { generateProgramDraft } from "~/lib/program-generate.server"
import {
  loadGenerateTrackContext,
  persistResolvedTrackLevels,
} from "~/lib/program-generate-prepare.server"
import {
  getSplitByKey,
  parseProgramQuestionnaire,
} from "~/lib/program-questionnaire"
import { getCoachClientById } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import { listCoachProgressionTracks } from "../../../models/progression-track.server"
import {
  archiveTrainingProgram,
  commitTrainingProgram,
  getLatestTrainingProgram,
  getMemberTrainingPrefs,
  getTrainingProgramById,
  upsertMemberTrainingPrefs,
  type ProgramDraftPayload,
} from "../../../models/training-program.server"

type ActionData = {
  formError?: string
  draftProgramId?: string
} | null

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const searchParams = new URL(request.url).searchParams
  const draftId = searchParams.get("draft")
  const defaultMode =
    searchParams.get("mode") === "continue" ? ("continue" as const) : ("fresh" as const)

  const [prefs, priorProgram, exercises, progressionTracks] = await Promise.all([
    getMemberTrainingPrefs(params.clientId),
    getLatestTrainingProgram(user.id, params.clientId, [
      "active",
      "archived",
      "draft",
    ]),
    getCoachExercises(user.id),
    listCoachProgressionTracks(user.id),
  ])

  const canContinue = Boolean(
    priorProgram &&
      (priorProgram.status === "active" || priorProgram.status === "archived")
  )

  const trackContext = await loadGenerateTrackContext(
    params.clientId,
    progressionTracks,
    canContinue ? priorProgram!.id : null
  )

  let draftProgram = null
  if (draftId) {
    draftProgram = await getTrainingProgramById(user.id, draftId)
    if (draftProgram?.status !== "draft") {
      draftProgram = null
    }
  }

  const exerciseNames = Object.fromEntries(
    exercises.map((exercise) => [exercise.id, exercise.name])
  )

  return {
    client,
    prefs,
    priorProgramId: canContinue ? priorProgram!.id : null,
    canContinue,
    defaultMode,
    draftProgramId: draftProgram?.id ?? null,
    draft: (draftProgram?.draftPayload as ProgramDraftPayload | null) ?? null,
    exerciseNames,
    progressionTracks,
    memberTrackLevels: trackContext.memberTrackLevels,
    priorTrackIds: trackContext.priorTrackIds,
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const formData = await request.formData()
  const intent = formData.get("intent")?.toString()

  if (intent === "discard-draft") {
    const programId = formData.get("programId")?.toString()
    if (programId) {
      const program = await getTrainingProgramById(user.id, programId)
      if (program?.status === "draft") {
        await archiveTrainingProgram(programId)
      }
    }
    throw redirect(
      `/dashboard/coach/client/${params.clientId}/training/generate`
    )
  }

  if (intent === "commit-program") {
    const programId = formData.get("programId")?.toString()

    if (!programId) {
      return { formError: "Missing program id." } satisfies ActionData
    }

    const program = await getTrainingProgramById(user.id, programId)
    if (!program) {
      return { formError: "Program not found." } satisfies ActionData
    }

    const result = await commitTrainingProgram({
      coachId: user.id,
      memberId: params.clientId,
      programId,
      priorProgramId: program.priorProgramId,
      timeZone: user.timeZone,
    })

    if (!result.ok) {
      return {
        formError: "Could not commit program. Try regenerating the draft.",
      } satisfies ActionData
    }

    throw redirect(
      `/dashboard/coach/client/${params.clientId}/training?span=4`
    )
  }

  if (intent === "generate-program") {
    const parsed = parseProgramQuestionnaire(formData)
    if (!parsed.success) {
      return {
        formError: "Check the questionnaire fields and try again.",
      } satisfies ActionData
    }

    const questionnaire = parsed.data
    const split = getSplitByKey(questionnaire.splitKey)
    if (!split || split.frequency !== questionnaire.frequency) {
      return {
        formError: "Selected split does not match the weekly frequency.",
      } satisfies ActionData
    }

    if (
      questionnaire.generationMode === "continue" &&
      !questionnaire.priorProgramId
    ) {
      return {
        formError: "Continue mode requires a prior program.",
      } satisfies ActionData
    }

    const [, exercises, tracks] = await Promise.all([
      upsertMemberTrainingPrefs(params.clientId, {
        frequency: questionnaire.frequency,
        sessionMinutes: questionnaire.sessionMinutes,
        splitKey: questionnaire.splitKey,
        sport: questionnaire.sport === "none" ? null : questionnaire.sport,
        recurrenceCadence: questionnaire.recurrenceCadence,
        weeklyCardioMinutes: questionnaire.weeklyCardioMinutes,
        experienceBand: questionnaire.experienceBand,
        preferredWeekdays: questionnaire.preferredWeekdays,
      }),
      getCoachExercises(user.id),
      listCoachProgressionTracks(user.id),
    ])

    const questionnaireWithLevels = await persistResolvedTrackLevels(
      params.clientId,
      questionnaire,
      tracks
    )

    const { programId } = await generateProgramDraft({
      coachId: user.id,
      memberId: params.clientId,
      questionnaire: questionnaireWithLevels,
      exercises,
      tracks,
    })

    throw redirect(
      `/dashboard/coach/client/${params.clientId}/training/generate?draft=${programId}`
    )
  }

  return { formError: "Unknown action." } satisfies ActionData
}

export default function CoachClientGenerateProgramPage() {
  const {
    client,
    prefs,
    priorProgramId,
    canContinue,
    defaultMode,
    draftProgramId,
    draft,
    exerciseNames,
    progressionTracks,
    memberTrackLevels,
    priorTrackIds,
  } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [searchParams] = useSearchParams()

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link
            to={`/dashboard/coach/client/${client.id}/training${
              searchParams.get("draft") ? "" : ""
            }`}
          >
            <ArrowLeftIcon />
            Back to training
          </Link>
        </Button>
      </div>

      <ProgramGenerateWizard
        clientId={client.id}
        clientName={client.name}
        prefs={prefs}
        priorProgramId={priorProgramId}
        canContinue={canContinue}
        defaultMode={defaultMode}
        draftProgramId={draftProgramId}
        draft={draft}
        formError={actionData?.formError}
        exerciseNames={exerciseNames}
        progressionTracks={progressionTracks}
        memberTrackLevels={memberTrackLevels}
        priorTrackIds={priorTrackIds}
      />
    </div>
  )
}
