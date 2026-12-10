import type { ExerciseSelect } from "../../models/exercise.server"
import {
  exerciseEquipmentLabels,
  exerciseEquipmentValues,
  exerciseMovementPatternLabels,
  exerciseMovementPatternValues,
  exerciseMovementRoleLabels,
  exerciseMovementRoleValues,
  exerciseMuscleGroupLabels,
  exerciseMuscleGroupValues,
  exercisePlaneOfMotionLabels,
  exercisePlaneOfMotionValues,
  exerciseSupportLabels,
  exerciseSupportValues,
  type ExerciseFormFieldErrors,
} from "~/lib/exercise-form"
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
import { cn } from "~/lib/utils"
import { Textarea } from "~/components/ui/textarea"

type ExerciseFormFieldsProps = {
  defaultValues?: Partial<
    Pick<
      ExerciseSelect,
      | "name"
      | "description"
      | "videoUrl"
      | "planeOfMotion"
      | "support"
      | "equipment"
      | "muscleGroup"
      | "movementRole"
      | "movementPattern"
      | "isBaseline"
      | "tags"
    >
  >
  fieldErrors?: ExerciseFormFieldErrors
}

export function ExerciseFormFields({
  defaultValues,
  fieldErrors,
}: ExerciseFormFieldsProps) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={defaultValues?.name ?? ""}
          placeholder="Barbell bench press"
          required
          aria-invalid={fieldErrors?.name ? true : undefined}
        />
        {fieldErrors?.name ? (
          <p className="text-xs text-destructive">{fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">

        <div className="space-y-2">
          <Label htmlFor="muscleGroup">Muscle group</Label>
          <Select
            name="muscleGroup"
            defaultValue={defaultValues?.muscleGroup ?? ""}
            required
            aria-invalid={fieldErrors?.muscleGroup ? true : undefined}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select muscle group" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select muscle group</SelectLabel>
                {exerciseMuscleGroupValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exerciseMuscleGroupLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.muscleGroup ? (
            <p className="text-xs text-destructive">{fieldErrors.muscleGroup}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="planeOfMotion">Plane of motion</Label>
          <Select
            name="planeOfMotion"
            defaultValue={defaultValues?.planeOfMotion ?? ""}
            required
            aria-invalid={fieldErrors?.planeOfMotion ? true : undefined}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select plane" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select plane</SelectLabel>
                {exercisePlaneOfMotionValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exercisePlaneOfMotionLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.planeOfMotion ? (
            <p className="text-xs text-destructive">{fieldErrors.planeOfMotion}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="support">Support</Label>
          <Select
            name="support"
            defaultValue={defaultValues?.support ?? ""}
            required
            aria-invalid={fieldErrors?.support ? true : undefined}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select support" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select support</SelectLabel>
                {exerciseSupportValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exerciseSupportLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.support ? (
            <p className="text-xs text-destructive">{fieldErrors.support}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="equipment">Equipment</Label>
          <Select
            name="equipment"
            defaultValue={defaultValues?.equipment ?? ""}
            required
            aria-invalid={fieldErrors?.equipment ? true : undefined}
          >
            <SelectTrigger className="w-full mb-0">
              <SelectValue placeholder="Select equipment" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select equipment</SelectLabel>
                {exerciseEquipmentValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exerciseEquipmentLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.equipment ? (
            <p className="text-xs text-destructive">{fieldErrors.equipment}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="movementRole">Movement role</Label>
          <Select
            name="movementRole"
            defaultValue={defaultValues?.movementRole ?? "strength"}
            required
            aria-invalid={fieldErrors?.movementRole ? true : undefined}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select role</SelectLabel>
                {exerciseMovementRoleValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exerciseMovementRoleLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.movementRole ? (
            <p className="text-xs text-destructive">{fieldErrors.movementRole}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="movementPattern">Movement pattern</Label>
          <Select
            name="movementPattern"
            defaultValue={defaultValues?.movementPattern ?? "other"}
            required
            aria-invalid={fieldErrors?.movementPattern ? true : undefined}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select pattern" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Select pattern</SelectLabel>
                {exerciseMovementPatternValues.map((value) => (
                  <SelectItem key={value} value={value}>
                    {exerciseMovementPatternLabels[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {fieldErrors?.movementPattern ? (
            <p className="text-xs text-destructive">
              {fieldErrors.movementPattern}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="isBaseline"
          name="isBaseline"
          type="checkbox"
          value="true"
          defaultChecked={defaultValues?.isBaseline ?? false}
          className="size-4 rounded border border-input"
        />
        <Label htmlFor="isBaseline" className="font-normal">
          Baseline / entry-level progression
        </Label>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tags">Tags (optional)</Label>
        <Input
          id="tags"
          name="tags"
          defaultValue={(defaultValues?.tags ?? []).join(", ")}
          placeholder="golf, rotational, hip_mobility"
          aria-invalid={fieldErrors?.tags ? true : undefined}
        />
        {fieldErrors?.tags ? (
          <p className="text-xs text-destructive">{fieldErrors.tags}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Comma-separated labels used for sport and emphasis matching.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="videoUrl">Video URL (optional)</Label>
        <Input
          id="videoUrl"
          name="videoUrl"
          type="url"
          defaultValue={defaultValues?.videoUrl ?? ""}
          placeholder="https://www.youtube.com/watch?v=..."
          aria-invalid={fieldErrors?.videoUrl ? true : undefined}
        />
        {fieldErrors?.videoUrl ? (
          <p className="text-xs text-destructive">{fieldErrors.videoUrl}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Link to a demo or instructional video for this movement.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={defaultValues?.description ?? ""}
          placeholder="Setup, execution cues, or equipment notes..."
          className={cn(
            "w-full min-w-0 rounded-md border border-input bg-input/20 px-2 py-2 text-sm transition-colors outline-none",
            "placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
            "dark:bg-input/30"
          )}
        />
      </div>
    </>
  )
}
