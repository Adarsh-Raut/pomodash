# Pomodash

> A calm Pomodoro timer with tasks, weekly stats and streaks that follow your time zone.

**[Live site](https://pomodashpomo.vercel.app)** · Next.js 16 · React 19 · Prisma 7 · Tailwind 4

![Pomodash landing page with the Try the demo button](docs/screenshots/landing.webp)

Pomodash is the Pomodoro technique without the noise: pick a task, focus for 25 minutes, take a break, and watch your week add up.

| Timer | Stats |
| --- | --- |
| ![Guest demo timer and tasks in the dark theme](docs/screenshots/timer.webp) | ![Guest demo stats with a consistency heatmap and task charts](docs/screenshots/stats.webp) |

The same screens in the light theme:

![Guest demo timer and tasks in the light theme](docs/screenshots/timer-light.webp)

*Screenshots show a guest workspace with sample tasks and focus history.*

---

## Features

- **Guest demo**: click **Try the demo** to open a private workspace with sample tasks, focus history and stats. The workspace expires 24 hours after it starts. You can reset it to the sample data or sign in with Google to open your own workspace.
- **Timer**: focus, short break and long break, with durations, long-break interval and auto-start you can change. It counts from the wall clock, so it stays accurate in a background tab. A bell rings the moment a session ends, and **Space** starts and pauses it.
- **Never loses time**: if you reset, skip, pause and close the tab, or switch modes, the time you focused is saved as a partial session. Each run is saved exactly once.
- **Tasks**: add tasks with a pomodoro estimate, pick one to work on, complete or delete it. "Done" counts come from your completed sessions, so they can't drift.
- **Stats**: highlight cards (focus time with a comparison to the previous week, month or year, sessions, streak, today's goal), a 16-week **consistency heatmap**, stacked focus time by task, a share-of-time donut and a task breakdown. Week, Month and Year views with previous/next.
- **Time-zone aware**: days, weeks and streaks follow your calendar, not the server's, so a late-night session counts for the day you worked.
- **Leaderboard**: top focus time over the last seven days (completed sessions from registered accounts). Guests see their own demo score privately.
- **Themes**: a navy dark theme and a white "sky" light theme, same blues, toggled in the sidebar.
- **Accessible**: keyboard operable, visible focus, labelled controls, and every screen is checked with axe at phone, tablet and desktop widths in both themes. Charts have a hidden data table for screen readers.
- **Honest defaults**: sample data is always labelled, and nothing is shown that the app doesn't do.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Auth | NextAuth v5 (Google OAuth, JWT sessions, Prisma adapter) |
| Database | PostgreSQL (Neon in production, Docker locally), Prisma 7 with the `pg` adapter |
| Validation | Zod on every server action and API route |
| Styling | Tailwind CSS 4 + DaisyUI 5, custom Navy and Sky themes (`app/globals.css`) |
| Charts | Chart.js 4 via react-chartjs-2 (lazy-loaded, canvas); heatmap and mini charts are plain HTML/SVG |
| Fonts and icons | Geist and Geist Mono (`next/font`), lucide-react |
| Tests | Vitest (unit and integration), Playwright and axe-core (browser and accessibility) |
| Hosting | Vercel |

---

## Getting started

### Prerequisites

- Node.js 20.9 or newer
- Docker (for the local database), or any PostgreSQL you can point `DATABASE_URL` at
- Google OAuth credentials for Google sign-in. The guest demo and local dev login work with the example placeholders.

### 1. Install

```bash
git clone https://github.com/Adarsh-Raut/pomodash.git
cd pomodash
npm install
```

### 2. Start a local database

```bash
docker compose up -d db          # Postgres 16 on localhost:5441
```

### 3. Configure

```bash
cp .env.example .env.local
```

The defaults already match the Docker database. Fill in the Google values if you want real sign-in (see below). The variables are:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `NEXTAUTH_URL` | The URL the app is served from, for example `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Random string, 32 characters or more |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth credentials |
| `GUEST_DEMO` | Set to `1` to enable **Try the demo** in development or production |
| `DEV_LOGIN`, `NEXT_PUBLIC_DEV_LOGIN` | Optional, **local only**: shows a one-click login box for the seeded users |

### 4. Create the tables

The Prisma CLI reads only `.env`, so pass the database URL explicitly for local commands:

```bash
export DATABASE_URL="postgresql://pomodash:pomodash@localhost:5441/pomodash"
npx prisma migrate deploy
npm run seed          # optional, for the local dev-login accounts
```

The guest demo generates its own sample data. The optional local seed creates 12 `@example.com` users, including `alice@example.com` with a hand-shaped history for exploring Stats.

### 5. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Try the demo**. For the optional seeded accounts, set `DEV_LOGIN=1` and `NEXT_PUBLIC_DEV_LOGIN=1` to show the quick login box in `next dev`.

> **Tip:** if styles ever look stale in the browser while developing, hard-refresh (Ctrl+Shift+R) or use a fresh port. After editing the theme blocks in `app/globals.css`, restart the dev server.

### Google sign-in

1. Open the [Google Cloud Console](https://console.cloud.google.com) and create an OAuth 2.0 Client ID (Web application).
2. Add the origin and redirect URI for each environment:

| Environment | Origin | Redirect URI |
| --- | --- | --- |
| Local | `http://localhost:3000` | `http://localhost:3000/api/auth/callback/google` |
| Production | `https://your-app.vercel.app` | `https://your-app.vercel.app/api/auth/callback/google` |

---

## Testing

```bash
npm run verify        # types + lint + unit/integration tests
npm test              # unit and integration tests only
npm run build         # lint runs first (prebuild), then the production build
```

**Integration tests** run the real server actions against a real local Postgres. Create the test database once:

```bash
docker exec pomodash-local-db psql -U pomodash -d postgres -c 'CREATE DATABASE pomodash_test'
DATABASE_URL=postgresql://pomodash:pomodash@localhost:5441/pomodash_test npx prisma migrate deploy
```

They refuse to run against any non-local database.

**Browser tests** (Playwright + axe) need a running dev server with the dev login enabled and the seeded database:

```bash
npx playwright install chromium          # once
npm run dev -- -p 3200 &                 # or any port, then:
export BASE_URL=http://localhost:3200

node tests/e2e/timer.e2e.mjs       # save paths: completed, reset, pause + close, skip, Space
node tests/e2e/audio.e2e.mjs       # the bell: rings, no audio request, rings before a slow save, fallback chime
node tests/e2e/stats.e2e.mjs       # charts drawn, heatmap, periods, hover behaviour, theme
node tests/e2e/brand.e2e.mjs       # icons and logo
node tests/e2e/guest.e2e.mjs       # guest workspace, isolation, reset and expiry (requires GUEST_DEMO=1)
node tests/e2e/responsive.e2e.mjs  # every screen at 375/768/1280 px: overflow, axe WCAG AA, tap targets
THEME=light node tests/e2e/responsive.e2e.mjs
```

The timer and audio browser tests use the dedicated user `noah@example.com`. The stats and responsive checks use Alice’s sample workspace. The guest test creates and removes its own temporary identities.

---

## Project structure

```
app/
├── (dashboard)/            # Signed-in screens: sidebar shell + pages
│   ├── dashboard/          #   Timer and tasks
│   ├── stats/              #   Stats
│   ├── leaderboard/
│   └── settings/
├── api/
│   ├── auth/[...nextauth]/ #   Auth handlers
│   └── sessions/partial/   #   Receives the tab-close beacon for cut-short runs
├── page.tsx                # Landing page (signed-out)
├── layout.tsx              # Fonts, theme script, metadata
├── icon.svg, apple-icon.tsx, opengraph-image.tsx, favicon.ico
└── not-found.tsx, error.tsx
actions/                    # Server actions: sessions, tasks, settings
components/
├── dashboard/  landing/  layout/  providers/  settings/  stats/  tasks/  timer/  ui/
lib/
├── auth.ts, env.ts, prisma.ts
├── tz.ts, tz-server.ts     # Time-zone maths: ranges, buckets, streaks
├── sessions.ts             # The single write path for sessions
├── heatmap.ts, rate-limit.ts, audio.ts, bell-sound-data.ts, brand.ts, ...
prisma/                     # schema.prisma, migrations/, seed.ts
proxy.ts                    # Route protection (Next 16 middleware)
tests/                      # unit/, integration/, e2e/
docs/                       # design-research.md, screenshots/
```

---

## How it works

- **One write path for sessions.** The server action and the tab-close beacon both go through `lib/sessions.ts`. Every run has a client-generated id, so retries, reset-then-close and double fires record it once. It also rate limits writes, rejects a "completed" session longer than the configured timer, caps logged time at 24 hours per rolling day (so the leaderboard can't be gamed with fake sessions), and checks a task belongs to you.
- **Derived, not stored.** A task's "done" count is computed from completed focus sessions on read, so it can never disagree with your history.
- **Time zones.** The browser's zone is stored in a cookie (`TimezoneSync`); `lib/tz.ts` turns it into day, week, month and year boundaries, and streaks are computed from the distinct days in your zone, with a bounded SQL query.
- **The bell is embedded.** `lib/bell-sound-data.ts` holds the sound as base64 inside the JS bundle, because browsers' download managers intercept audio files and silently break playback. The bell rings the moment the timer reaches zero, before the save, and a built-in chime plays if decoding ever fails.
- **Theming.** Two custom DaisyUI themes (`dark` = Navy, `light` = Sky) plus a few tokens (`--signal`, `--track`, `--heat-0..4`) in `app/globals.css`. Charts read these tokens, so they follow the theme toggle.
- **Streaming.** Each screen streams a skeleton through React Suspense while its data loads; the chart code loads only on the Stats page.
- **Rate limiting** is in-memory per server instance: good against bursts, not a global limit. Swap `lib/rate-limit.ts` for Upstash/Redis if you need a hard cap.

---

## Deployment

### Vercel

1. Push to GitHub and import the project in [Vercel](https://vercel.com).
2. Set `DATABASE_URL`, `NEXTAUTH_URL` (your production URL), `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. **Do not** set `DEV_LOGIN` or `NEXT_PUBLIC_DEV_LOGIN`.
4. Apply the guest migration before deploying. Set `GUEST_DEMO=1` to show the demo entry points. PostgreSQL limits starts to 120 per hour site-wide and five per hour per IP on Vercel. New starts also clear expired workspaces in batches. Production hosts without Vercel's client IP header share the five-start limit.

### Neon database

- Use Neon's **pooled** URL (hostname contains `-pooler`) as the runtime `DATABASE_URL`.
- Run migrations on the **direct** connection (remove `-pooler` from the host).
- **Order matters:** back up first (Neon console, create a child branch of `production`), apply `prisma migrate deploy`, and only then deploy code that needs the new schema.

```bash
DATABASE_URL="<direct-url>" npx prisma migrate status    # see what is pending
DATABASE_URL="<direct-url>" npx prisma migrate deploy    # apply it
```

---

## Scripts

```bash
npm run dev          # Development server (Turbopack)
npm run build        # Production build (runs lint first)
npm run start        # Start the production server
npm run verify       # Typecheck + lint + tests
npm run seed         # Seed local demo data
npx prisma studio    # Database GUI
npx prisma migrate dev      # Create a migration (local)
npx prisma migrate deploy   # Apply migrations
```

---

## Design notes

The design process, with the references that shaped it, is in [`docs/design-research.md`](docs/design-research.md).

## License

MIT

---

Built by [Adarsh Raut](https://adarshraut.vercel.app), software engineer and full stack developer in Pune · [LinkedIn](https://www.linkedin.com/in/adarsh-raut/) · [GitHub](https://github.com/Adarsh-Raut)

Read how it was built: [How I built Pomodash](https://adarshraut.vercel.app/blog/how-i-built-pomodash)
