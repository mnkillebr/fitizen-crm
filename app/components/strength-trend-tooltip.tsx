import type { TooltipContentProps } from "recharts"

import type {
  StrengthTrendChartRow,
  StrengthTrendSetDetail,
} from "~/lib/strength-trends"

/**
 * Custom tooltip for strength trend points.
 *
 * Future work:
 * - Clicking a point could navigate to the associated completed workout log
 *   instead of, or in addition to, this in-place set breakdown. That needs a
 *   workoutLogId on each point; `getExerciseLogEntries` does not return one yet.
 * - Chart labels currently show month/day only. Two completed sessions on the
 *   same calendar day can appear as duplicate dates because points are grouped
 *   by the full completedAt timestamp. We intend to cap sessions to one per day
 *   when session credits land; until then, a future tooltip or label can include
 *   session time if same-day collisions show up in real data.
 */

function formatChangePercent(changePercent: unknown) {
  if (typeof changePercent !== "number" || !Number.isFinite(changePercent)) {
    return "—"
  }

  const sign = changePercent > 0 ? "+" : ""
  return `${sign}${changePercent.toLocaleString(undefined, {
    maximumFractionDigits: 1,
  })}%`
}

function isStrengthTrendChartRow(value: unknown): value is StrengthTrendChartRow {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<StrengthTrendChartRow>
  return typeof row.date === "string" && Array.isArray(row.sets)
}

function SetRow({ set }: { set: StrengthTrendSetDetail }) {
  return (
    <li className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">
        {set.label}
        {set.usedForEstimate ? " · used for estimate" : ""}
      </span>
      <span className="font-mono text-foreground tabular-nums">
        {set.effort} · {set.load}
      </span>
    </li>
  )
}

export function StrengthTrendTooltip({
  active,
  payload,
  metricLabel = "Metric",
}: Partial<TooltipContentProps> & { metricLabel?: string }) {
  if (!active || !payload?.length) return null

  const row = payload[0]?.payload
  if (!isStrengthTrendChartRow(row)) return null

  const metricItem = payload.find((item) => item.dataKey !== "changePercent")
  const metricValue =
    typeof metricItem?.value === "number"
      ? metricItem.value.toLocaleString()
      : String(metricItem?.value ?? "—")

  return (
    <div className="grid min-w-48 max-w-72 gap-2 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs/relaxed shadow-xl">
      <div>
        <p className="font-medium">{row.date}</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-muted-foreground">{metricLabel}</span>
          <span className="font-mono font-medium tabular-nums">
            {metricValue} · {formatChangePercent(row.changePercent)}
          </span>
        </div>
      </div>

      {row.sets.length > 0 ? (
        <ul className="grid gap-1 border-t border-border/50 pt-1.5">
          {row.sets.map((set, index) => (
            <SetRow key={`${set.label}-${index}`} set={set} />
          ))}
        </ul>
      ) : null}
    </div>
  )
}
