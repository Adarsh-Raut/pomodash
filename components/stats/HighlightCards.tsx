import { formatDuration } from "@/lib/utils";
import type { Consistency } from "@/actions/sessions";
import type { StatsPeriod } from "@/lib/stats";
import { GoalRing, MiniBars, Sparkline, StreakDots } from "./mini";

export function deltaText(
  current: number,
  previous: number,
  period: StatsPeriod,
  offset: number,
): string {
  if (previous <= 0) return current > 0 ? "No earlier data to compare" : "";
  const pct = Math.round(((current - previous) / previous) * 100);
  const word = offset === 0 ? `last ${period}` : "the period before";
  if (pct === 0) return `Same as ${word}`;
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)}% vs ${word}`;
}

interface Props {
  totalFocusTime: number;
  completedSessions: number;
  previousFocusTime: number;
  period: StatsPeriod;
  offset: number;
  trend: { minutes: number[]; sessions: number[] };
  consistency: Consistency;
}

export function HighlightCards({
  totalFocusTime,
  completedSessions,
  previousFocusTime,
  period,
  offset,
  trend,
  consistency,
}: Props) {
  const delta = deltaText(totalFocusTime, previousFocusTime, period, offset);

  return (
    <section aria-label="Highlights" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article className="relative min-h-44 overflow-hidden rounded-2xl bg-primary p-5 text-primary-content">
        <h2 className="text-[13px] font-medium">Focus time</h2>
        <p className="mt-1.5 text-4xl font-semibold tracking-tight">{formatDuration(totalFocusTime)}</p>
        {delta && <p className="mt-0.5 text-xs font-medium">{delta}</p>}
        <Sparkline values={trend.minutes} />
      </article>

      <article className="flex min-h-44 flex-col rounded-2xl border border-base-300 bg-base-100 p-5">
        <h2 className="text-[13px] text-muted">Sessions</h2>
        <p className="mt-1.5 text-4xl font-semibold tracking-tight">{completedSessions}</p>
        <MiniBars values={trend.sessions} />
      </article>

      <article className="flex min-h-44 flex-col rounded-2xl border border-base-300 bg-base-100 p-5">
        <h2 className="text-[13px] text-muted">Streak</h2>
        <p className="mt-1.5 text-4xl font-semibold tracking-tight">
          {consistency.currentStreak} {consistency.currentStreak === 1 ? "day" : "days"}
        </p>
        <StreakDots days={consistency.last7} />
      </article>

      <article className="flex min-h-44 items-center gap-4 rounded-2xl border border-base-300 bg-base-100 p-5">
        <GoalRing done={consistency.todayDone} goal={consistency.dailyGoal} />
        <div>
          <h2 className="text-[13px] text-muted">Today&apos;s goal</h2>
          <p className="mt-1 text-[32px] font-semibold tracking-tight">
            {consistency.todayDone}
            <span className="text-lg font-medium text-muted"> / {consistency.dailyGoal}</span>
          </p>
        </div>
      </article>
    </section>
  );
}
