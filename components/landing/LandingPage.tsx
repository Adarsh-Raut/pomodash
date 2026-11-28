import Link from "next/link";
import { Logo, LogoMark } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { SignInButton } from "./SignInButton";
import { GuestCta } from "./GuestCta";
import { DevLogin } from "./DevLogin";
import { LiveRing } from "./LiveRing";
import { Reveal } from "./Reveal";

const FEATURES = [
  {
    title: "A timer that keeps real time",
    body: "It counts from the wall clock, so it stays accurate in a background tab, and a bell rings when the session ends.",
  },
  {
    title: "Tasks with estimates",
    body: "Pick what you are working on, estimate the pomodoros, and see done versus planned at a glance.",
  },
  {
    title: "Stats in your own time zone",
    body: "Days, weeks and streaks follow your calendar, so a late-night session counts for the day you worked.",
  },
  {
    title: "Nothing gets lost",
    body: "If you stop early or close the tab, the time you focused is saved as a partial session.",
  },
  {
    title: "A friendly weekly leaderboard",
    body: "See who focused the most in the last seven days. Only completed sessions count.",
  },
] as const;

const STEPS = [
  { n: "01", title: "Pick a task", body: "Add what you need to do and estimate how many pomodoros it takes." },
  { n: "02", title: "Start the timer", body: "25 minutes by default, fully adjustable. Space starts and pauses it." },
  { n: "03", title: "Review your week", body: "Watch your streak grow and see focus time by task." },
] as const;

const WEEK = [
  { d: "M", n: 6 },
  { d: "T", n: 8 },
  { d: "W", n: 4 },
  { d: "T", n: 7 },
  { d: "F", n: 5 },
  { d: "S", n: 2 },
  { d: "S", n: 3 },
];

/** A static, honest preview of the real timer screen. Sample data. */
function HeroPreview() {
  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label="Preview of the Pomodash timer: 15:32 remaining in a focus session, with an up-next task list and weekly bars. Sample data."
        className="overflow-hidden rounded-2xl border border-base-300 bg-page shadow-2xl shadow-black/20"
      >
        <div className="flex items-center gap-1.5 border-b border-base-300 bg-side px-4 py-3" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-base-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-base-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-base-300" />
        </div>
        <div className="grid sm:grid-cols-[1fr_13rem]" aria-hidden="true">
          <div className="flex flex-col items-center gap-5 px-6 py-8">
            <div className="flex gap-0.5 rounded-xl border border-base-300 bg-side p-[3px] text-xs font-medium">
              <span className="rounded-lg bg-neutral px-3 py-2 text-neutral-content">Focus</span>
              <span className="px-3 py-2 text-muted">Short Break</span>
              <span className="px-3 py-2 text-muted">Long Break</span>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-signal" />
              Write the project brief
            </p>
            <LiveRing />
            <span className="rounded-xl bg-primary px-10 py-3 text-sm font-semibold text-primary-content">Pause</span>
          </div>
          <div className="hidden flex-col gap-5 border-l border-base-300 p-4 sm:flex">
            <div>
              <p className="mb-2 text-xs font-semibold">Up next</p>
              {["Write the project brief", "Review pull requests", "Plan next week"].map((t, i) => (
                <div key={t} className={`flex items-center gap-2 border-t border-base-300 py-2.5 text-xs ${i === 0 ? "-mx-2 rounded-md border-t-0 bg-neutral px-2" : ""}`}>
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full border ${i === 0 ? "border-signal bg-signal animate-pulse" : "border-muted"}`} />
                  <span className="min-w-0 flex-1 truncate">{t}</span>
                  <span className="font-mono text-muted">{[2, 0, 0][i]}/{[4, 3, 2][i]}</span>
                </div>
              ))}
            </div>
            <div>
              <p className="mb-3 text-xs font-semibold">This week</p>
              <div className="flex h-16 items-end gap-1.5">
                {WEEK.map((w, i) => (
                  <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className={`bar-grow w-full rounded-sm ${i === 6 ? "bg-signal" : "bg-base-300"}`} style={{ height: `${(w.n / 8) * 100}%`, animationDelay: `${0.7 + i * 0.07}s` }} />
                    <span className="text-[9px] text-muted">{w.d}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">Sample data, not a real account.</figcaption>
    </figure>
  );
}

const primaryButton = "btn btn-primary h-13 rounded-xl px-7 text-base font-semibold shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5";

export function LandingPage({ guestDemoEnabled }: { guestDemoEnabled: boolean }) {
  return (
    <div className="min-h-screen bg-page text-base-content">
      <DevLogin />

      <header className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center gap-x-1 gap-y-1 px-3 py-2 sm:px-8">
        <Logo href="/" className="shrink-0" />
        <nav aria-label="Main" className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <a href="#features" className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted hover:text-base-content sm:inline-flex">
            Features
          </a>
          <a href="#how-it-works" className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted hover:text-base-content sm:inline-flex">
            How it works
          </a>
          <ThemeToggle className="shrink-0" />
          {guestDemoEnabled && (
            <GuestCta alignErrorRight className="btn btn-primary h-11 rounded-xl px-2 text-sm font-semibold sm:px-4" />
          )}
          <SignInButton className="btn h-11 rounded-xl border-base-300 bg-transparent px-2 text-sm font-medium hover:bg-base-100 sm:px-4">
            Sign in
          </SignInButton>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20">
          <div>
            <h1 className="rise text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Focus in 25-minute blocks. Know where your time went.
            </h1>
            <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-muted" style={{ animationDelay: "0.12s" }}>
              Pomodash is a Pomodoro timer with tasks, weekly stats and streaks that follow your time zone. Calm, quick and out of your way.
            </p>
            <div className="rise mt-8 flex flex-wrap items-center gap-4" style={{ animationDelay: "0.24s" }}>
              {guestDemoEnabled && <GuestCta className={primaryButton} />}
              <SignInButton className={guestDemoEnabled
                ? "btn h-13 rounded-xl border-base-300 bg-transparent px-5 text-base font-medium hover:bg-base-100"
                : primaryButton}>
                Continue with Google
              </SignInButton>
              <a href="#how-it-works" className="inline-flex min-h-11 items-center text-sm font-medium text-signal-text underline underline-offset-4 hover:no-underline">
                See how it works
              </a>
            </div>
            <p className="rise mt-4 text-sm text-muted" style={{ animationDelay: "0.32s" }}>
              {guestDemoEnabled ? "The demo includes sample tasks and focus history. No account needed." : "Sign in with your Google account. Nothing to install."}
            </p>
          </div>
          <div className="rise" style={{ animationDelay: "0.2s" }}>
            <HeroPreview />
          </div>
        </section>

        {/* Features: a ruled list, not a card grid */}
        <section id="features" aria-labelledby="features-heading" className="border-t border-base-300 bg-side">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
            <Reveal>
              <h2 id="features-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
                The small things that make a timer worth keeping open
              </h2>
            </Reveal>
            <ul className="m-0 list-none p-0">
              {FEATURES.map((f, i) => (
                <Reveal as="li" key={f.title} delay={i * 0.07} className="border-t border-base-300 py-6 first:border-t-0 first:pt-0">
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{f.body}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-8">
          <Reveal>
            <h2 id="how-heading" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Three steps from a blank list to a finished pomodoro
            </h2>
          </Reveal>
          <ol className="m-0 mt-12 grid list-none gap-10 p-0 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 0.12} className="step border-t-2 border-signal pt-5">
                <span className="font-mono text-sm text-signal-text">{s.n}</span>
                <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* Closing call to action */}
        <section className="border-t border-base-300 bg-side">
          <Reveal className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <LogoMark size={40} />
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ready for your first pomodoro?</h2>
            </div>
            {guestDemoEnabled ? <GuestCta className={primaryButton} /> : (
              <SignInButton className={primaryButton}>Continue with Google</SignInButton>
            )}
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-base-300">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-8">
          <span>
            © {new Date().getFullYear()} Pomodash · Made by{" "}
            <a
              href="https://adarshraut.vercel.app"
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-base-content"
            >
              Adarsh Raut
            </a>
          </span>
          <Link href="/" className="inline-flex min-h-11 items-center hover:text-base-content">
            Back to top
          </Link>
        </div>
      </footer>
    </div>
  );
}
