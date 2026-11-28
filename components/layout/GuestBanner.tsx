"use client";

import { useState } from "react";
import { resetDemo } from "@/actions/guest";
import { SignInButton } from "@/components/landing/SignInButton";

export function GuestBanner() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function reset() {
    if (!window.confirm("Reset the demo and replace your changes with the sample data?")) return;
    setPending(true);
    setMessage("");
    try {
      setMessage(await resetDemo() ? "Demo reset." : "This demo has expired.");
    } catch {
      setMessage("Couldn’t reset the demo. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-label="Guest demo" className="border-b border-base-300 bg-base-100 px-4 py-3 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm font-semibold">Guest demo</p>
          <p className="mt-0.5 text-sm text-muted">
            Your workspace expires 24 hours after you start. Google sign-in opens your own workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={reset} className="btn btn-ghost h-11 rounded-xl px-3 text-sm">
            {pending ? "Resetting…" : "Reset demo"}
          </button>
          <SignInButton className="btn h-11 rounded-xl border-base-300 bg-transparent px-3 text-sm hover:bg-base-300">
            Sign in with Google
          </SignInButton>
        </div>
      </div>
      <p role="status" className={message ? "mt-2 text-sm" : "sr-only"}>{message}</p>
    </section>
  );
}
