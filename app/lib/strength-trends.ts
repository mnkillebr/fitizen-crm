import {
  calculateEstimatedOneRepMax,
  calculateVolumeDuration,
  calculateVolumeLifted,
  calculateWorkVolume,
  withChangePercent,
} from "~/lib/utils"
import type {
  ExerciseLogVolumePoint,
  LoggedExerciseOption,
} from "../../models/exercise.server"

export const TREND_CARD_COUNT = 3

export const STRENGTH_METRICS = ["volume", "duration", "e1rm", "work"] as const

export type StrengthMetric = (typeof STRENGTH_METRICS)[number]

export const DEFAULT_STRENGTH_METRICS: StrengthMetric[] = [
  "volume",
  "e1rm",
  "duration",
  "work",
]

export type StrengthTrendSelection = {
  exerciseId: string
  metric: StrengthMetric
}

/** JSON-safe chart config for loader → client (no ReactNode). */
export type StrengthChartConfig = Record<
  string,
  {
    label: string
    color: string
  }
>

export type StrengthTrendSeries = {
  dataKey: string
  type?: "natural" | "linear" | "step" | "monotone"
  strokeWidth?: number
  showDots?: boolean
}

export type StrengthTrendSetDetail = {
  label: string
  effort: string
  load: string
  usedForEstimate?: boolean
}

export type StrengthTrendChartRow = {
  date: string
  changePercent: number | null
  sets: StrengthTrendSetDetail[]
  [key: string]: string | number | null | StrengthTrendSetDetail[]
}

export type StrengthTrendSlide = {
  index: number
  exerciseId: string
  metric: StrengthMetric
  title: string
  description: string
  metricLabel: string
  value: string
  chart: {
    config: StrengthChartConfig
    data: StrengthTrendChartRow[]
    xAxisKey: string
    series: StrengthTrendSeries[]
    emptyMessage: string
  }
}

export type StrengthMetricHelp = {
  value: StrengthMetric
  label: string
  tip: string
  meaning: string
  formula: string
  whyItMatters: string
}

const metricDefs: Record<
  StrengthMetric,
  {
    label: string
    description: string
    metricLabel: string
    seriesKey: string
    chartLabel: string
    emptyMessage: string
    emptyValue: string
    tip: string
    meaning: string
    formula: string
    whyItMatters: string
    format: (value: number) => string
  }
> = {
  volume: {
    label: "Volume lifted",
    description: "Volume load over time",
    metricLabel: "Latest volume lifted",
    seriesKey: "volume",
    chartLabel: "Total Volume Lifted (load x sets x reps)",
    emptyMessage: "No load volume logged yet",
    emptyValue: "—",
    tip: "Session total of reps × load for rep-based sets.",
    meaning:
      "How much total weight you moved in a session for an exercise logged with a rep target.",
    formula:
      "Sum of (reps × load) across that session’s sets. Missing or bodyweight load counts as 1.",
    whyItMatters:
      "Shows overall training load over time so you can see whether work is building, holding steady, or dropping.",
    format: (value) => `${Math.round(value).toLocaleString()}`,
  },
  duration: {
    label: "Volume duration",
    description: "Volume duration over time",
    metricLabel: "Latest volume duration",
    seriesKey: "duration",
    chartLabel: "Total Volume Duration (load x sets x duration)",
    emptyMessage: "No duration volume logged yet",
    emptyValue: "—",
    tip: "Session total of seconds × load for timed sets.",
    meaning:
      "How much timed or isometric work you completed in a session for exercises logged with a time target.",
    formula:
      "Sum of (duration in seconds × load) across that session’s sets. Missing or bodyweight load counts as 1.",
    whyItMatters:
      "Tracks work capacity on holds, carries, and other timed efforts that reps alone cannot capture.",
    format: (value) => `${Math.round(value).toLocaleString()}`,
  },
  work: {
    label: "Work volume",
    description: "Work volume over time",
    metricLabel: "Latest work volume",
    seriesKey: "work",
    chartLabel: "Total Work Volume (load x sets x distance)",
    emptyMessage: "No work volume logged yet",
    emptyValue: "—",
    tip: "Session total of distance × load for distance-based sets.",
    meaning:
      "How much distance-based work you completed in a session for exercises logged with a distance target.",
    formula:
      "Sum of (distance × load) across that session’s sets. Missing or bodyweight load counts as 1.",
    whyItMatters:
      "Useful for sleds, carries, sprints, and other efforts where progress is measured in yards or meters.",
    format: (value) => `${Math.round(value).toLocaleString()}`,
  },
  e1rm: {
    label: "Est. 1RM",
    description: "Estimated maximal strength over time",
    metricLabel: "Est. 1RM",
    seriesKey: "e1rm",
    chartLabel: "Est. 1RM (lbs)",
    emptyMessage: "No estimated 1RM data yet",
    emptyValue: "— lbs",
    tip: "Estimated max from the heaviest set in the session.",
    meaning:
      "An estimate of the heaviest single rep you could lift that day, based on a logged set of multiple reps.",
    formula:
      "Take the heaviest set in the session, then estimate 1RM from that set’s load and reps using a percent-of-max table.",
    whyItMatters:
      "Tracks maximal strength progress without needing a true one-rep max test every session.",
    format: (value) =>
      `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })} lbs`,
  },
}

export function getStrengthMetricHelp(
  metric: StrengthMetric
): StrengthMetricHelp {
  const def = metricDefs[metric]
  return {
    value: metric,
    label: def.label,
    tip: def.tip,
    meaning: def.meaning,
    formula: def.formula,
    whyItMatters: def.whyItMatters,
  }
}

export function isStrengthMetric(value: string | null): value is StrengthMetric {
  return (
    value === "volume" || value === "duration" || value === "e1rm" || value === "work"
  )
}

export function parseTrendIndex(value: string | null): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed >= TREND_CARD_COUNT) {
    return 0
  }
  return parsed
}

function formatChartDate(value: Date | string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
}

function sessionKeyForCompletedAt(value: Date | string | null) {
  if (!value) return null
  return new Date(value).toISOString()
}

function entryMatchesMetric(
  entry: ExerciseLogVolumePoint,
  metric: StrengthMetric
) {
  if (metric === "duration") {
    if (entry.prescriptionMode) return entry.prescriptionMode === "time"
    return (
      entry.actualDurationSeconds !== null &&
      entry.actualReps === null &&
      entry.actualDistance === null
    )
  }

  if (metric === "work") {
    if (entry.prescriptionMode) return entry.prescriptionMode === "distance"
    return (
      entry.actualDistance !== null &&
      entry.actualDurationSeconds === null &&
      entry.actualReps === null
    )
  }

  if (entry.prescriptionMode) return entry.prescriptionMode === "reps"
  return (
    entry.actualReps !== null &&
    entry.actualDurationSeconds === null &&
    entry.actualDistance === null
  )
}

function formatLoad(actualWeight: number | null) {
  if (actualWeight != null && actualWeight > 0) {
    return `${actualWeight.toLocaleString(undefined, {
      maximumFractionDigits: 1,
    })} lbs`
  }
  return "bodyweight"
}

function formatSetLabel(index: number) {
  return `Set ${index + 1}`
}

function formatEffort(entry: ExerciseLogVolumePoint, metric: StrengthMetric) {
  if (metric === "duration") {
    return entry.actualDurationSeconds != null
      ? `${entry.actualDurationSeconds} seconds`
      : "—"
  }
  if (metric === "work") {
    return entry.actualDistance != null ? `${entry.actualDistance} yards` : "—"
  }
  return entry.actualReps != null ? `${entry.actualReps} reps` : "—"
}

function isEstimateCandidate(entry: ExerciseLogVolumePoint) {
  return (
    entry.actualReps != null &&
    entry.actualReps > 0 &&
    entry.actualWeight != null &&
    entry.actualWeight > 0
  )
}

function findEstimateSetIndex(entries: ExerciseLogVolumePoint[]) {
  let bestIndex = -1
  let bestWeight = 0
  let bestReps = 0

  entries.forEach((entry, index) => {
    if (!isEstimateCandidate(entry) || entry.actualWeight == null || entry.actualReps == null) {
      return
    }
    if (
      bestIndex < 0 ||
      entry.actualWeight > bestWeight ||
      (entry.actualWeight === bestWeight && entry.actualReps > bestReps)
    ) {
      bestIndex = index
      bestWeight = entry.actualWeight
      bestReps = entry.actualReps
    }
  })

  return bestIndex
}

function buildSetDetails(
  entries: ExerciseLogVolumePoint[],
  metric: StrengthMetric
): StrengthTrendSetDetail[] {
  const estimateIndex = metric === "e1rm" ? findEstimateSetIndex(entries) : -1

  return entries.map((entry, index) => ({
    label: formatSetLabel(index),
    effort: formatEffort(entry, metric),
    load: formatLoad(entry.actualWeight),
    usedForEstimate: index === estimateIndex ? true : undefined,
  }))
}

function groupMetricEntriesBySession(
  logEntries: ExerciseLogVolumePoint[],
  metric: StrengthMetric
) {
  const grouped = new Map<string, ExerciseLogVolumePoint[]>()

  for (const entry of logEntries) {
    if (!entryMatchesMetric(entry, metric)) continue
    const sessionKey = sessionKeyForCompletedAt(entry.completedAt)
    if (!sessionKey) continue

    if (metric === "duration") {
      if (entry.actualDurationSeconds == null || entry.actualDurationSeconds <= 0) {
        continue
      }
    } else if (metric === "work") {
      if (entry.actualDistance == null || entry.actualDistance <= 0) continue
    } else if (metric === "e1rm") {
      if (!isEstimateCandidate(entry)) continue
    }

    const list = grouped.get(sessionKey) ?? []
    list.push(entry)
    grouped.set(sessionKey, list)
  }

  return grouped
}

export function resolveTrendSelections(
  searchParams: URLSearchParams,
  exercises: LoggedExerciseOption[]
): StrengthTrendSelection[] {
  const fallbackExerciseId = exercises[0]?.id ?? ""

  return Array.from({ length: TREND_CARD_COUNT }, (_, index) => {
    const exerciseParam = searchParams.get(`e${index}`)
    const matchingExercise = exercises.find(
      (exercise) => exercise.id === exerciseParam
    )
    const exerciseId =
      matchingExercise?.id ??
      exercises[index]?.id ??
      fallbackExerciseId

    const metricParam = searchParams.get(`m${index}`)
    const metric = isStrengthMetric(metricParam)
      ? metricParam
      : (DEFAULT_STRENGTH_METRICS[index] ?? "volume")

    return { exerciseId, metric }
  })
}

export function buildStrengthTrendSlides(
  selections: StrengthTrendSelection[],
  exercises: LoggedExerciseOption[],
  logsByExerciseId: Record<string, ExerciseLogVolumePoint[]>
): StrengthTrendSlide[] {
  return selections.map((selection, index) => {
    const exerciseName =
      exercises.find((exercise) => exercise.id === selection.exerciseId)?.name ??
      "Exercise"
    const def = metricDefs[selection.metric]
    const logEntries = logsByExerciseId[selection.exerciseId] ?? []
    const metricEntries = logEntries.filter((entry) =>
      entryMatchesMetric(entry, selection.metric)
    )
    const setsBySession = groupMetricEntriesBySession(
      logEntries,
      selection.metric
    )
    let rawPoints: Array<{
      date: Date | string
      value: number
      sessionKey: string
    }> = []

    if (selection.metric === "volume") {
      rawPoints = calculateVolumeLifted(metricEntries).map((point) => ({
        date: point.date,
        value: point.totalVolume,
        sessionKey: new Date(point.date).toISOString(),
      }))
    } else if (selection.metric === "duration") {
      rawPoints = calculateVolumeDuration(metricEntries).map((point) => ({
        date: point.date,
        value: point.totalDuration,
        sessionKey: new Date(point.date).toISOString(),
      }))
    } else if (selection.metric === "work") {
      rawPoints = calculateWorkVolume(metricEntries).map((point) => ({
        date: point.date,
        value: point.totalWorkVolume,
        sessionKey: new Date(point.date).toISOString(),
      }))
    } else {
      rawPoints = calculateEstimatedOneRepMax(metricEntries).map((point) => ({
        date: point.date,
        value: point.estimatedOneRepMax,
        sessionKey: new Date(point.date).toISOString(),
      }))
    }

    rawPoints = rawPoints.filter((point) => point.value !== 0)

    const chartRows = withChangePercent(
      rawPoints.map((point) => ({
        date: formatChartDate(point.date),
        [def.seriesKey]:
          selection.metric === "e1rm"
            ? Number(point.value.toFixed(1))
            : Math.round(point.value),
        sessionKey: point.sessionKey,
      })),
      def.seriesKey
    ).map((row) => {
      const { sessionKey, ...chartRow } = row
      return {
        ...chartRow,
        sets: buildSetDetails(
          setsBySession.get(sessionKey) ?? [],
          selection.metric
        ),
      }
    })

    const latest = rawPoints.at(-1)?.value

    return {
      index,
      exerciseId: selection.exerciseId,
      metric: selection.metric,
      title: exerciseName,
      description: def.description,
      metricLabel: def.metricLabel,
      value: latest != null ? def.format(latest) : def.emptyValue,
      chart: {
        config: {
          [def.seriesKey]: {
            label: def.chartLabel,
            color: "var(--chart-1)",
          },
        },
        data: chartRows,
        xAxisKey: "date",
        series: [
          {
            dataKey: def.seriesKey,
            type: "natural",
            showDots: true,
          },
        ],
        emptyMessage: def.emptyMessage,
      },
    }
  })
}

export function getUniqueExerciseIds(selections: StrengthTrendSelection[]) {
  return [...new Set(selections.map((selection) => selection.exerciseId).filter(Boolean))]
}

export function createTrendsSearchParams(
  current: URLSearchParams,
  updates: {
    trendIndex?: number
    exercise?: { index: number; id: string }
    metric?: { index: number; value: StrengthMetric }
  }
) {
  const next = new URLSearchParams(current)

  if (updates.trendIndex != null) {
    next.set("t", String(updates.trendIndex))
  }

  if (updates.exercise) {
    next.set(`e${updates.exercise.index}`, updates.exercise.id)
  }

  if (updates.metric) {
    next.set(`m${updates.metric.index}`, updates.metric.value)
  }

  return next
}

export const strengthMetricOptions: StrengthMetricHelp[] = [
  getStrengthMetricHelp("volume"),
  getStrengthMetricHelp("duration"),
  getStrengthMetricHelp("work"),
  getStrengthMetricHelp("e1rm"),
]
