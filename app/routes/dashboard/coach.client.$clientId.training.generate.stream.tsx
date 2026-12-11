import type { Route } from "./+types/coach.client.$clientId.training.generate.stream"

import { requireApprovedCoach } from "~/lib/auth.server"
import type { GenerateProgressEvent } from "~/lib/program-generate-progress"
import { generateProgramDraft } from "~/lib/program-generate.server"
import {
  getSplitByKey,
  parseProgramQuestionnaire,
} from "~/lib/program-questionnaire"
import { getCoachClientById } from "../../../models/client.server"
import { getCoachExercises } from "../../../models/exercise.server"
import { upsertMemberTrainingPrefs } from "../../../models/training-program.server"

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const formData = await request.formData()
  const parsed = parseProgramQuestionnaire(formData)

  if (!parsed.success) {
    return Response.json(
      { type: "error", message: "Check the questionnaire fields and try again." },
      { status: 400 }
    )
  }

  const questionnaire = parsed.data
  const split = getSplitByKey(questionnaire.splitKey)
  if (!split || split.frequency !== questionnaire.frequency) {
    return Response.json(
      {
        type: "error",
        message: "Selected split does not match the weekly frequency.",
      },
      { status: 400 }
    )
  }

  if (
    questionnaire.generationMode === "continue" &&
    !questionnaire.priorProgramId
  ) {
    return Response.json(
      { type: "error", message: "Continue mode requires a prior program." },
      { status: 400 }
    )
  }

  await upsertMemberTrainingPrefs(params.clientId, {
    frequency: questionnaire.frequency,
    sessionMinutes: questionnaire.sessionMinutes,
    splitKey: questionnaire.splitKey,
    sport: questionnaire.sport === "none" ? null : questionnaire.sport,
    emphasisMuscleGroup: questionnaire.emphasisMuscleGroup ?? null,
    weeklyCardioMinutes: questionnaire.weeklyCardioMinutes,
    experienceBand: questionnaire.experienceBand,
    preferredWeekdays: questionnaire.preferredWeekdays,
  })

  const exercises = await getCoachExercises(user.id)
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: GenerateProgressEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      }

      try {
        const { programId } = await generateProgramDraft({
          coachId: user.id,
          memberId: params.clientId,
          questionnaire,
          exercises,
          onProgress: send,
        })
        send({ type: "done", programId })
      } catch (error) {
        send({
          type: "error",
          message:
            error instanceof Error
              ? error.message
              : "Failed to generate the program draft.",
        })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
