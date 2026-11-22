"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

const SEED_EMAILS = [
  "alice", "bob", "priya", "james", "yuki", "sofia",
  "omar", "lena", "mateo", "aisha", "noah", "hana",
].map(
  (n) => `${n}@example.com`,
);

/**
 * Local-only quick login. Needs NEXT_PUBLIC_DEV_LOGIN=1 and renders nothing in
 * a production build (NODE_ENV is inlined, so this is dead code there).
 */
export function DevLogin() {
  const [email, setEmail] = useState(SEED_EMAILS[0]);

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_DEV_LOGIN !== "1"
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-2 right-2 z-50 flex items-center gap-2 rounded-xl border border-dashed border-warning bg-base-100 p-3 text-sm text-base-content">
      <label htmlFor="dev-login-user">Dev login</label>
      <select
        id="dev-login-user"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="select h-11"
        aria-label="Dev user"
      >
        {SEED_EMAILS.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="Dev sign in"
        className="btn btn-warning h-11"
        onClick={() =>
          signIn("dev-login", { email, callbackUrl: "/dashboard" })
        }
      >
        Sign in
      </button>
    </div>
  );
}
