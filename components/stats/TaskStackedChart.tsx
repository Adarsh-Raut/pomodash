"use client";

import { useMemo } from "react";
import { Bar } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";
import { LayoutGrid } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { baseTaskId, isPartialSeries, taskColorMap } from "./palette";
import { stripePattern } from "./chartjs";
import { useChartTheme } from "./chart-theme";

export interface DayTaskData {
  date: string;
  [taskId: string]: number | string;
}

interface TaskStackedChartProps {
  data: DayTaskData[];
  /** Series. An id ending in `__partial` is the cut-short time of the task before it. */
  tasks: { id: string; title: string }[];
  emptyMessage?: string;
}

function shortLabel(label: string) {
  const weekday = label.match(/\((\w+)\)/);
  if (weekday) return weekday[1];
  const day = label.match(/ (\d+)$/);
  return day ? day[1] : label;
}

function minutesLabel(m: number) {
  if (m < 60) return `${m}m`;
  const rest = Math.round(m % 60);
  return `${Math.floor(m / 60)}h${rest ? ` ${rest}m` : ""}`;
}

export default function TaskStackedChart({
  data,
  tasks,
  emptyMessage = "No sessions found.",
}: TaskStackedChartProps) {
  const theme = useChartTheme();
  const colors = useMemo(() => taskColorMap(tasks), [tasks]);
  const hasData = data.some((row) => tasks.some((t) => ((row[t.id] as number) || 0) > 0));

  const chartData = useMemo(
    () => ({
      labels: data.map((r) => shortLabel(r.date)),
      datasets: tasks.map((t) => {
        const color = colors.get(baseTaskId(t.id)) ?? "#9db0cc";
        return {
          label: t.title,
          data: data.map((r) => (r[t.id] as number) || 0),
          backgroundColor: isPartialSeries(t.id) ? stripePattern(color) : color,
          borderColor: theme.panel,
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false as const,
          maxBarThickness: 44,
        };
      }),
    }),
    [data, tasks, colors, theme.panel],
  );

  const options = useMemo<ChartOptions<"bar">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: theme.reducedMotion ? false : { duration: 500 },
      interaction: { mode: "index", intersect: false },
      font: { family: theme.fontFamily },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: { color: theme.muted, maxRotation: 0, autoSkip: true, maxTicksLimit: 12, font: { size: 11 } },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: theme.grid },
          border: { display: false },
          ticks: {
            color: theme.muted,
            maxTicksLimit: 5,
            font: { size: 11 },
            callback: (v) => minutesLabel(Number(v)),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme.panel,
          borderColor: theme.border,
          borderWidth: 1,
          titleColor: theme.muted,
          bodyColor: theme.text,
          footerColor: theme.text,
          padding: 12,
          cornerRadius: 12,
          boxPadding: 4,
          titleFont: { size: 11, weight: "normal" },
          bodyFont: { size: 12 },
          footerFont: { size: 12, weight: "bold" },
          filter: (item) => (item.parsed.y ?? 0) > 0,
          itemSort: (a, b) => b.datasetIndex - a.datasetIndex,
          callbacks: {
            title: (items) => data[items[0]?.dataIndex ?? 0]?.date ?? "",
            label: (item) => ` ${item.dataset.label}: ${formatDuration((item.parsed.y ?? 0) * 60)}`,
            footer: (items) => `Total ${formatDuration(items.reduce((a, i) => a + (i.parsed.y ?? 0), 0) * 60)}`,
          },
        },
      },
    }),
    [theme, data],
  );

  if (!hasData) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-2 text-muted">
        <LayoutGrid className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-sm">{emptyMessage}</span>
      </div>
    );
  }

  const visible = tasks.filter((t) => data.some((r) => ((r[t.id] as number) || 0) > 0));

  return (
    <div>
      <div className="relative h-72" aria-hidden="true">
        <Bar data={chartData} options={options} />
      </div>

      {/* Screen readers get the numbers; the canvas can't be read. */}
      <div className="sr-only">
      <table>
        <caption>Focus minutes per day, by task</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {visible.map((t) => (
              <th key={t.id} scope="col">{t.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.date}>
              <th scope="row">{row.date}</th>
              {visible.map((t) => (
                <td key={t.id}>{formatDuration(((row[t.id] as number) || 0) * 60)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
