export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { Suspense } from "react";
import { getUserSettings } from "@/actions/settings";
import { PageContainer } from "@/components/ui/PageContainer";
import { SettingsForm } from "@/components/settings/SettingsForm";
import SettingsLoading from "./loading";

export const metadata: Metadata = { title: "Settings" };

async function SettingsContent() {
  const settings = await getUserSettings();
  return (
    <PageContainer
      title="Settings"
      description="Durations, behaviour and sound. Changes apply to your next session."
      size="md"
    >
      <SettingsForm settings={settings} />
    </PageContainer>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsContent />
    </Suspense>
  );
}
