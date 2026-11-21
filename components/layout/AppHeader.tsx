"use client";

import { usePathname } from "next/navigation";

const TITLES: Record<string, string> = {
  "/dashboard": "Timer",
  "/stats": "Stats",
  "/leaderboard": "Leaderboard",
  "/settings": "Settings",
};

export function AppHeader() {
  const pathname = usePathname();
  const title = TITLES[pathname] ?? "Pomodash";

  return (
    <div className="hidden h-16 shrink-0 items-center justify-between border-b border-base-300 px-8 lg:flex">
      <p className="text-sm font-medium text-muted">{title}</p>
      {pathname === "/dashboard" && (
        <p className="inline-flex items-center gap-2 text-[13px] text-muted">
          Start or pause
          <kbd className="rounded-md border border-base-300 bg-base-100 px-1.5 py-0.5 font-mono text-xs text-base-content">
            Space
          </kbd>
        </p>
      )}
    </div>
  );
}
