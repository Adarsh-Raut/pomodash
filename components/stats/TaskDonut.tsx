"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Doughnut } from "react-chartjs-2";
import type { Chart as ChartJS, ChartOptions } from "chart.js";
import { formatDuration } from "@/lib/utils";
import { baseTaskId, taskColorMap } from "./palette";
import "./chartjs";
import { useChartTheme } from "./chart-theme";

interface TaskDonutProps {
  data: Record<string, number | string>[];
  tasks: { id: string; title: string }[];
}

type Slice = { id: string; title: string; minutes: number; color: string };

const MAX_SLICES = 5;
const OTHER_COLOR = "#9db0cc";

export default function TaskDonut({ data, tasks }: TaskDonutProps) {
  const theme = useChartTheme();
  const colors = useMemo(() => taskColorMap(tasks), [tasks]);
  const chartRef = useRef<ChartJS<"doughnut"> | null>(null);
  const [active, setActive] = useState<number | null>(null);

  // Combine completed + partial time per task; show the biggest few and group the rest.
  const slices = useMemo<Slice[]>(() => {
    const byTask = new Map<string, { title: string; minutes: number }>();
    for (const t of tasks) {
      const base = baseTaskId(t.id);
      const minutes = data.reduce((a, row) => a + ((row[t.id] as number) || 0), 0);
      const cur = byTask.get(base) ?? { title: t.title.replace(" (partial)", ""), minutes: 0 };
      cur.minutes += minutes;
      byTask.set(base, cur);
    }
    const all = [...byTask.entries()]
      .map(([id, v]) => ({ id, ...v, color: colors.get(id) ?? OTHER_COLOR }))
      .filter((s) => s.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes);
    if (all.length <= MAX_SLICES + 1) return all;
    const top = all.slice(0, MAX_SLICES);
    const rest = all.slice(MAX_SLICES);
    return [
      ...top,
      { id: "other", title: `${rest.length} other tasks`, minutes: rest.reduce((a, s) => a + s.minutes, 0), color: OTHER_COLOR },
    ];
  }, [data, tasks, colors]);

  const total = slices.reduce((a, s) => a + s.minutes, 0);

  // Legend hover pops the matching slice, exactly like hovering the ring does.
  const highlight = useCallback((index: number | null) => {
    setActive(index);
    const chart = chartRef.current;
    if (!chart) return;
    if (index === null) {
      chart.setActiveElements([]);
      chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
    } else {
      const el = chart.getDatasetMeta(0).data[index];
      const pos = el?.tooltipPosition(true) ?? { x: 0, y: 0 };
      chart.setActiveElements([{ datasetIndex: 0, index }]);
      chart.tooltip?.setActiveElements([{ datasetIndex: 0, index }], pos);
    }
    chart.update();
  }, []);

  const options = useMemo<ChartOptions<"doughnut">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      animation: theme.reducedMotion ? false : { duration: 600 },
      font: { family: theme.fontFamily },
      layout: { padding: 10 }, // room for the hovered slice to grow
      onHover: (_event, elements) => {
        const next = elements.length ? elements[0].index : null;
        setActive((cur) => (cur === next ? cur : next));
      },
      plugins: {
        legend: { display: false },
        // The ring's centre names the hovered slice (see below), so no floating tooltip.
        tooltip: { enabled: false },
      },
    }),
    [theme],
  );

  if (total === 0) {
    return <p className="py-10 text-center text-sm text-muted">No focus time in this period.</p>;
  }

  const hovered = active !== null ? slices[active] : null;

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative mx-auto my-3 h-52 w-52" aria-hidden="true">
        <Doughnut
          ref={chartRef}
          data={{
            labels: slices.map((s) => s.title),
            datasets: [
              {
                data: slices.map((s) => s.minutes),
                backgroundColor: slices.map((s) => s.color),
                borderColor: theme.panel,
                borderWidth: 3,
                borderRadius: 6,
                hoverOffset: 14,
                hoverBorderColor: theme.panel,
              },
            ],
          }}
          options={options}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-11 text-center">
          {hovered && (
            <span className="line-clamp-2 text-[13px] font-semibold leading-tight" style={{ color: hovered.color }}>
              {hovered.title}
            </span>
          )}
          <span className="text-2xl font-semibold tracking-tight">
            {formatDuration((hovered?.minutes ?? total) * 60)}
          </span>
          <span className="text-[11px] leading-tight text-muted">
            {hovered ? `${Math.round((hovered.minutes / total) * 100)}% of your time` : "in this period"}
          </span>
        </div>
      </div>

      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {slices.map((s, i) => (
          <li
            key={s.id}
            onMouseEnter={() => highlight(i)}
            onMouseLeave={() => highlight(null)}
            className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] transition-colors ${active === i ? "bg-neutral" : ""}`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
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
