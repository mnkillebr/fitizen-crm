import { Form } from "react-router"

import { Button } from "~/components/ui/button"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { workoutStyleLabels } from "~/lib/workout-builder"
import type { WorkoutTemplateSelect } from "../../../models/workout-template.server"

type AssignWorkoutSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  dateLabel: string
  workoutDate: string
  templates: WorkoutTemplateSelect[]
  formError?: string | null
}

export function AssignWorkoutSheet({
  open,
  onOpenChange,
  dateLabel,
  workoutDate,
  templates,
  formError,
}: AssignWorkoutSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Assign workout</SheetTitle>
          <SheetDescription>
            Choose a template to assign for {dateLabel}.
          </SheetDescription>
        </SheetHeader>

        <Form method="post" className="flex flex-1 flex-col gap-4 px-6 pb-2">
          <input type="hidden" name="intent" value="assign-workout" />
          <input type="hidden" name="workoutDate" value={workoutDate} />

          <div className="space-y-1.5">
            <Label htmlFor="training-template">Template</Label>
            <Select name="templateId" required>
              <SelectTrigger id="training-template" className="w-full">
                <SelectValue placeholder="Select a workout template" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Templates</SelectLabel>
                  {templates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.title ?? "Untitled"} ·{" "}
                      {workoutStyleLabels[template.style]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {formError ? (
            <p className="text-sm text-destructive">{formError}</p>
          ) : null}

          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Create a workout template first, then assign it here.
            </p>
          ) : null}

          <SheetFooter className="px-0">
            <Button type="submit" disabled={templates.length === 0}>
              Assign workout
            </Button>
          </SheetFooter>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
