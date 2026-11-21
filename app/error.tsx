"use client";

import { useEffect } from "react";
import { Logo } from "@/components/layout/Logo";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-page px-4 text-center text-base-content">
      <Logo href="/" />
      <div role="alert">
        <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-muted">We couldn&apos;t load this page. Your saved sessions are safe.</p>
      </div>
      <button type="button" onClick={reset} className="btn btn-primary h-12 rounded-xl px-6">
        Try again
      </button>
    </main>
  );
}
