"use client";

import { useEffect, useState } from "react";
import { getDashboardSummary } from "@/actions/sessions";

export function DailyGoal({ done, goal }: { done: number; goal: number }) {
  // Server values by default; a live refresh (after a session is saved) wins
  // until the server sends newer props.
  const [live, setLive] = useState<{ done: number; goal: number } | null>(null);
  const [seen, setSeen] = useState({ done, goal });
  if (seen.done !== done || seen.goal !== goal) {
    setSeen({ done, goal });
    setLive(null);
  }
  const value = live ?? { done, goal };

  useEffect(() => {
    const refresh = async () => {
      try {
        const s = await getDashboardSummary();
        setLive({ done: s.todayDone, goal: s.dailyGoal });
      } catch {}
    };
    window.addEventListener("pomodoro-session-saved", refresh);
    return () => window.removeEventListener("pomodoro-session-saved", refresh);
  }, []);

  const pct = Math.min(100, Math.round((value.done / Math.max(1, value.goal)) * 100));

  return (
    <div className="rounded-xl border border-base-300 bg-base-100 p-3">
      <div className="flex items-center justify-between text-[13px] text-muted">
        <span>Daily goal</span>
        <span className="font-mono tabular-nums">
          {value.done}/{value.goal}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Daily goal progress"
        aria-valuemin={0}
        aria-valuemax={value.goal}
        aria-valuenow={Math.min(value.done, value.goal)}
        className="mt-2.5 h-1 overflow-hidden rounded-full bg-track"
      >
        <div
          className="h-full rounded-full bg-signal transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
