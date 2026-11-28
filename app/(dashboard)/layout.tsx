import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getDashboardSummary } from "@/actions/sessions";
import { Sidebar } from "@/components/layout/Sidebar";
import { AppHeader } from "@/components/layout/AppHeader";
import { GuestBanner } from "@/components/layout/GuestBanner";
import { TimerProvider } from "@/components/providers/TimerProvider";
import { TimezoneSync } from "@/components/providers/TimezoneSync";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/");

  const summary = await getDashboardSummary();

  return (
    <div className="min-h-screen bg-page lg:flex">
      <TimezoneSync />
      <Sidebar
        user={session.user}
        goal={{ done: summary.todayDone, goal: summary.dailyGoal }}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader />
        {session.guest && <GuestBanner />}
        <TimerProvider key={session.guest?.workspaceVersion ?? session.user.id}>
          <main className="flex-1">{children}</main>
        </TimerProvider>
      </div>
    </div>
  );
}
