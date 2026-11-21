"use client";

import { useEffect } from "react";
import { useTimerContext } from "@/components/providers/TimerProvider";
import { TimerDisplay } from "./TimerDisplay";
import { TimerControls } from "./TimerControls";
import { SessionTypeSelector } from "./SessionTypeSelector";
import type { UserSettings } from "@/types";
import { cn } from "@/lib/utils";

interface TimerCardProps {
  settings: UserSettings;
  activeTaskId: string | null;
  activeTaskTitle?: string | null;
}

const modeConfig = {
  focus: { textColor: "text-signal-text" },
  short_break: { textColor: "text-secondary" },
  long_break: { textColor: "text-accent" },
};

export function TimerCard({
  settings,
  activeTaskId,
  activeTaskTitle,
}: TimerCardProps) {
  const {
    state,
    setSettings,
    setActiveTaskId,
    start,
    pause,
    resume,
    reset,
    skip,
    setMode,
  } = useTimerContext();

  // Sync settings and activeTaskId into context
  useEffect(() => {
    setSettings(settings);
  }, [settings, setSettings]);
  useEffect(() => {
    setActiveTaskId(activeTaskId);
  }, [activeTaskId, setActiveTaskId]);

  useEffect(() => {
    if (state.status === "running" || state.status === "paused") {
      const minutes = Math.floor(state.timeRemaining / 60);
      const seconds = state.timeRemaining % 60;
      const time = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      const label =
        state.mode === "focus"
          ? activeTaskTitle
            ? `— ${activeTaskTitle}`
            : "— Pomodash"
          : state.mode === "short_break"
            ? "— Short Break"
            : "— Long Break";
      document.title = `${time} ${label}`;
    } else {
      document.title = "Pomodash — Stay Focused";
    }
  }, [state.timeRemaining, state.status, state.mode, activeTaskTitle]);

  const totalDuration =
    state.mode === "focus"
      ? settings.focusDuration
      : state.mode === "short_break"
        ? settings.shortBreakDuration
        : settings.longBreakDuration;

  const canStart = !!activeTaskId;
  const config = modeConfig[state.mode];

  // Space starts / pauses / resumes — unless the user is typing or focused on
  // a control (Space already activates a focused button).
  const { status } = state;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, button, a, summary, [contenteditable='true']")) return;
      if (!canStart && status === "idle") return;
      e.preventDefault();
      if (status === "idle" || status === "completed") start();
      else if (status === "running") pause();
      else resume();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canStart, status, start, pause, resume]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-7">
      <SessionTypeSelector
        currentMode={state.mode}
        onModeChange={setMode}
        disabled={state.status === "running"}
      />

      <div className="flex items-center justify-center gap-2 text-sm text-muted">
        {activeTaskTitle ? (
          <>
            <span className="h-2 w-2 shrink-0 rounded-full bg-signal" aria-hidden="true" />
            <span className="max-w-xs truncate font-medium">{activeTaskTitle}</span>
          </>
        ) : (
          <span>No task selected</span>
        )}
      </div>

      <TimerDisplay
        timeRemaining={state.timeRemaining}
        totalDuration={totalDuration}
        status={state.status}
        mode={state.mode}
      />

      <ul
        aria-label="Pomodoros in this cycle"
        className="flex list-none justify-center gap-2.5 p-0"
      >
        {Array.from({ length: settings.longBreakInterval }).map((_, i) => {
          const done = i < state.completedPomodoros % settings.longBreakInterval;
          return (
            <li
              key={i}
              aria-label={done ? "Done" : "Pending"}
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-colors duration-300",
                done ? "bg-signal" : "bg-track",
              )}
            />
          );
        })}
      </ul>

      {!canStart && state.status === "idle" ? (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled
            className="btn h-13 min-w-52 rounded-xl border-base-300 bg-base-100 text-base text-muted"
          >
            Select a task first
          </button>
          <p className="text-xs text-muted">Pick a task on the right to begin focusing</p>
        </div>
      ) : (
        <TimerControls
          status={state.status}
          onStart={start}
          onPause={pause}
          onResume={resume}
          onReset={reset}
          onSkip={skip}
        />
      )}

      {state.status === "completed" && (
        <p role="status" className={cn("text-center text-sm font-medium", config.textColor)}>
          {state.mode === "focus"
            ? "Nice work. Take a break."
            : "Break over. Ready to focus?"}
        </p>
      )}
    </div>
  );
}
