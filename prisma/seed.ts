// prisma/seed.ts — LOCAL demo data only.
//
//   DATABASE_URL=postgresql://pomodash:pomodash@localhost:5441/pomodash npm run seed
//
// Creates 12 `@example.com` users. `alice` gets a hand-shaped history that looks
// like the Stats design (12-day streak, a full 16-week heatmap, busy Tuesdays and
// Thursdays, a good week vs the one before). The rest get random history so the
// leaderboard is alive. It never touches any other user and refuses to run
// against a non-local database.
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";

const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
  console.error(`❌ Refusing to seed: DATABASE_URL host "${host}" is not local.`);
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

// Deterministic PRNG so every seed run produces the same data.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261122);
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const weighted = (weights: number[]) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
};

const NAMES = [
  "Alice Chen", "Bob Martinez", "Priya Sharma", "James Wilson", "Yuki Tanaka",
  "Sofia Rossi", "Omar Haddad", "Lena Fischer", "Mateo Silva", "Aisha Khan",
  "Noah Berg", "Hana Kim",
];
const DAY_MS = 86_400_000;
const HISTORY_DAYS = 200; // enough for the Year view and an all-time longest streak

/** UTC midnight, `offset` days ago. */
function dayStart(offset: number) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() - offset * DAY_MS;
}

type Row = {
  userId: string;
  taskId: string | null;
  type: "FOCUS" | "SHORT_BREAK" | "LONG_BREAK";
  duration: number;
  completed: boolean;
  startedAt: Date;
  completedAt: Date | null;
};

/**
 * Sessions for one day. Start times sit between 03:30 and ~11:00 UTC
 * (09:00–16:30 in India, 03:30–11:00 in UTC) so a day lands on the same
 * calendar date in both zones.
 */
function sessionsForDay(
  userId: string,
  offset: number,
  count: number,
  taskFor: () => string | null,
  partialRate = 0.08,
): Row[] {
  const rows: Row[] = [];
  let cursor = dayStart(offset) + (3.5 + rand() * 0.8) * 3_600_000;
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    if (cursor > now - 30 * 60_000) break; // never in the future
    const partial = rand() < partialRate;
    const duration = partial ? int(180, 1300) : 1500;
    rows.push({
      userId,
      taskId: taskFor(),
      type: "FOCUS",
      duration,
      completed: !partial,
      startedAt: new Date(cursor),
      completedAt: partial ? null : new Date(cursor + duration * 1000),
    });
    cursor += duration * 1000;
    if (!partial) {
      const isLong = (i + 1) % 4 === 0;
      const breakLen = isLong ? 900 : 300;
      rows.push({
        userId,
        taskId: null,
        type: isLong ? "LONG_BREAK" : "SHORT_BREAK",
        duration: breakLen,
        completed: true,
        startedAt: new Date(cursor),
        completedAt: new Date(cursor + breakLen * 1000),
      });
      cursor += breakLen * 1000 + int(0, 10) * 60_000;
    }
  }
  return rows;
}

/** How many pomodoros the demo user does on a given day. */
function aliceCount(offset: number, weekdayMon0: number): number {
  if (offset === 0) return 6; // today: 6 of an 8 goal
  if (offset >= 1 && offset <= 11) return Math.max(2, [4, 5, 4, 5, 4, 3, 3][weekdayMon0] + int(-1, 2)); // 12-day streak
  if (offset === 12) return 0; // the day the streak started
  if (offset >= 41 && offset <= 61) return Math.max(2, [4, 5, 4, 5, 4, 3, 3][weekdayMon0] + int(-1, 1)); // a 21-day streak
  if (offset === 40 || offset === 62) return 0;
  const p = weekdayMon0 >= 5 ? 0.3 : 0.66;
  if (rand() > p) return 0;
  const base = [4, 5, 4, 6, 4, 2, 2][weekdayMon0]; // Tue/Thu are the best days
  return Math.max(1, base + int(-2, 2));
}

async function main() {
  const emails = NAMES.map((n) => `${n.split(" ")[0].toLowerCase()}@example.com`);
  await prisma.user.deleteMany({ where: { email: { in: emails } } });

  let sessionCount = 0;

  for (const [i, name] of NAMES.entries()) {
    const isAlice = i === 0;
    const user = await prisma.user.create({
      data: { name, email: emails[i], settings: { create: {} } },
    });

    let taskIds: string[];
    let weights: number[];

    if (isAlice) {
      const defs = [
        { title: "Write unit tests", estimated: 40 },
        { title: "Design database schema", estimated: 30 },
        { title: "Fix production bugs", estimated: 25 },
        { title: "Update documentation", estimated: 20 },
      ];
      const tasks = await Promise.all(
        defs.map((d, order) =>
          prisma.task.create({ data: { userId: user.id, title: d.title, estimatedPomodoros: d.estimated, order } }),
        ),
      );
      taskIds = tasks.map((t) => t.id);
      weights = [0.34, 0.28, 0.22, 0.16];
    } else {
      const titles = ["Plan sprint", "Code review", "Write report", "Read research paper", "Refactor API"];
      const tasks = await Promise.all(
        titles.slice(0, int(3, 5)).map((title, order) =>
          prisma.task.create({
            data: { userId: user.id, title, estimatedPomodoros: int(6, 30), order, completed: rand() < 0.25 },
          }),
        ),
      );
      taskIds = tasks.map((t) => t.id);
      weights = taskIds.map(() => 1);
    }

    const consistency = 0.5 + rand() * 0.45;
    const rows: Row[] = [];
    for (let offset = HISTORY_DAYS; offset >= 0; offset--) {
      const wd = (new Date(dayStart(offset)).getUTCDay() + 6) % 7;
      let count: number;
      if (isAlice) count = offset > 120 ? (rand() < 0.45 ? int(1, 4) : 0) : aliceCount(offset, wd);
      else count = rand() < consistency * (wd >= 5 ? 0.5 : 1) ? int(1, 8) : 0;
      if (count === 0) continue;
      rows.push(...sessionsForDay(user.id, offset, count, () => (rand() < 0.88 ? taskIds[weighted(weights)] : null)));
    }

    const past = rows.filter((r) => r.startedAt.getTime() < Date.now());
    await prisma.pomodoroSession.createMany({ data: past });
    sessionCount += past.length;
    console.log(`  ✓ ${name}: ${past.length} sessions, ${taskIds.length} tasks`);
  }

  console.log(`\n✅ Seeded ${NAMES.length} users, ${sessionCount} sessions`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
