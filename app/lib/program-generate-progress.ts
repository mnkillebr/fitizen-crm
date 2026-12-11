export type GenerateStepStatus = "running" | "done" | "error" | "pending"

export type GenerateProgressStep = {
  type: "step"
  id: string
  parentId?: string
  title: string
  status: GenerateStepStatus
  description?: string
  detail?: string
}

export type GenerateProgressDone = {
  type: "done"
  programId: string
}

export type GenerateProgressError = {
  type: "error"
  message: string
}

export type GenerateProgressEvent =
  | GenerateProgressStep
  | GenerateProgressDone
  | GenerateProgressError

export type GenerateProgressHandler = (
  event: GenerateProgressEvent
) => void | Promise<void>
