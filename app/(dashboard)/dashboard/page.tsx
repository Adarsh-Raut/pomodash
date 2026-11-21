export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { Suspense } from "react";
import { getUserSettings } from "@/actions/settings";
import { getDashboardSummary } from "@/actions/sessions";
import { getTasks } from "@/actions/tasks";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import DashboardLoading from "./loading";

export const metadata: Metadata = { title: "Timer" };

async function DashboardContent() {
  const [settings, tasks, summary] = await Promise.all([
    getUserSettings(),
    getTasks(),
    getDashboardSummary(),
  ]);

  return <DashboardClient settings={settings} initialTasks={tasks} summary={summary} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
