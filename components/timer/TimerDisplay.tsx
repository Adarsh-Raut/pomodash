"use client";

import { formatTime } from "@/lib/utils";
import type { TimerStatus, TimerMode } from "@/types";

interface TimerDisplayProps {
  timeRemaining: number;
  totalDuration: number;
  status: TimerStatus;
  mode: TimerMode;
}

const RADIUS = 90;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerDisplay({
  timeRemaining,
  totalDuration,
  status,
  mode,
}: TimerDisplayProps) {
  // Guard against division by zero or mismatched state on first render
  const safeTotal = totalDuration > 0 ? totalDuration : 1;
  const safeRemaining = Math.min(timeRemaining, safeTotal);
  const progress = safeRemaining / safeTotal;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  const strokeColor =
    mode === "focus"
      ? "stroke-signal"
      : mode === "short_break"
        ? "stroke-secondary"
        : "stroke-accent";

  const statusLabel =
    status === "running"
      ? mode === "focus"
        ? "focusing"
        : mode === "short_break"
          ? "short break"
          : "long break"
      : status === "paused"
        ? "paused"
        : status === "completed"
          ? "done"
          : "ready";

  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;

  return (
    <div className="flex justify-center">
      <div
        className="relative h-72 w-72 max-w-full sm:h-80 sm:w-80"
        role="img"
        aria-label={`${minutes} minutes ${seconds} seconds remaining, ${statusLabel}`}
      >
        <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={RADIUS} fill="none" className="stroke-track" strokeWidth="9" />
          <circle
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            className={strokeColor}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            style={{
              transition: status === "running" ? "stroke-dashoffset 500ms linear" : "none",
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1" aria-hidden="true">
          <span className="text-6xl font-semibold tabular-nums tracking-tight text-base-content sm:text-7xl">
            {formatTime(timeRemaining)}
          </span>
          <span className="text-sm text-muted">{statusLabel}</span>
        </div>
      </div>
    </div>
  );
}
