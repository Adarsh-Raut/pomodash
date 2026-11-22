"use client";

import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import { formatDuration } from "@/lib/utils";

export interface DayTaskData {
  date: string;
  [taskId: string]: number | string;
}

interface TaskStackedChartProps {
  data: DayTaskData[];
  /** Series. A series id ending in `__partial` is the cut-short time of the task before it. */
  tasks: { id: string; title: string }[];
  emptyMessage?: string;
}

// Calm, cool palette that sits with the blue theme; amber/rose only as accents.
const PALETTE = ["#5aa9ff", "#6fd3b8", "#a9b8ff", "#f3c673", "#f5a3c0", "#7dd3fc", "#c4a8f5", "#9db0cc"];
const PARTIAL = "__partial";
const STEPS = [5, 10, 15, 20, 30, 60, 90, 120, 180, 240, 360, 480, 720];

/** Same colours the chart uses, keyed by task id, so tables and legends match. */
export function taskColorMap(tasks: { id: string }[]) {
  const bases = [...new Set(tasks.map((t) => (t.id.endsWith(PARTIAL) ? t.id.slice(0, -PARTIAL.length) : t.id)))];
  return new Map(bases.map((id, i) => [id, PALETTE[i % PALETTE.length]]));
}

/** Solid for completed time, diagonal stripes for partial (cut-short) time. */
function fillFor(color: string, partial: boolean) {
  return partial
    ? `repeating-linear-gradient(135deg, ${color} 0 4px, color-mix(in srgb, ${color} 30%, transparent) 4px 8px)`
    : color;
}

const baseId = (id: string) => (id.endsWith(PARTIAL) ? id.slice(0, -PARTIAL.length) : id);

function shortLabel(label: string) {
  const weekday = label.match(/\((\w+)\)/);
  if (weekday) return weekday[1];
  const day = label.match(/ (\d+)$/);
  return day ? day[1] : label;
}

function minutesLabel(m: number) {
  if (m < 60) return `${m}m`;
  const h = m / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)}h`;
}

export function TaskStackedChart({
  data,
  tasks,
  emptyMessage = "No sessions found.",
}: TaskStackedChartProps) {
  const [active, setActive] = useState<number | null>(null);

  const rows = data.map((row) =>
    tasks
      .map((t) => ({ ...t, value: (row[t.id] as number) || 0 }))
      .filter((s) => s.value > 0),
  );
  const totals = rows.map((r) => r.reduce((a, s) => a + s.value, 0));
  const maxTotal = Math.max(0, ...totals);

  if (maxTotal === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted">
        <LayoutGrid className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-sm">{emptyMessage}</span>
      </div>
    );
  }

  const step = STEPS.find((s) => maxTotal / s <= 4) ?? 720;
  const top = Math.ceil(maxTotal / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  const bases = [...new Set(tasks.map((t) => baseId(t.id)))];
  const colorOf = (id: string) => PALETTE[bases.indexOf(baseId(id)) % PALETTE.length];
  const titleOf = (id: string) => tasks.find((t) => t.id === baseId(id))?.title ?? tasks.find((t) => t.id === id)?.title.replace(" (partial)", "") ?? "";
  const hasPartial = tasks.some((t) => t.id.endsWith(PARTIAL));

  const labelEvery = data.length > 12 ? Math.ceil(data.length / 8) : 1;
  const n = data.length;

  return (
    <div>
      <div className="flex gap-3">
        {/* Y axis */}
        <div className="relative h-64 w-9 shrink-0" aria-hidden="true">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 text-[11px] tabular-nums text-muted"
              style={{ bottom: `${(t / top) * 100}%` }}
            >
              {minutesLabel(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-64">
            {/* Grid */}
            {ticks.map((t) => (
              <div
                key={t}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-base-300"
                style={{ bottom: `${(t / top) * 100}%`, opacity: t === 0 ? 1 : 0.55 }}
              />
            ))}

            {/* Bars */}
            <div className="absolute inset-0 flex items-end gap-1 sm:gap-2">
              {rows.map((series, i) => {
                const total = totals[i];
                const summary =
                  total === 0
                    ? `${data[i].date}: no focus time`
                    : `${data[i].date}: ${formatDuration(total * 60)} — ${series
                        .map((s) => `${titleOf(s.id)}${s.id.endsWith(PARTIAL) ? " (partial)" : ""} ${formatDuration(s.value * 60)}`)
                        .join(", ")}`;
                return (
                  <div
                    key={i}
                    role="group"
                    tabIndex={total === 0 ? -1 : 0}
                    aria-label={summary}
                    onMouseEnter={() => total > 0 && setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => total > 0 && setActive(i)}
                    onBlur={() => setActive(null)}
                    className="group relative flex h-full min-w-0 flex-1 items-end justify-center rounded-md outline-offset-2"
                  >
                    {active === i && (
                      <span aria-hidden="true" className="absolute inset-y-0 -inset-x-0.5 rounded-md bg-track/50" />
                    )}
                    <div
                      className="relative flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-t-md transition-[height] duration-500 ease-out"
                      style={{ height: `${(total / top) * 100}%` }}
                    >
                      {series.map((s) => (
                        <div
                          key={s.id}
                          style={{
                            height: `${(s.value / total) * 100}%`,
                            background: fillFor(colorOf(s.id), s.id.endsWith(PARTIAL)),
                            boxShadow: "inset 0 1px 0 var(--color-base-100)",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tooltip */}
            {active !== null && (
              <div
                role="presentation"
                className="pointer-events-none absolute top-0 z-10 min-w-48 rounded-xl border border-base-300 bg-base-100 p-3 shadow-xl"
                style={{
                  left: active < 2 ? "0%" : active > n - 3 ? "auto" : `${((active + 0.5) / n) * 100}%`,
                  right: active > n - 3 ? "0%" : "auto",
                  transform: active < 2 || active > n - 3 ? "none" : "translateX(-50%)",
                }}
              >
                <p className="mb-2 text-[11px] text-muted">{data[active].date}</p>
                {[...rows[active]].reverse().map((s) => (
                  <div key={s.id} className="mb-1 flex items-center gap-2 text-xs">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: fillFor(colorOf(s.id), s.id.endsWith(PARTIAL)) }}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {titleOf(s.id)}
                      {s.id.endsWith(PARTIAL) ? " (partial)" : ""}
                    </span>
                    <span className="font-mono tabular-nums text-signal-text">{formatDuration(s.value * 60)}</span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-base-300 pt-2 text-xs">
                  <span className="text-muted">Total</span>
                  <span className="font-mono font-semibold tabular-nums">{formatDuration(totals[active] * 60)}</span>
                </div>
              </div>
            )}
          </div>

          {/* X axis */}
          <div className="mt-2 flex gap-1 sm:gap-2" aria-hidden="true">
            {data.map((row, i) => (
              <span key={i} className="min-w-0 flex-1 text-center text-[11px] text-muted">
                {i % labelEvery === 0 ? shortLabel(row.date) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <ul className="m-0 mt-5 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0 pl-12">
        {bases.map((id) => (
          <li key={id} className="flex items-center gap-1.5 text-xs text-muted">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colorOf(id) }} aria-hidden="true" />
            <span className="max-w-[160px] truncate">{titleOf(id)}</span>
          </li>
        ))}
        {hasPartial && <li className="text-xs text-muted">Stripes = partial session</li>}
      </ul>
    </div>
  );
}
