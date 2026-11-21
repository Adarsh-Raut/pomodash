import Link from "next/link";
import { Logo } from "@/components/layout/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-page px-4 text-center text-base-content">
      <Logo href="/" />
      <div>
        <p className="font-mono text-sm text-signal-text">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
        <p className="mt-2 text-muted">The link may be old, or the page may have moved.</p>
      </div>
      <Link href="/dashboard" className="btn btn-primary h-12 rounded-xl px-6">
        Go to the timer
      </Link>
    </main>
  );
}
