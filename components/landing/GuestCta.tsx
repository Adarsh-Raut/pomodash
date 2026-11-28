"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

export function GuestCta({
  className,
  alignErrorRight = false,
}: {
  className: string;
  alignErrorRight?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function startDemo() {
    setPending(true);
    setFailed(false);
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const result = await signIn("guest", { timeZone, redirect: false, redirectTo: "/dashboard" });
      if (result?.ok && !result.error) {
        window.location.assign("/dashboard");
        return;
      }
    } catch {}
    setFailed(true);
    setPending(false);
  }

  return (
    <div className="relative">
      <button type="button" className={className} onClick={startDemo} disabled={pending}>
        {pending ? "Starting…" : "Try the demo"}
      </button>
      {failed && (
        <p role="alert" className={`absolute top-full z-30 mt-2 w-52 rounded-lg border border-base-300 bg-base-100 px-3 py-2 text-sm shadow-md ${alignErrorRight ? "right-0" : "left-0"}`}>
          Demo unavailable. Please try again in a moment.
        </p>
      )}
    </div>
  );
}
