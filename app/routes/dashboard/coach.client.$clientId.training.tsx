import { ArrowLeftIcon } from "@phosphor-icons/react"
import {
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useSearchParams,
} from "react-router"
import { useEffect, useState } from "react"

import type { Route } from "./+types/coach.client.$clientId.training"
import { TrainingWeekPlanner } from "~/components/training/training-week-planner"
import { Button } from "~/components/ui/button"
import { requireApprovedCoach } from "~/lib/auth.server"
import {
  getTrainingRangeBounds,
  parseTrainingAnchor,
  parseTrainingSpan,
} from "~/lib/training-week"
import { getCoachClientById } from "../../../models/client.server"
import { getLatestTrainingProgram } from "../../../models/training-program.server"
import {
  assignTemplateToClient,
  getCoachWorkoutTemplates,
} from "../../../models/workout-template.server"
import { getTrainingWorkoutsForClientInRange } from "../../../models/workout.server"

type ActionData = {
  assignError?: string
} | null

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireApprovedCoach(request)
  const client = await getCoachClientById(user.id, params.clientId)

  if (!client) {
    throw new Response("Client not found", { status: 404 })
  }

  const searchParams = new URL(request.url).searchParams
  const span = parseTrainingSpan(searchParams.get("span"))
  const anchor = parseTrainingAnchor(searchParams.get("anchor"))
  const { start, end, endDate, days } = getTrainingRangeBounds(anchor, span)

  const [workouts, templates, priorProgram] = await Promise.all([
    getTrainingWorkoutsForClientInRange(
      user.id,
      params.clientId,
      start,
      end
    ),
    getCoachWorkoutTemplates(user.id),
    getLatestTrainingProgram(user.id, params.clientId, [
      "active",
      "archived",
    ]),
  ])

  return {
    client,
    span,
    anchor,
    endDate,
    days,
    workouts,
    templates,
    canContinue: Boolean(priorProgram),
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

  if (intent === "assign-workout") {
    const templateId = formData.get("templateId")?.toString()
    const workoutDateRaw = formData.get("workoutDate")?.toString()

    if (!templateId || !workoutDateRaw) {
      return {
        assignError: "Template and workout date are required.",
      } satisfies ActionData
    }

    const workoutDate = new Date(`${workoutDateRaw}T12:00:00`)
    if (Number.isNaN(workoutDate.getTime())) {
      return { assignError: "Enter a valid workout date." } satisfies ActionData
    }

    const result = await assignTemplateToClient(
      user.id,
      templateId,
      params.clientId,
      workoutDate
    )

    if (!result.ok) {
      if (result.reason === "client_not_found") {
        return {
          assignError: "Selected client was not found on your roster.",
        } satisfies ActionData
      }
      return { assignError: "Workout template not found." } satisfies ActionData
    }

    const url = new URL(request.url)
    throw redirect(
      `/dashboard/coach/client/${params.clientId}/training${url.search}`
    )
  }

  return null
}

export default function CoachClientTrainingPage() {
  const {
    client,
    span,
    anchor,
    endDate,
    days,
    workouts,
    templates,
    canContinue,
  } = useLoaderData<typeof loader>()
  const actionData = useActionData<typeof action>()
  const [searchParams] = useSearchParams()
  const [assignError, setAssignError] = useState<string | null>(null)

  useEffect(() => {
    setAssignError(actionData?.assignError ?? null)
  }, [actionData])

  useEffect(() => {
    // Clear sticky error when navigating weeks/spans.
    setAssignError(null)
  }, [searchParams])

  return (
    <div className="space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4" asChild>
          <Link to={`/dashboard/coach/client/${client.id}`}>
            <ArrowLeftIcon />
            Back to {client.name}
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Training</h1>
            <p className="mt-2 text-muted-foreground">
              Sessions and assigned workouts for {client.name}. Switch week spans
              to plan ahead or review past completed and missed items.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link
                to={`/dashboard/coach/client/${client.id}/training/generate`}
              >
                Generate 4-week program
              </Link>
            </Button>
            {canContinue ? (
              <Button variant="outline" asChild>
                <Link
                  to={`/dashboard/coach/client/${client.id}/training/generate?mode=continue`}
                >
                  Continue next 4 weeks
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <TrainingWeekPlanner
        mode="coach"
        anchor={anchor}
        endDate={endDate}
        span={span}
        days={days}
        workouts={workouts}
        templates={templates}
        assignError={assignError}
        getWorkoutHref={(workout) =>
          workout.status === "completed" && workout.completedLogId
            ? `/dashboard/coach/client/${client.id}/workout-log/${workout.completedLogId}`
            : `/dashboard/coach/client/${client.id}/workout/${workout.id}/log`
        }
      />
    </div>
  )
}
