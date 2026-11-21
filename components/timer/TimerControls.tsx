// src/components/timer/TimerControls.tsx
"use client";

import { RotateCcw, SkipForward } from "lucide-react";
import type { TimerStatus } from "@/types";

interface TimerControlsProps {
  status: TimerStatus;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSkip: () => void;
}

export function TimerControls({
  status,
  onStart,
  onPause,
  onResume,
  onReset,
  onSkip,
}: TimerControlsProps) {
  return (
    <div className="flex items-center justify-center gap-3">
      {status !== "idle" && (
        <button
          type="button"
          onClick={onReset}
          className="btn btn-ghost h-12 w-12 rounded-xl border border-base-300 p-0"
          aria-label="Reset timer"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
      )}

      <button
        type="button"
        onClick={
          status === "idle" || status === "completed"
            ? onStart
            : status === "running"
              ? onPause
              : onResume
        }
        className="btn btn-primary h-13 min-w-52 rounded-xl text-base font-semibold shadow-lg shadow-primary/25"
        aria-label={status === "running" ? "Pause timer" : "Start timer"}
      >
        {status === "idle" && "Start"}
        {status === "running" && "Pause"}
        {status === "paused" && "Resume"}
        {status === "completed" && "Start next"}
      </button>

      {(status === "running" || status === "paused") && (
        <button
          type="button"
          onClick={onSkip}
          className="btn btn-ghost h-12 w-12 rounded-xl border border-base-300 p-0"
          aria-label="Skip to next session"
        >
          <SkipForward className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
