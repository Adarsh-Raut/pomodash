export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { Suspense } from "react";
import { getConsistency, getStatsSnapshot } from "@/actions/sessions";
import { StatsShell } from "@/components/stats/StatsShell";
import StatsLoading from "./loading";

export const metadata: Metadata = { title: "Stats" };

async function StatsContent() {
  const [initialSnapshot, consistency] = await Promise.all([
    getStatsSnapshot("week", 0),
    getConsistency(),
  ]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Stats</h1>
        <p className="mt-1 text-sm text-muted">Your focus patterns, by day and by task.</p>
      </header>
      <StatsShell initialSnapshot={initialSnapshot} consistency={consistency} />
    </div>
  );
}

export default function StatsPage() {
  return (
    <Suspense fallback={<StatsLoading />}>
      <StatsContent />
    </Suspense>
  );
}
