import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from "@phosphor-icons/react"
import { useMemo, useState } from "react"

import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Textarea } from "~/components/ui/textarea"
import {
  exerciseMovementPatternLabels,
  exerciseMovementPatternValues,
  type ExerciseMovementPattern,
} from "~/lib/exercise-form"
import {
  experienceBandLabels,
  experienceBandValues,
} from "~/lib/program-questionnaire"
import {
  formatProgressionLevel,
  PROGRESSION_LEVEL_STEP,
  type ProgressionTrackFormFieldErrors,
} from "~/lib/progression-track-form"
import type { TrainingExperienceBandValue } from "../../db/schema"
import type { CatalogExerciseOption } from "../../models/progression-track.server"

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"

type ProgressionTrackFormDefaults = {
  name?: string
  movementPattern?: ExerciseMovementPattern
  minExperienceBand?: TrainingExperienceBandValue
  description?: string | null
  exerciseIds?: string[]
  baselineExerciseId?: string
}

type ProgressionTrackFormFieldsProps = {
  catalogExercises: CatalogExerciseOption[]
  defaultValues?: ProgressionTrackFormDefaults
  fieldErrors?: ProgressionTrackFormFieldErrors
}

export function ProgressionTrackFormFields({
  catalogExercises,
  defaultValues,
  fieldErrors,
}: ProgressionTrackFormFieldsProps) {
  const [movementPattern, setMovementPattern] = useState<ExerciseMovementPattern>(
    defaultValues?.movementPattern ?? "horizontal_press"
  )
  const [selectedIds, setSelectedIds] = useState<string[]>(
    defaultValues?.exerciseIds ?? []
  )
  const [baselineId, setBaselineId] = useState<string>(
    defaultValues?.baselineExerciseId ?? defaultValues?.exerciseIds?.[0] ?? ""
  )
  const [pickerValue, setPickerValue] = useState<string>("")
  const [filterByPattern, setFilterByPattern] = useState<boolean>(true)

  const exerciseById = useMemo(
    () => new Map(catalogExercises.map((e) => [e.id, e])),
    [catalogExercises]
  )

  const availableExercises = useMemo(() => {
    const selectedSet = new Set(selectedIds)
    return catalogExercises.filter((e) => {
      if (selectedSet.has(e.id)) return false
      if (filterByPattern && e.movementPattern !== movementPattern) return false
      return true
    })
  }, [catalogExercises, selectedIds, filterByPattern, movementPattern])

  const effectiveBaselineId = selectedIds.includes(baselineId)
    ? baselineId
    : (selectedIds[0] ?? "")

  const baselineIndex = Math.max(0, selectedIds.indexOf(effectiveBaselineId))

  function handleAddExercise() {
    if (!pickerValue || selectedIds.includes(pickerValue)) return
    const next = [...selectedIds, pickerValue]
    setSelectedIds(next)
    if (!effectiveBaselineId) {
      setBaselineId(pickerValue)
    }
    setPickerValue("")
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= selectedIds.length) return
    const next = [...selectedIds]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setSelectedIds(next)
  }

  function handleRemove(exerciseId: string) {
    const next = selectedIds.filter((id) => id !== exerciseId)
    setSelectedIds(next)
    if (baselineId === exerciseId) {
      setBaselineId(next[0] ?? "")
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="name">Track name</Label>
          <Input
            id="name"
            name="name"
            required
            placeholder="e.g. Incline Push Up Ladder"
            defaultValue={defaultValues?.name ?? ""}
            aria-invalid={Boolean(fieldErrors?.name)}
          />
          {fieldErrors?.name ? (
            <p className="text-sm text-destructive">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="movementPattern">Movement pattern</Label>
          <select
            id="movementPattern"
            name="movementPattern"
            value={movementPattern}
            onChange={(e) => {
              setMovementPattern(e.target.value as ExerciseMovementPattern)
              setPickerValue("")
            }}
            className={selectClassName}
            aria-invalid={Boolean(fieldErrors?.movementPattern)}
          >
            {exerciseMovementPatternValues.map((pattern) => (
              <option key={pattern} value={pattern}>
                {exerciseMovementPatternLabels[pattern]}
              </option>
            ))}
          </select>
          {fieldErrors?.movementPattern ? (
            <p className="text-sm text-destructive">
              {fieldErrors.movementPattern}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="minExperienceBand">Minimum experience</Label>
          <select
            id="minExperienceBand"
            name="minExperienceBand"
            defaultValue={defaultValues?.minExperienceBand ?? "beginner"}
            className={selectClassName}
            aria-invalid={Boolean(fieldErrors?.minExperienceBand)}
          >
            {experienceBandValues.map((band) => (
              <option key={band} value={band}>
                {experienceBandLabels[band]}
              </option>
            ))}
          </select>
          {fieldErrors?.minExperienceBand ? (
            <p className="text-sm text-destructive">
              {fieldErrors.minExperienceBand}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          placeholder="Notes on when to use this progression ladder..."
          defaultValue={defaultValues?.description ?? ""}
          aria-invalid={Boolean(fieldErrors?.description)}
        />
        {fieldErrors?.description ? (
          <p className="text-sm text-destructive">{fieldErrors.description}</p>
        ) : null}
      </div>

      <div className="space-y-3 rounded-lg border border-border/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium">Exercise ladder</h3>
            <p className="text-xs text-muted-foreground">
              Order exercises from easiest to hardest. Mark one as the baseline
              (level 0); others step by 10.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={filterByPattern}
              onChange={(e) => {
                setFilterByPattern(e.target.checked)
                setPickerValue("")
              }}
              className="size-3.5 rounded border-input accent-primary"
            />
            Filter by selected movement pattern
          </label>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            aria-label="Add exercise to track"
            value={pickerValue}
            onChange={(e) => setPickerValue(e.target.value)}
            className={selectClassName}
          >
            <option value="">
              {availableExercises.length === 0
                ? "No more matching exercises"
                : "Select an exercise to add..."}
            </option>
            {availableExercises.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name}
                {!filterByPattern
                  ? ` (${exerciseMovementPatternLabels[exercise.movementPattern]})`
                  : ""}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddExercise}
            disabled={!pickerValue}
            className="shrink-0"
          >
            <PlusIcon />
            Add rung
          </Button>
        </div>

        {fieldErrors?.exerciseIds ? (
          <p className="text-sm text-destructive">{fieldErrors.exerciseIds}</p>
        ) : null}
        {fieldErrors?.baselineExerciseId ? (
          <p className="text-sm text-destructive">
            {fieldErrors.baselineExerciseId}
          </p>
        ) : null}

        {selectedIds.length === 0 ? (
          <p className="rounded-md border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
            No exercises added yet. Add at least one exercise to build your
            ladder.
          </p>
        ) : (
          <ol className="space-y-2">
            {selectedIds.map((exerciseId, index) => {
              const exercise = exerciseById.get(exerciseId)
              const level = (index - baselineIndex) * PROGRESSION_LEVEL_STEP
              const isBaseline = exerciseId === effectiveBaselineId

              return (
                <li
                  key={exerciseId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/20 px-3 py-2"
                >
                  <input type="hidden" name="exerciseId" value={exerciseId} />
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Badge
                      variant={isBaseline ? "default" : "secondary"}
                      className="w-12 justify-center font-mono text-xs"
                    >
                      {formatProgressionLevel(level)}
                    </Badge>
                    <span className="truncate text-sm font-medium">
                      {exercise?.name ?? "Unknown exercise"}
                    </span>
                    {isBaseline ? (
                      <Badge variant="outline" className="text-xs">
                        Baseline
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1">
                    {!isBaseline ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setBaselineId(exerciseId)}
                        title="Set as baseline (level 0)"
                      >
                        <StarIcon className="size-4" />
                        <span className="sr-only sm:not-sr-only">
                          Set baseline
                        </span>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleMove(index, -1)}
                      disabled={index === 0}
                      aria-label="Move easier"
                      title="Move easier"
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleMove(index, 1)}
                      disabled={index === selectedIds.length - 1}
                      aria-label="Move harder"
                      title="Move harder"
                    >
                      <ArrowDownIcon />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemove(exerciseId)}
                      aria-label="Remove exercise"
                      title="Remove exercise"
                    >
                      <TrashIcon />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ol>
        )}

        <input
          type="hidden"
          name="baselineExerciseId"
          value={effectiveBaselineId}
        />
      </div>
    </div>
  )
}
