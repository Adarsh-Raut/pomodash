"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { formatDuration } from "@/lib/utils";
import { getStatsSnapshot, type ChartData } from "@/actions/sessions";
import type { StatsPeriod } from "@/lib/stats";
import { ChevronLeft, ChevronRight } from "lucide-react";

const TaskStackedChart = dynamic(
  () =>
    import("@/components/stats/TaskStackedChart").then((mod) => mod.TaskStackedChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 flex items-center justify-center">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    ),
  },
);

const COLORS = [
  "#5aa9ff",
  "#4fd1b5",
  "#f2b84b",
  "#ff8a7a",
  "#a78bfa",
  "#f472b6",
  "#fb923c",
  "#9ca3af",
];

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

interface StatsShellProps {
  initialSnapshot: {
    period: StatsPeriod;
    offset: number;
    label: string;
    cards: StatCards;
    taskStats: TaskStat[];
    chartData: ChartData;
  };
}

export function StatsShell({ initialSnapshot }: StatsShellProps) {
  const [period, setPeriod] = useState<StatsPeriod>(initialSnapshot.period);
  const [offset, setOffset] = useState(initialSnapshot.offset);
  const [label, setLabel] = useState(initialSnapshot.label);
  const [cards, setCards] = useState(initialSnapshot.cards);
  const [taskStats, setTaskStats] = useState(initialSnapshot.taskStats);
  const [chartData, setChartData] = useState<ChartData>(initialSnapshot.chartData);
  const [tasks, setTasks] = useState(initialSnapshot.chartData.tasks);
  const [isPending, startTransition] = useTransition();
  const [hasFetched, setHasFetched] = useState(false);

  async function fetchSnapshot(newPeriod: StatsPeriod, newOffset: number) {
    const result = await getStatsSnapshot(newPeriod, newOffset);
    setLabel(result.label);
    setCards(result.cards);
    setTaskStats(result.taskStats);
    setTasks(result.chartData.tasks);
    setChartData(result.chartData);
  }

  const handlePeriodChange = (p: StatsPeriod) => {
    setPeriod(p);
    setOffset(0);
    setHasFetched(true);
    startTransition(() => fetchSnapshot(p, 0));
  };

  const handleOffsetChange = (newOffset: number) => {
    setOffset(newOffset);
    setHasFetched(true);
    startTransition(() => fetchSnapshot(period, newOffset));
  };
  const totalMins = chartData.data.reduce(
    (acc, row) =>
      acc + tasks.reduce((t, task) => t + ((row[task.id] as number) || 0), 0),
    0,
  );

  const tiles = [
    { label: cards.label, value: formatDuration(cards.totalFocusTime), sub: `${cards.completedSessions} sessions`, accent: true },
    { label: "Partial focus", value: formatDuration(cards.partialFocusTime), sub: "incomplete sessions" },
    { label: "Streak", value: `${cards.currentStreak}d`, sub: `Best ${cards.longestStreak}d` },
    { label: "Tasks", value: cards.tasksTracked.toString(), sub: `${cards.tasksCompleted} completed` },
  ];

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map(({ label, value, sub, accent }) => (
          <div key={label} className="rounded-2xl border border-base-300 bg-base-100 p-5">
            <dt className="text-xs font-medium text-muted">{label}</dt>
            <dd className={`m-0 mt-2 text-3xl font-semibold tracking-tight ${accent ? "text-signal-text" : ""}`}>
              {value}
            </dd>
            <dd className="m-0 mt-1 text-xs text-muted">{sub}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="chart-heading" className="rounded-2xl border border-base-300 bg-base-100 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 id="chart-heading" className="text-sm font-semibold">
              Focus time by task
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {label} · {formatDuration(totalMins * 60)} total
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div role="group" aria-label="Period" className="flex overflow-hidden rounded-xl border border-base-300">
              {PERIOD_OPTIONS.map(({ value, label: pLabel }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handlePeriodChange(value)}
                  aria-pressed={period === value}
                  className={`min-h-11 flex-1 px-4 text-sm font-medium transition-colors sm:flex-none ${
                    period === value
                      ? "bg-neutral text-neutral-content"
                      : "text-muted hover:bg-base-200 hover:text-base-content"
                  }`}
                >
                  {pLabel}
                </button>
              ))}
            </div>

            <div className="flex items-center overflow-hidden rounded-xl border border-base-300">
              <button
                type="button"
                onClick={() => handleOffsetChange(offset + 1)}
                className="inline-flex h-11 w-11 items-center justify-center border-r border-base-300 text-muted transition-colors hover:bg-base-200 hover:text-base-content"
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
              </button>
              <span className="min-w-[140px] flex-1 px-4 text-center text-sm font-medium" aria-live="polite">
                {label}
              </span>
              <button
                type="button"
                onClick={() => handleOffsetChange(Math.max(0, offset - 1))}
                disabled={offset === 0}
                className="inline-flex h-11 w-11 items-center justify-center border-l border-base-300 text-muted transition-colors hover:bg-base-200 hover:text-base-content disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>

        <div className="relative mt-5 min-h-[280px]">
          {isPending && hasFetched ? (
            <div className="flex h-72 items-center justify-center" role="status" aria-label="Loading">
              <span className="loading loading-spinner loading-md text-primary" />
            </div>
          ) : (
            <TaskStackedChart
              data={chartData.data}
              tasks={tasks}
              emptyMessage={`No focus sessions in ${label.toLowerCase()}.`}
            />
          )}
        </div>
      </section>

      {taskStats.length > 0 && (
        <section aria-labelledby="breakdown-heading" className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
          <h2 id="breakdown-heading" className="px-6 pt-5 text-sm font-semibold">
            Task breakdown
          </h2>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Task breakdown table">
            <table className="table w-full">
              <thead>
                <tr className="border-base-300 text-xs text-muted">
                  <th scope="col">Task</th>
                  <th scope="col" className="text-center">Pomodoros</th>
                  <th scope="col" className="text-center">Sessions</th>
                  <th scope="col" className="text-right">Focus time</th>
                  <th scope="col" className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {[...taskStats]
                  .sort((a, b) => b.totalFocusTime - a.totalFocusTime)
                  .map((task, i) => {
                    const pct = Math.round((task.completedPomodoros / task.estimatedPomodoros) * 100);
                    return (
                      <tr key={task.id} className="border-base-300">
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ background: COLORS[i % COLORS.length] }}
                            />
                            <div className="min-w-0">
                              <p className="max-w-[200px] truncate text-sm font-medium">
                                {task.title}
                                {task.isPartialOnly ? " (partial)" : ""}
                                {task.isArchived && <span className="ml-2 text-xs font-normal text-muted">Archived</span>}
                              </p>
                              <div className="mt-1 h-1 w-20 rounded-full bg-track" aria-hidden="true">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, pct)}%`,
                                    background: pct >= 100 ? "var(--color-success)" : COLORS[i % COLORS.length],
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="text-center text-sm tabular-nums">
                          {task.completedPomodoros}/{task.estimatedPomodoros}
                        </td>
                        <td className="text-center text-sm tabular-nums">{task.sessionCount}</td>
                        <td className="text-right font-mono text-sm tabular-nums text-signal-text">
                          {formatDuration(task.totalFocusTime)}
                        </td>
                        <td className="text-right text-xs font-medium">
                          {task.completed ? (
                            <span className="text-success">Done</span>
                          ) : pct >= 100 ? (
                            <span className="text-warning">Review</span>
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
  );
}
