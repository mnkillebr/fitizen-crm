import { useMemo, useState, type FormEvent } from "react"
import { Form, Link, useNavigate, useNavigation } from "react-router"

import { ProgramGenerateProgressTrace } from "~/components/training/program-generate-progress-trace"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"
import type { GenerateProgressStep } from "~/lib/program-generate-progress"
import {
  defaultSplitKeyForFrequency,
  defaultWeekdaysForFrequency,
  experienceBandLabels,
  experienceBandValues,
  programFrequencyValues,
  programRecurrenceCadenceValues,
  programSessionMinutesValues,
  programSportValues,
  recurrenceCadenceLabels,
  splitsForFrequency,
  sportLabels,
  weekdayLabels,
  type ProgramFrequency,
  type ProgramRecurrenceCadenceValue,
  type ProgramSport,
} from "~/lib/program-questionnaire"
import type { ProgramDraftPayload } from "../../../models/training-program.server"
import type { MemberTrainingPrefsSelect } from "../../../models/training-program.server"
import type { ProgressionTrackWithEntries } from "../../../models/progression-track.server"
import { exerciseMovementPatternLabels } from "~/lib/exercise-form"

type ProgramGenerateWizardProps = {
  clientId: string
  clientName: string
  prefs: MemberTrainingPrefsSelect | null
  priorProgramId: string | null
  canContinue: boolean
  draftProgramId?: string | null
  draft?: ProgramDraftPayload | null
  formError?: string | null
  defaultMode?: "fresh" | "continue"
  exerciseNames?: Record<string, string>
  progressionTracks?: ProgressionTrackWithEntries[]
  memberTrackLevels?: Record<string, number>
  priorTrackIds?: string[]
}

function todayIso() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function ProgramGenerateWizard({
  clientId,
  clientName,
  prefs,
  priorProgramId,
  canContinue,
  draftProgramId,
  draft,
  formError,
  defaultMode = "fresh",
  exerciseNames = {},
  progressionTracks = [],
  memberTrackLevels = {},
  priorTrackIds = [],
}: ProgramGenerateWizardProps) {
  const navigation = useNavigation()
  const navigate = useNavigate()
  const isSubmitting = navigation.state === "submitting"

  const initialFrequency = (prefs?.frequency ?? 3) as ProgramFrequency
  const [frequency, setFrequency] = useState<ProgramFrequency>(initialFrequency)
  const [splitKey, setSplitKey] = useState(
    prefs?.splitKey ?? defaultSplitKeyForFrequency(initialFrequency)
  )
  const [generationMode, setGenerationMode] = useState<"fresh" | "continue">(
    defaultMode === "continue" && canContinue ? "continue" : "fresh"
  )
  const [recurrenceCadence, setRecurrenceCadence] =
    useState<ProgramRecurrenceCadenceValue>(
      prefs?.recurrenceCadence ?? "biweekly"
    )
  const [isGenerating, setIsGenerating] = useState(false)
  const [progressSteps, setProgressSteps] = useState<GenerateProgressStep[]>([])
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [trackLevels, setTrackLevels] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {}
    for (const track of progressionTracks) {
      initial[track.id] = memberTrackLevels[track.id] ?? 0
    }
    return initial
  })

  const splitOptions = useMemo(
    () => splitsForFrequency(frequency),
    [frequency]
  )

  const preferredWeekdays =
    prefs?.preferredWeekdays?.length
      ? prefs.preferredWeekdays
      : defaultWeekdaysForFrequency(frequency)

  async function handleGenerateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)

    setIsGenerating(true)
    setGenerateError(null)
    setProgressSteps([])

    let streamError: string | null = null

    try {
      const response = await fetch(
        `/dashboard/coach/client/${clientId}/training/generate/stream`,
        {
          method: "POST",
          body: formData,
          credentials: "same-origin",
          headers: { Accept: "application/x-ndjson" },
        }
      )

      if (!response.ok || !response.body) {
        let message = "Failed to start program generation."
        try {
          const payload = (await response.json()) as { message?: string }
          if (payload.message) message = payload.message
        } catch {
          // keep default message
        }
        setGenerateError(message)
        setIsGenerating(false)
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let completedProgramId: string | null = null

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed) continue

          let event: unknown
          try {
            event = JSON.parse(trimmed)
          } catch {
            continue
          }

          if (
            typeof event !== "object" ||
            event === null ||
            !("type" in event)
          ) {
            continue
          }

          const typed = event as {
            type: string
            id?: string
            parentId?: string
            title?: string
            status?: GenerateProgressStep["status"]
            description?: string
            detail?: string
            programId?: string
            message?: string
          }

          if (typed.type === "step" && typed.id && typed.title && typed.status) {
            const nextStep: GenerateProgressStep = {
              type: "step",
              id: typed.id,
              parentId: typed.parentId,
              title: typed.title,
              status: typed.status,
              description: typed.description,
              detail: typed.detail,
            }
            setProgressSteps((current) => {
              const index = current.findIndex((step) => step.id === nextStep.id)
              if (index === -1) return [...current, nextStep]
              const copy = [...current]
              copy[index] = nextStep
              return copy
            })
          } else if (typed.type === "done" && typed.programId) {
            completedProgramId = typed.programId
          } else if (typed.type === "error") {
            streamError =
              typed.message ?? "Failed to generate the program draft."
            setGenerateError(streamError)
          }
        }
      }

      if (completedProgramId) {
        await navigate(
          `/dashboard/coach/client/${clientId}/training/generate?draft=${completedProgramId}`
        )
        return
      }

      setGenerateError(
        streamError ?? "Generation finished without a draft program."
      )
    } catch (error) {
      setGenerateError(
        error instanceof Error
          ? error.message
          : "Failed to generate the program draft."
      )
    } finally {
      setIsGenerating(false)
    }
  }

  if (draft && draftProgramId) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Review draft program
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {draft.sessions.length} sessions for {clientName}. Edit by
            regenerating, or commit to the training calendar.
          </p>
        </div>

        {formError ? (
          <p className="text-sm text-destructive">{formError}</p>
        ) : null}

        <div className="grid gap-3">
          {draft.sessions.map((session) => (
            <Card key={`${session.kind}-${session.weekIndex}-${session.dayIndex}-${session.workoutDate}`}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{session.title}</CardTitle>
                  <Badge variant="secondary">{session.workoutDate}</Badge>
                  <Badge variant="outline">{session.kind}</Badge>
                  {session.kind === "strength" ? (
                    <Badge variant="outline">{session.planeBias}</Badge>
                  ) : null}
                </div>
                <CardDescription>
                  {session.payload.blocks.length} blocks ·{" "}
                  {session.payload.blocks.reduce(
                    (n, b) => n + b.exercises.length,
                    0
                  )}{" "}
                  exercises
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                {session.payload.blocks.map((block) => (
                  <div key={`${block.orderIndex}-${block.name}`}>
                    <p className="font-medium text-foreground">
                      {block.name ?? `Block ${block.orderIndex + 1}`}
                      {block.rounds ? ` · ${block.rounds} rounds` : null}
                    </p>
                    <ul className="ml-4 list-disc">
                      {block.exercises.map((ex) => (
                        <li key={`${block.orderIndex}-${ex.orderIndex}-${ex.exerciseId}`}>
                          {exerciseNames[ex.exerciseId] ?? "Exercise"}
                          {ex.targetReps != null ? ` · ${ex.targetReps} reps` : null}
                          {ex.targetDurationSeconds != null
                            ? ` · ${ex.targetDurationSeconds}s`
                            : null}
                          {ex.tempo ? ` · ${ex.tempo}` : null}
                          {ex.targetRpe != null ? ` · RPE ${ex.targetRpe}` : null}
                          {ex.cues ? ` · ${ex.cues}` : null}
                        </li>
                      ))}
                      {block.exercises.length === 0 && block.blockType === "segment" ? (
                        <li>
                          {Math.round((block.targetDurationSeconds ?? 0) / 60)} min{" "}
                          {block.targetIntensity ?? "Zone 2"}
                        </li>
                      ) : null}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Form method="post">
            <input type="hidden" name="intent" value="commit-program" />
            <input type="hidden" name="programId" value={draftProgramId} />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Committing…" : "Commit to training calendar"}
            </Button>
          </Form>
          <Form method="post">
            <input type="hidden" name="intent" value="discard-draft" />
            <input type="hidden" name="programId" value={draftProgramId} />
            <Button type="submit" variant="outline" disabled={isSubmitting}>
              Discard draft
            </Button>
          </Form>
          <Button variant="ghost" asChild>
            <Link to={`/dashboard/coach/client/${clientId}/training`}>
              Back to planner
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  if (isGenerating || progressSteps.length > 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Generating program
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Building the blueprint and choosing exercises for {clientName}.
          </p>
        </div>

        <ProgramGenerateProgressTrace
          steps={
            progressSteps.length > 0
              ? progressSteps
              : [
                  {
                    type: "step",
                    id: "starting",
                    title: "Starting generation",
                    status: "running",
                  },
                ]
          }
          errorMessage={generateError}
        />

        {generateError && !isGenerating ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                setProgressSteps([])
                setGenerateError(null)
              }}
            >
              Back to questionnaire
            </Button>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Generate 4-week program
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Answer a few questions and we will draft prep, power, strength, and
          weekly cardio for {clientName}.
        </p>
      </div>

      {formError ? (
        <p className="text-sm text-destructive">{formError}</p>
      ) : null}

      <Form
        method="post"
        className="space-y-6"
        onSubmit={handleGenerateSubmit}
      >
        <input type="hidden" name="intent" value="generate-program" />
        {priorProgramId ? (
          <input type="hidden" name="priorProgramId" value={priorProgramId} />
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Generation mode</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-start gap-2 rounded-md border p-3">
              <input
                type="radio"
                name="generationMode"
                value="fresh"
                checked={generationMode === "fresh"}
                onChange={() => setGenerationMode("fresh")}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium">Fresh program</span>
                <span className="text-xs text-muted-foreground">
                  New 4-week block from the questionnaire.
                </span>
              </span>
            </label>
            <label
              className={`flex items-start gap-2 rounded-md border p-3 ${
                canContinue ? "" : "opacity-50"
              }`}
            >
              <input
                type="radio"
                name="generationMode"
                value="continue"
                checked={generationMode === "continue"}
                disabled={!canContinue}
                onChange={() => setGenerationMode("continue")}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium">
                  Continue next 4 weeks
                </span>
                <span className="text-xs text-muted-foreground">
                  {canContinue
                    ? "Keep split and themes. Choose which tracks progress to the next rung."
                    : "Available after a prior program exists."}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Training setup</CardTitle>
            <CardDescription>
              Frequency, session length, split, and start date.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Weekly frequency</Label>
              <input type="hidden" name="frequency" value={frequency} />
              <Select
                value={String(frequency)}
                onValueChange={(value) => {
                  if (!value) return
                  const next = Number(value) as ProgramFrequency
                  setFrequency(next)
                  const options = splitsForFrequency(next)
                  if (!options.some((s) => s.key === splitKey)) {
                    setSplitKey(options[0]?.key ?? splitKey)
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Days per week</SelectLabel>
                    {programFrequencyValues.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value}× / week
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Session length</Label>
              <Select
                name="sessionMinutes"
                defaultValue={String(prefs?.sessionMinutes ?? 60)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Minutes</SelectLabel>
                    {programSessionMinutesValues.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value} minutes
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Split</Label>
              <input type="hidden" name="splitKey" value={splitKey} />
              <Select
                value={splitKey}
                onValueChange={(value) => {
                  if (value) setSplitKey(value)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Workout split</SelectLabel>
                    {splitOptions.map((split) => (
                      <SelectItem key={split.key} value={split.key}>
                        {split.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="startDate">Start date</Label>
              <Input
                id="startDate"
                name="startDate"
                type="date"
                defaultValue={todayIso()}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Experience band</Label>
              <Select
                name="experienceBand"
                defaultValue={prefs?.experienceBand ?? "intermediate"}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Experience</SelectLabel>
                    {experienceBandValues.map((value) => (
                      <SelectItem key={value} value={value}>
                        {experienceBandLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Preferred training days</Label>
              <div className="flex flex-wrap gap-3">
                {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                  <label key={day} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      name="preferredWeekdays"
                      value={day}
                      defaultChecked={preferredWeekdays.includes(day)}
                      className="size-4 rounded border"
                    />
                    {weekdayLabels[day]}
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tailoring</CardTitle>
            <CardDescription>
              Recurrence locks matching week/day exercises so progress is easier
              to see across the block.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Sport</Label>
              <Select
                name="sport"
                defaultValue={(prefs?.sport as ProgramSport) || "none"}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Sport</SelectLabel>
                    {programSportValues.map((value) => (
                      <SelectItem key={value} value={value}>
                        {sportLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Exercise recurrence</Label>
              <input
                type="hidden"
                name="recurrenceCadence"
                value={recurrenceCadence}
              />
              <Select
                value={recurrenceCadence}
                onValueChange={(value) => {
                  if (value === "weekly" || value === "biweekly") {
                    setRecurrenceCadence(value)
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Cadence</SelectLabel>
                    {programRecurrenceCadenceValues.map((value) => (
                      <SelectItem key={value} value={value}>
                        {recurrenceCadenceLabels[value]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="weeklyCardioMinutes">
                Weekly cardio minutes
              </Label>
              <Input
                id="weeklyCardioMinutes"
                name="weeklyCardioMinutes"
                type="number"
                min={0}
                max={300}
                defaultValue={prefs?.weeklyCardioMinutes ?? 60}
              />
            </div>
          </CardContent>
        </Card>

        {progressionTracks.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Preferred progression tracks (optional)
              </CardTitle>
              <CardDescription>
                Selected ladders reallocate volume in their movement family.
                One press slot stays complementary when a session has three or
                more presses. Unselected slots still fill by pattern and the
                client&apos;s current rung.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {progressionTracks.map((track) => (
                  <label
                    key={track.id}
                    className="flex cursor-pointer items-start gap-2 rounded-md border border-border/70 px-3 py-2 text-sm hover:bg-muted/40"
                  >
                    <input
                      type="checkbox"
                      name="preferredTrackIds"
                      value={track.id}
                      className="mt-0.5 size-4 rounded border-input accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {track.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {exerciseMovementPatternLabels[track.movementPattern]}
                        {!track.isSystem ? " · Custom" : ""}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {generationMode === "continue" && priorTrackIds.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Progress tracks</CardTitle>
              <CardDescription>
                Check a track to move the client up one rung for this block.
                Unchecked tracks stay on their current rung.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {progressionTracks
                .filter((track) => priorTrackIds.includes(track.id))
                .map((track) => {
                  const current = trackLevels[track.id] ?? 0
                  const currentEntry =
                    track.entries.find((entry) => entry.level === current) ??
                    track.entries.find((entry) => entry.level === 0)
                  return (
                    <label
                      key={track.id}
                      className="flex cursor-pointer items-start gap-2 rounded-md border border-border/70 px-3 py-2 text-sm hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        name="progressTrackIds"
                        value={track.id}
                        className="mt-0.5 size-4 rounded border-input accent-primary"
                        onChange={(event) => {
                          const higher = track.entries
                            .map((entry) => entry.level)
                            .filter((level) => level > current)
                            .sort((a, b) => a - b)
                          if (event.target.checked && higher[0] != null) {
                            setTrackLevels((prev) => ({
                              ...prev,
                              [track.id]: higher[0],
                            }))
                          } else if (!event.target.checked) {
                            setTrackLevels((prev) => ({
                              ...prev,
                              [track.id]: memberTrackLevels[track.id] ?? 0,
                            }))
                          }
                        }}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {track.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Current: {currentEntry?.exerciseName ?? `level ${current}`}
                        </span>
                      </span>
                    </label>
                  )
                })}
            </CardContent>
          </Card>
        ) : null}

        {progressionTracks.length > 0 ? (
          <details className="rounded-lg border border-border/70 p-4">
            <summary className="cursor-pointer text-sm font-medium">
              Advanced: set current rung for each track
            </summary>
            <p className="mt-2 text-xs text-muted-foreground">
              Unmodified tracks stay at baseline unless a saved level already
              exists for this client.
            </p>
            <div className="mt-4 grid max-h-72 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {progressionTracks.map((track) => (
                <label key={track.id} className="space-y-1 text-sm">
                  <span className="block truncate font-medium">{track.name}</span>
                  <select
                    name={`trackLevel:${track.id}`}
                    value={String(trackLevels[track.id] ?? 0)}
                    onChange={(event) => {
                      const next = Number(event.target.value)
                      setTrackLevels((prev) => ({
                        ...prev,
                        [track.id]: Number.isFinite(next) ? next : 0,
                      }))
                    }}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                  >
                    {track.entries.map((entry) => (
                      <option key={entry.id} value={entry.level}>
                        {entry.level === 0
                          ? `Baseline · ${entry.exerciseName}`
                          : `${entry.level > 0 ? "+" : ""}${entry.level} · ${entry.exerciseName}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSubmitting || isGenerating}>
            {isGenerating ? "Generating…" : "Generate draft"}
          </Button>
          <Button type="button" variant="ghost" asChild>
            <Link to={`/dashboard/coach/client/${clientId}/training`}>
              Cancel
            </Link>
          </Button>
        </div>
      </Form>
    </div>
  )
}
