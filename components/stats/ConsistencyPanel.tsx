import type { Consistency } from "@/actions/sessions";
import { HEATMAP_WEEKS } from "@/lib/heatmap";

const ROW_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

function dayTitle(key: string, count: number) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${date}: ${count} pomodoro${count === 1 ? "" : "s"}`;
}

export function ConsistencyPanel({ data }: { data: Consistency }) {
  const stats = [
    { label: "Longest streak", value: `${data.longestStreak} ${data.longestStreak === 1 ? "day" : "days"}` },
    { label: "Active days", value: `${data.activeDays} of ${data.daysElapsed}` },
    { label: "Best weekday", value: data.bestWeekday ?? "—", accent: true },
  ];

  return (
    <section aria-labelledby="consistency-heading" className="rounded-2xl border border-base-300 bg-base-100 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="consistency-heading" className="text-sm font-semibold">
          Consistency
        </h2>
        <span className="text-xs text-muted">Pomodoros per day · last {HEATMAP_WEEKS} weeks</span>
      </div>

      <div className="mt-5 flex flex-wrap items-start gap-7">
        <dl className="grid w-full gap-4 sm:w-40">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className={`mt-0.5 text-[22px] font-semibold tracking-tight ${s.accent ? "text-signal-text" : ""}`}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="min-w-0 flex-1 basis-[420px]">
          <div className="flex gap-2.5">
            <div className="flex flex-col justify-between pt-[23px] text-[11px] text-muted" aria-hidden="true">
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
              <div
                role="img"
                aria-label={`Heatmap of pomodoros per day over the last ${HEATMAP_WEEKS} weeks. ${data.activeDays} active days.`}
                className="grid grid-flow-col gap-[5px]"
                style={{ gridTemplateRows: "repeat(7, auto)", gridAutoColumns: "minmax(0, 1fr)" }}
              >
                {data.cells.map((c) => (
                  <div
                    key={c.key}
                    title={c.future ? undefined : dayTitle(c.key, c.count)}
                    className="aspect-square rounded-[4px]"
                    style={{ background: c.future ? "transparent" : `var(--heat-${c.level})` }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-end gap-1.5 text-[11px] text-muted" aria-hidden="true">
            Less
            {[0, 1, 2, 3, 4].map((l) => (
              <span key={l} className="h-3 w-3 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />
            ))}
            More
          </div>
        </div>
      </div>
    </section>
  );
}
