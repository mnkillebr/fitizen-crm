import { PlusIcon } from "@phosphor-icons/react"

import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"

type CalendarAddMenuProps = {
  onAddSession: () => void
  onAddAvailability: () => void
  onAddBlockedTime: () => void
}

export function CalendarAddMenu({
  onAddSession,
  onAddAvailability,
  onAddBlockedTime,
}: CalendarAddMenuProps) {
  return (
    <>
      <div className="hidden sm:block">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button">
              <PlusIcon className="size-4" />
              Add
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onAddSession}>Add session</DropdownMenuItem>
            <DropdownMenuItem onClick={onAddAvailability}>
              Add availability
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onAddBlockedTime}>
              Add blocked time
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="sm:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              className="fixed right-4 bottom-24 z-40 size-12 rounded-full shadow-lg"
              aria-label="Add"
            >
              <PlusIcon className="size-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top">
            <DropdownMenuItem onClick={onAddSession}>Add session</DropdownMenuItem>
            <DropdownMenuItem onClick={onAddAvailability}>
              Add availability
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onAddBlockedTime}>
              Add blocked time
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}
