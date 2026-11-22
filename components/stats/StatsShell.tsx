"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { getStatsSnapshot, type ChartData, type Consistency } from "@/actions/sessions";
import type { StatsPeriod } from "@/lib/stats";
import { taskColorMap } from "./palette";
import { HighlightCards } from "./HighlightCards";
import { ConsistencyPanel } from "./ConsistencyPanel";

// Chart.js touches the canvas, so these load in the browser only; the skeleton
// holds the space so nothing jumps when they arrive.
const ChartSkeleton = ({ className }: { className: string }) => (
  <div className={`skeleton rounded-xl ${className}`} role="status" aria-label="Loading chart" />
);
const TaskStackedChart = dynamic(() => import("./TaskStackedChart"), {
  ssr: false,
  loading: () => <ChartSkeleton className="h-72" />,
});
const TaskDonut = dynamic(() => import("./TaskDonut"), {
  ssr: false,
  loading: () => <ChartSkeleton className="mx-auto my-5 h-44 w-44 !rounded-full" />,
});

const PERIOD_OPTIONS: { value: StatsPeriod; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

interface StatCards {
  label: string;
  totalFocusTime: number;
  partialFocusTime: number;
  completedSessions: number;
  currentStreak: number;
  longestStreak: number;
  tasksTracked: number;
  tasksCompleted: number;
}

interface TaskStat {
  id: string;
  title: string;
  completed: boolean;
  isArchived: boolean;
  isPartialOnly: boolean;
  estimatedPomodoros: number;
  completedPomodoros: number;
  totalFocusTime: number;
  sessionCount: number;
}

type Snapshot = {
  period: StatsPeriod;
  offset: number;
  label: string;
  cards: StatCards;
  previous: { totalFocusTime: number; completedSessions: number };
  trend: { minutes: number[]; sessions: number[] };
  taskStats: TaskStat[];
  chartData: ChartData;
};

interface StatsShellProps {
  initialSnapshot: Snapshot;
  consistency: Consistency;
}

export function StatsShell({ initialSnapshot, consistency }: StatsShellProps) {
  const [snap, setSnap] = useState<Snapshot>(initialSnapshot);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const { period, offset, label, cards, taskStats, chartData } = snap;
  const tasks = chartData.tasks;
  const colors = taskColorMap(tasks);

  function load(nextPeriod: StatsPeriod, nextOffset: number) {
    setError(null);
    startTransition(async () => {
      try {
        setSnap(await getStatsSnapshot(nextPeriod, nextOffset));
      } catch {
        setError("Couldn't load those stats. Try again.");
      }
    });
  }

  const totalMins = chartData.data.reduce(
    (acc, row) => acc + tasks.reduce((t, task) => t + ((row[task.id] as number) || 0), 0),
    0,
  );
  const hasPartial = tasks.some((t) => t.id.endsWith("__partial"));
  const baseTasks = tasks.filter((t) => !t.id.endsWith("__partial"));
  const legend = baseTasks.length ? baseTasks : tasks;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Stats</h1>
          <p className="mt-1 text-sm text-muted">Your focus patterns, by day and by task.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Period" className="flex gap-0.5 rounded-xl border border-base-300 bg-side p-[3px]">
          {PERIOD_OPTIONS.map(({ value, label: pLabel }) => (
            <button
              key={value}
              type="button"
              onClick={() => load(value, 0)}
              aria-pressed={period === value}
              className={`min-h-11 rounded-lg px-4 text-sm font-medium transition-colors ${
                period === value ? "bg-neutral text-neutral-content" : "text-muted hover:text-base-content"
              }`}
            >
              {pLabel}
            </button>
          ))}
        </div>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => load(period, offset + 1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-base-300/50 hover:text-base-content"
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <span className="min-w-[96px] px-1 text-center text-sm font-medium" aria-live="polite">
            {label}
          </span>
          <button
            type="button"
            onClick={() => load(period, Math.max(0, offset - 1))}
            disabled={offset === 0}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-base-300/50 hover:text-base-content disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
        </div>
      </header>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}

      <div className={`space-y-6 transition-opacity duration-200 ${isPending ? "opacity-60" : "opacity-100"}`} aria-busy={isPending}>
        <HighlightCards
          totalFocusTime={cards.totalFocusTime}
          completedSessions={cards.completedSessions}
          previousFocusTime={snap.previous.totalFocusTime}
          period={period}
          offset={offset}
          trend={snap.trend}
          consistency={consistency}
        />

        <ConsistencyPanel data={consistency} />

        <div className="grid gap-4 lg:grid-cols-3">
          <section aria-labelledby="chart-heading" className="min-w-0 rounded-2xl border border-base-300 bg-base-100 p-6 lg:col-span-2">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h2 id="chart-heading" className="text-sm font-semibold">Focus time by task</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {label} · {formatDuration(totalMins * 60)} total
                </p>
              </div>
              <span className="text-xs text-muted">time per {period === "year" ? "month" : "day"}</span>
            </div>
            <div className="mt-5">
              <TaskStackedChart
                data={chartData.data}
                tasks={tasks}
                emptyMessage={`No focus sessions in ${label.toLowerCase()}.`}
              />
            </div>
            {legend.length > 0 && totalMins > 0 && (
              <ul className="m-0 mt-5 flex list-none flex-wrap items-center gap-x-6 gap-y-2.5 p-0">
                {legend.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 text-xs text-muted">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colors.get(t.id.replace("__partial", "")) }} aria-hidden="true" />
                    <span className="max-w-[180px] truncate">{t.title.replace(" (partial)", "")}</span>
                  </li>
                ))}
                {hasPartial && <li className="text-xs text-muted">Stripes = partial session</li>}
              </ul>
            )}
          </section>

          <section aria-labelledby="donut-heading" className="flex min-w-0 flex-col rounded-2xl border border-base-300 bg-base-100 p-6">
            <h2 id="donut-heading" className="text-sm font-semibold">Where your time went</h2>
            <TaskDonut data={chartData.data} tasks={tasks} />
          </section>
        </div>

        {taskStats.length > 0 && (
          <section aria-labelledby="breakdown-heading" className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
            <h2 id="breakdown-heading" className="px-6 pt-5 text-sm font-semibold">Task breakdown</h2>
            <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Task breakdown table">
              <table className="table w-full">
                <thead>
                  <tr className="border-base-300 text-xs text-muted">
                    <th scope="col">Task</th>
                    <th scope="col">Progress</th>
                    <th scope="col" className="text-right">Sessions</th>
                    <th scope="col" className="text-right">Focus time</th>
                    <th scope="col" className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...taskStats]
                    .sort((a, b) => b.totalFocusTime - a.totalFocusTime)
                    .map((task) => {
                      const pct = Math.round((task.completedPomodoros / task.estimatedPomodoros) * 100);
                      const color = colors.get(task.id) ?? "#9db0cc";
                      return (
                        <tr key={task.id} className="border-base-300 hover:bg-base-300/20">
                          <td>
                            <span className="inline-flex items-center gap-2.5 text-sm font-medium">
                              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                              <span className="max-w-[220px] truncate">
                                {task.title}
                                {task.isPartialOnly ? " (partial)" : ""}
                              </span>
                              {task.isArchived && <span className="text-xs font-normal text-muted">Archived</span>}
                            </span>
                          </td>
                          <td className="w-[30%]">
                            <div className="flex items-center gap-2.5">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-track" aria-hidden="true">
                                <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
                              </div>
                              <span className="w-10 text-right font-mono text-xs tabular-nums text-muted">
                                {task.completedPomodoros}/{task.estimatedPomodoros}
                              </span>
                            </div>
                          </td>
                          <td className="text-right text-sm tabular-nums">{task.sessionCount}</td>
                          <td className="text-right font-mono text-sm tabular-nums text-signal-text">
                            {formatDuration(task.totalFocusTime)}
                          </td>
                          <td className="text-right text-xs font-medium">
                            {task.completed ? (
                              <span className="text-success">Done</span>
                            ) : pct >= 100 ? (
                              <span className="text-warning">Over plan</span>
                            ) : (
                              <span className="text-muted">Active</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
