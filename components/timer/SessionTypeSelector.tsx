// src/components/timer/SessionTypeSelector.tsx
"use client";

import { cn } from "@/lib/utils";
import type { TimerMode } from "@/types";

interface SessionTypeSelectorProps {
  currentMode: TimerMode;
  onModeChange: (mode: TimerMode) => void;
  disabled: boolean;
}

const modes: { value: TimerMode; label: string }[] = [
  { value: "focus", label: "Focus" },
  { value: "short_break", label: "Short Break" },
  { value: "long_break", label: "Long Break" },
];

export function SessionTypeSelector({
  currentMode,
  onModeChange,
  disabled,
}: SessionTypeSelectorProps) {
  return (
    <div className="flex justify-center">
      <div
        role="group"
        aria-label="Session type"
        className="flex items-center gap-0.5 rounded-xl border border-base-300 bg-side p-[3px]"
      >
        {modes.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => !disabled && onModeChange(value)}
            disabled={disabled}
            aria-pressed={currentMode === value}
            className={cn(
              "min-h-11 rounded-lg px-4 text-sm font-medium transition-colors",
              currentMode === value
                ? "bg-neutral text-neutral-content"
                : "text-muted hover:text-base-content",
              disabled && currentMode !== value && "cursor-not-allowed opacity-60",
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
