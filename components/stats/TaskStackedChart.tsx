"use client";

import { LayoutGrid } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatDuration } from "@/lib/utils";

interface TaskStackedChartProps {
  data: DayTaskData[];
  tasks: { id: string; title: string }[];
  emptyMessage?: string;
}

export interface DayTaskData {
  date: string;
  [taskId: string]: number | string;
}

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

interface TooltipEntry {
  value?: number;
  dataKey: string;
  fill: string;
  name: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;

  const total = payload.reduce(
    (acc: number, p) => acc + (p.value || 0),
    0,
  );
  if (total === 0) return null; // don't show tooltip for empty bars

  return (
    <div
      style={{
        background: "var(--color-base-100)",
        border: "1px solid var(--color-base-300)",
        color: "var(--color-base-content)",
        borderRadius: 12,
        padding: "12px 16px",
        minWidth: 180,
      }}
    >
      <p style={{ color: "var(--muted)", fontSize: 11, marginBottom: 8 }}>
        {label}
      </p>
      {payload
        .filter((p) => p.value && p.value > 0)
        .reverse()
        .map((p) => (
          <div
            key={p.dataKey}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 4,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: p.fill,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                color: "var(--color-base-content)",
                fontSize: 12,
                flex: 1,
                maxWidth: 120,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {p.name}
            </span>
            <span
              style={{
                color: p.fill,
                fontWeight: 700,
                fontSize: 12,
                fontFamily: "monospace",
              }}
            >
              {formatDuration((p.value ?? 0) * 60)}
            </span>
          </div>
        ))}
      <div
        style={{
          borderTop: "1px solid var(--color-base-300)",
          marginTop: 8,
          paddingTop: 8,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span style={{ color: "var(--muted)", fontSize: 11 }}>Total</span>
        <span
          style={{
            color: "var(--color-base-content)",
            fontWeight: 700,
            fontSize: 12,
            fontFamily: "monospace",
          }}
        >
          {formatDuration(total * 60)}
        </span>
      </div>
    </div>
  );
}

export function TaskStackedChart({
  data,
  tasks,
  emptyMessage = "No sessions found.",
}: TaskStackedChartProps) {
  // Check if there's any actual data (not just empty rows)
  const hasData =
    tasks.length > 0 &&
    data.some((row) => tasks.some((task) => (row[task.id] as number) > 0));

  if (!hasData) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted">
        <LayoutGrid className="h-8 w-8" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-sm">{emptyMessage}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          margin={{ top: 5, right: 5, left: -10, bottom: 5 }}
        >
          <defs>
            {tasks.map((task, i) => (
              <linearGradient
                key={task.id}
                id={`grad-${task.id}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor={COLORS[i % COLORS.length]}
                  stopOpacity={1}
                />
                <stop
                  offset="100%"
                  stopColor={COLORS[i % COLORS.length]}
                  stopOpacity={0.65}
                />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--track)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            unit="m"
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ fill: "var(--track)", opacity: 0.4 }}
          />
          {tasks.map((task, i) => (
            <Bar
              key={task.id}
              dataKey={task.id}
              name={task.title}
              stackId="focus"
              fill={`url(#grad-${task.id})`}
              radius={i === tasks.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              maxBarSize={64}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-3 px-1">
        {tasks.map((task, i) => (
          <div key={task.id} className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ background: COLORS[i % COLORS.length] }}
            />
            <span className="max-w-[140px] truncate text-xs text-muted">
              {task.title}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
