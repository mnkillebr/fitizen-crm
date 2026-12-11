import { useMemo, useState } from "react"
import {
  BarbellIcon,
  BlueprintIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  FloppyDiskIcon,
  SparkleIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "~/components/ui/trace"
import type {
  GenerateProgressStep,
  GenerateStepStatus,
} from "~/lib/program-generate-progress"

type ProgramGenerateProgressTraceProps = {
  steps: GenerateProgressStep[]
  errorMessage?: string | null
}

function lineStatus(
  status: GenerateStepStatus
): "running" | "error" | "pending" | undefined {
  if (status === "done") return undefined
  return status
}

function StepIcon({ step }: { step: GenerateProgressStep }) {
  if (step.status === "error") {
    return <WarningCircleIcon className="text-destructive" />
  }
  if (step.status === "running") {
    return <CircleNotchIcon className="animate-spin" />
  }
  if (step.id === "blueprint") return <BlueprintIcon />
  if (step.id === "save") return <FloppyDiskIcon />
  if (step.id === "select" || step.id.startsWith("session-")) {
    return <BarbellIcon />
  }
  if (step.description === "LLM" || step.title.includes("LLM")) {
    return <SparkleIcon />
  }
  if (step.status === "done") return <CheckCircleIcon />
  return <CircleNotchIcon />
}

function TraceStepRow({
  step,
  childrenByParent,
}: {
  step: GenerateProgressStep
  childrenByParent: Map<string, GenerateProgressStep[]>
}) {
  const running = step.status === "running"
  const [open, setOpen] = useState<boolean>()
  const childSteps = childrenByParent.get(step.id) ?? []
  const hasChildren = childSteps.length > 0
  const hasDetail = Boolean(step.detail)

  if (!hasChildren && !hasDetail) {
    return (
      <TraceLine status={lineStatus(step.status)}>
        <TraceIcon>
          <StepIcon step={step} />
        </TraceIcon>
        <TraceTitle>{step.title}</TraceTitle>
        {step.description ? (
          <TraceDescription>{step.description}</TraceDescription>
        ) : null}
      </TraceLine>
    )
  }

  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={lineStatus(step.status)}>
          <TraceIcon>
            <StepIcon step={step} />
          </TraceIcon>
          <TraceTitle>{step.title}</TraceTitle>
          {step.description ? (
            <TraceDescription>{step.description}</TraceDescription>
          ) : null}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        {step.detail ? (
          <p className="mb-2 text-xs text-foreground">{step.detail}</p>
        ) : null}
        {hasChildren ? (
          <Trace>
            {childSteps.map((child) => (
              <TraceStepRow
                key={child.id}
                step={child}
                childrenByParent={childrenByParent}
              />
            ))}
          </Trace>
        ) : null}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

export function ProgramGenerateProgressTrace({
  steps,
  errorMessage,
}: ProgramGenerateProgressTraceProps) {
  const { roots, childrenByParent } = useMemo(() => {
    const byParent = new Map<string, GenerateProgressStep[]>()
    const rootSteps: GenerateProgressStep[] = []

    for (const step of steps) {
      if (step.parentId) {
        const list = byParent.get(step.parentId) ?? []
        list.push(step)
        byParent.set(step.parentId, list)
      } else {
        rootSteps.push(step)
      }
    }

    return { roots: rootSteps, childrenByParent: byParent }
  }, [steps])

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <div>
        <p className="text-sm font-medium">Generating program</p>
        <p className="text-xs text-muted-foreground">
          Live progress while the blueprint and LLM picks fill in.
        </p>
      </div>

      <Trace>
        {roots.map((step) => (
          <TraceStepRow
            key={step.id}
            step={step}
            childrenByParent={childrenByParent}
          />
        ))}

        {errorMessage ? (
          <TraceLine status="error">
            <TraceIcon>
              <WarningCircleIcon className="text-destructive" />
            </TraceIcon>
            <TraceTitle>Failed to generate program</TraceTitle>
            <TraceDescription>{errorMessage}</TraceDescription>
          </TraceLine>
        ) : null}
      </Trace>
    </div>
  )
}
