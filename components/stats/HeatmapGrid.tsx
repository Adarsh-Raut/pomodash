"use client";

import { useState } from "react";
import type { Consistency } from "@/actions/sessions";
import { HEATMAP_WEEKS } from "@/lib/heatmap";

const ROW_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

function dayTitle(key: string, count: number) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return { date, text: count === 0 ? "No pomodoros" : `${count} pomodoro${count === 1 ? "" : "s"}` };
}

type Hover = { key: string; count: number; left: number; top: number };

export function HeatmapGrid({ data }: { data: Consistency }) {
  const [hover, setHover] = useState<Hover | null>(null);

  return (
    <div className="flex gap-2.5">
      <div className="flex flex-col pt-[23px] text-[11px] text-muted" aria-hidden="true">
        {ROW_LABELS.map((l, i) => (
          <span key={i} className="flex flex-1 items-center">{l}</span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className="grid h-[18px] gap-[5px] text-[11px] text-muted"
          style={{ gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {data.monthLabels.map((m, i) => (
            <span key={i} className="whitespace-nowrap">{m}</span>
          ))}
        </div>

        <div className="relative" onMouseLeave={() => setHover(null)}>
          <div
            role="img"
            aria-label={`Heatmap of pomodoros per day over the last ${HEATMAP_WEEKS} weeks. ${data.activeDays} active days.`}
            className="grid grid-flow-col gap-[5px]"
            style={{ gridTemplateRows: "repeat(7, auto)", gridAutoColumns: "minmax(0, 1fr)" }}
          >
            {data.cells.map((c) => (
              <div
                key={c.key}
                onMouseEnter={(e) =>
                  !c.future &&
                  setHover({
                    key: c.key,
                    count: c.count,
                    left: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2,
                    top: e.currentTarget.offsetTop,
                  })
                }
                className={`aspect-square rounded-[4px] transition-transform duration-150 ${c.future ? "" : "hover:scale-110 hover:ring-2 hover:ring-signal-text/70"}`}
                style={{ background: c.future ? "transparent" : `var(--heat-${c.level})` }}
              />
            ))}
          </div>

          {hover && (
            <div
              role="presentation"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-base-300 bg-base-100 px-3 py-2 text-xs shadow-xl"
              style={{ left: hover.left, top: hover.top - 8 }}
            >
              <span className="block text-muted">{dayTitle(hover.key, hover.count).date}</span>
              <span className="font-semibold">{dayTitle(hover.key, hover.count).text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
