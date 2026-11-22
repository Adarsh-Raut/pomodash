"use client";

import { useState, useTransition } from "react";
import { TaskStackedChart, taskColorMap } from "@/components/stats/TaskStackedChart";
import { formatDuration } from "@/lib/utils";
import { getStatsSnapshot, type ChartData } from "@/actions/sessions";
import type { StatsPeriod } from "@/lib/stats";
import { ChevronLeft, ChevronRight } from "lucide-react";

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

  const colors = taskColorMap(tasks);
  const tiles = [
    { label: cards.label, value: formatDuration(cards.totalFocusTime), sub: `${cards.completedSessions} sessions`, accent: true },
    { label: "Partial focus", value: formatDuration(cards.partialFocusTime), sub: "cut-short sessions" },
    { label: "Streak", value: `${cards.currentStreak} ${cards.currentStreak === 1 ? "day" : "days"}`, sub: `Best ${cards.longestStreak} days` },
    { label: "Tasks", value: cards.tasksTracked.toString(), sub: `${cards.tasksCompleted} completed` },
  ];

  return (
    <div className="space-y-6">
      {/* One calm strip, divided by hairlines, like the dashboard's panel */}
      <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-base-300 bg-base-100 lg:grid-cols-4">
        {tiles.map(({ label, value, sub, accent }, i) => (
          <div
            key={label}
            className={`p-5 ${i % 2 === 1 ? "border-l border-base-300" : ""} ${i > 1 ? "border-t border-base-300 lg:border-t-0" : ""} ${i > 0 ? "lg:border-l lg:border-base-300" : ""}`}
          >
            <dt className="text-xs font-medium text-muted">{label}</dt>
            <dd className={`mt-2 text-3xl font-semibold tracking-tight ${accent ? "text-signal-text" : ""}`}>{value}</dd>
            <dd className="mt-1 text-xs text-muted">{sub}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="chart-heading" className="rounded-2xl border border-base-300 bg-base-100 p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 id="chart-heading" className="text-sm font-semibold">
              Focus time by task
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {label} · {formatDuration(totalMins * 60)} total
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Period" className="flex gap-0.5 rounded-xl border border-base-300 bg-side p-[3px]">
              {PERIOD_OPTIONS.map(({ value, label: pLabel }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handlePeriodChange(value)}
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
                onClick={() => handleOffsetChange(offset + 1)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-base-300/50 hover:text-base-content"
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
              </button>
              <span className="min-w-[112px] px-1 text-center text-sm font-medium" aria-live="polite">
                {label}
              </span>
              <button
                type="button"
                onClick={() => handleOffsetChange(Math.max(0, offset - 1))}
                disabled={offset === 0}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-base-300/50 hover:text-base-content disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>

        <div className={`mt-8 transition-opacity duration-200 ${isPending && hasFetched ? "opacity-50" : "opacity-100"}`} aria-busy={isPending && hasFetched}>
          <TaskStackedChart
            data={chartData.data}
            tasks={tasks}
            emptyMessage={`No focus sessions in ${label.toLowerCase()}.`}
          />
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
                  .map((task) => {
                    const pct = Math.round((task.completedPomodoros / task.estimatedPomodoros) * 100);
                    const color = colors.get(task.id) ?? "#9db0cc";
                    return (
                      <tr key={task.id} className="border-base-300 hover:bg-base-300/20">
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                            <div className="min-w-0">
                              <p className="max-w-[220px] truncate text-sm font-medium">
                                {task.title}
                                {task.isPartialOnly ? " (partial)" : ""}
                                {task.isArchived && <span className="ml-2 text-xs font-normal text-muted">Archived</span>}
                              </p>
                              <div className="mt-1.5 h-1 w-24 rounded-full bg-track" aria-hidden="true">
                                <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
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
  );
}
