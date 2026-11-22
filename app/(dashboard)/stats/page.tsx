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
