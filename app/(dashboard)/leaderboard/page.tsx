export const revalidate = 300;

import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { Trophy } from "lucide-react";
import { getLeaderboard } from "@/actions/sessions";
import { formatDuration } from "@/lib/utils";
import { PageContainer } from "@/components/ui/PageContainer";
import LeaderboardLoading from "./loading";

export const metadata: Metadata = { title: "Leaderboard" };

async function LeaderboardContent() {
  const { entries, demoScore } = await getLeaderboard();

  return (
    <PageContainer
      title="Leaderboard"
      description="Top focus time in the last 7 days. Completed sessions only."
      size="md"
    >
      {demoScore && (
        <section aria-labelledby="demo-score" className="mb-5 rounded-2xl border border-base-300 bg-base-100 p-5">
          <h2 id="demo-score" className="text-base font-semibold">Your demo score</h2>
          <p className="mt-1 text-sm text-muted">Guest demo · Visible only to you</p>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-muted">Sessions</dt>
              <dd className="mt-1 font-mono tabular-nums">{demoScore.sessionsCompleted}</dd>
            </div>
            <div>
              <dt className="text-muted">Focus time</dt>
              <dd className="mt-1 font-mono tabular-nums">{formatDuration(demoScore.totalFocusTime)}</dd>
            </div>
          </dl>
        </section>
      )}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-base-300 bg-base-100 px-6 py-16 text-center">
          <Trophy className="h-8 w-8 text-muted" aria-hidden="true" />
          <h2 className="mt-4 text-base font-semibold">No sessions yet</h2>
          <p className="mt-1 text-sm text-muted">
            {demoScore ? "Account rankings will appear here as focus sessions are completed." : "Complete a focus session to get on the board."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-base-300 bg-base-100" tabIndex={0} role="region" aria-label="Leaderboard table">
          <table className="table w-full">
            <caption className="sr-only">Focus time ranking for the last 7 days</caption>
            <thead>
              <tr className="border-base-300 text-xs text-muted">
                <th scope="col" className="w-14">Rank</th>
                <th scope="col">Name</th>
                <th scope="col" className="text-right">Sessions</th>
                <th scope="col" className="text-right">Focus time</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={entry.userId}
                  aria-current={entry.isCurrentUser ? "true" : undefined}
                  className={entry.isCurrentUser ? "border-base-300 bg-neutral" : "border-base-300"}
                >
                  <td className="font-mono text-sm tabular-nums text-muted">{entry.rank}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral text-xs font-semibold text-neutral-content">
                        {entry.image ? (
                          <Image
                            src={entry.image}
                            alt=""
                            width={32}
                            height={32}
                            quality={50}
                            sizes="32px"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          entry.name[0]?.toUpperCase()
                        )}
                      </span>
                      <span className="text-sm font-medium">
                        {entry.name}
                        {entry.isCurrentUser && <span className="ml-2 text-xs font-normal text-signal-text">(you)</span>}
                      </span>
                    </div>
                  </td>
                  <td className="text-right text-sm tabular-nums">{entry.sessionsCompleted}</td>
                  <td className="text-right font-mono text-sm tabular-nums text-signal-text">
                    {formatDuration(entry.totalFocusTime)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-center text-xs text-muted">Refreshes every 5 minutes</p>
    </PageContainer>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<LeaderboardLoading />}>
      <LeaderboardContent />
    </Suspense>
  );
}
