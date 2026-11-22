"use client";

import { useEffect, useState } from "react";

const R = 90;
const C = 2 * Math.PI * R;
const TOTAL = 25 * 60;
const START = 15 * 60 + 32;

/** The hero preview's ring: counts down for real, then loops. Sample only. */
export function LiveRing() {
  const [remaining, setRemaining] = useState(START);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setRemaining((r) => (r <= 1 ? TOTAL : r - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div className="relative h-48 w-48">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
        <circle cx="100" cy="100" r={R} fill="none" strokeWidth="9" className="stroke-track" />
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          className="hero-ring stroke-signal"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - remaining / TOTAL)}
          style={{ ["--ring-from" as string]: `${C}`, transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-semibold tabular-nums tracking-tight">
          {mm}:{ss}
        </span>
        <span className="text-xs text-muted">focusing</span>
      </div>
    </div>
  );
}
