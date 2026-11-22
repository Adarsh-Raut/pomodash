"use client";

import { useMemo } from "react";
import { Doughnut } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";
import { formatDuration } from "@/lib/utils";
import { baseTaskId, taskColorMap } from "./palette";
import "./chartjs";
import { useChartTheme } from "./chart-theme";

interface TaskDonutProps {
  data: Record<string, number | string>[];
  tasks: { id: string; title: string }[];
}

export default function TaskDonut({ data, tasks }: TaskDonutProps) {
  const theme = useChartTheme();
  const colors = useMemo(() => taskColorMap(tasks), [tasks]);

  // Combine completed + partial time per task.
  const slices = useMemo(() => {
    const byTask = new Map<string, { title: string; minutes: number }>();
    for (const t of tasks) {
      const base = baseTaskId(t.id);
      const minutes = data.reduce((a, row) => a + ((row[t.id] as number) || 0), 0);
      const title = t.title.replace(" (partial)", "");
      const cur = byTask.get(base) ?? { title, minutes: 0 };
      cur.minutes += minutes;
      byTask.set(base, cur);
    }
    return [...byTask.entries()]
      .map(([id, v]) => ({ id, ...v }))
      .filter((s) => s.minutes > 0);
  }, [data, tasks]);

  const total = slices.reduce((a, s) => a + s.minutes, 0);

  const options = useMemo<ChartOptions<"doughnut">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "74%",
      animation: theme.reducedMotion ? false : { duration: 600 },
      font: { family: theme.fontFamily },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme.panel,
          borderColor: theme.border,
          borderWidth: 1,
          titleColor: theme.text,
          bodyColor: theme.text,
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (item) => ` ${formatDuration(Number(item.raw) * 60)} · ${Math.round((Number(item.raw) / total) * 100)}%`,
          },
        },
      },
    }),
    [theme, total],
  );

  if (total === 0) {
    return <p className="py-10 text-center text-sm text-muted">No focus time in this period.</p>;
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative mx-auto my-5 h-44 w-44" aria-hidden="true">
        <Doughnut
          data={{
            labels: slices.map((s) => s.title),
            datasets: [
              {
                data: slices.map((s) => s.minutes),
                backgroundColor: slices.map((s) => colors.get(s.id) ?? "#9db0cc"),
                borderColor: theme.panel,
                borderWidth: 3,
                borderRadius: 6,
                hoverOffset: 4,
              },
            ],
          }}
          options={options}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight">{formatDuration(total * 60)}</span>
          <span className="text-[11px] text-muted">in this period</span>
        </div>
      </div>

      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {slices.map((s) => (
          <li key={s.id} className="flex items-center gap-2 text-[13px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colors.get(s.id) }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{s.title}</span>
            <span className="font-mono text-xs tabular-nums text-muted">
              {Math.round((s.minutes / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
