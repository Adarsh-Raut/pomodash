import type { DashboardSummary } from "@/actions/sessions";

export function WeekBars({ week }: { week: DashboardSummary["week"] }) {
  const max = Math.max(8, ...week.map((d) => d.count));
  return (
    <section aria-labelledby="week-heading">
      <h2 id="week-heading" className="mb-4 text-sm font-semibold">
        This week
      </h2>
      <div className="grid h-24 grid-cols-7 items-end gap-2">
        {week.map((d) => (
          <div
            key={d.key}
            role="img"
            aria-label={`${d.label}: ${d.count} pomodoro${d.count === 1 ? "" : "s"}`}
            className="flex h-full flex-col items-center justify-end gap-2"
          >
            <div
              className={d.isToday ? "w-full rounded bg-signal" : "w-full rounded bg-base-300"}
              style={{ height: `${Math.max(4, Math.round((d.count / max) * 100))}%` }}
            />
            <span className="text-[11px] text-muted">{d.label.slice(0, 1)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
