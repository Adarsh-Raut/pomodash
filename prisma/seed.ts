// prisma/seed.ts — LOCAL demo data only.
//
//   DATABASE_URL=postgresql://pomodash:pomodash@localhost:5441/pomodash npm run seed
//
// Creates 12 `@example.com` users with ~90 days of realistic history (gaps for
// streaks, partial sessions, completed/archived tasks). It never touches any
// other user and refuses to run against a non-local database.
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
const rand = mulberry32(20261121);
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T,>(arr: T[]) => arr[int(0, arr.length - 1)];

const NAMES = [
  "Alice Chen", "Bob Martinez", "Priya Sharma", "James Wilson", "Yuki Tanaka",
  "Sofia Rossi", "Omar Haddad", "Lena Fischer", "Mateo Silva", "Aisha Khan",
  "Noah Berg", "Hana Kim",
];
const TASKS = [
  "Build authentication", "Write unit tests", "Design database schema",
  "Fix production bugs", "Refactor API layer", "Update documentation",
  "Code review", "Performance work", "Plan sprint", "Read research paper",
];
const DAYS = 90;
const DAY_MS = 86_400_000;

async function main() {
  const emails = NAMES.map((n) => `${n.split(" ")[0].toLowerCase()}@example.com`);
  await prisma.user.deleteMany({ where: { email: { in: emails } } });

  let sessionCount = 0;

  for (const [i, name] of NAMES.entries()) {
    const user = await prisma.user.create({
      data: { name, email: emails[i], settings: { create: {} } },
    });

    // Each user has their own "consistency": share of days they work.
    const consistency = 0.45 + rand() * 0.5;
    const tasks = await Promise.all(
      Array.from({ length: int(4, 7) }, (_, order) =>
        prisma.task.create({
          data: {
            userId: user.id,
            title: pick(TASKS) + (order > 5 ? ` ${order}` : ""),
            estimatedPomodoros: int(2, 12),
            order,
            completed: rand() < 0.35,
            deletedAt: rand() < 0.1 ? new Date() : null,
          },
        }),
      ),
    );
    const liveTasks = tasks.filter((t) => !t.deletedAt);

    const rows: {
      userId: string;
      taskId: string | null;
      type: "FOCUS" | "SHORT_BREAK" | "LONG_BREAK";
      duration: number;
      completed: boolean;
      startedAt: Date;
      completedAt: Date | null;
    }[] = [];

    for (let day = DAYS; day >= 0; day--) {
      if (rand() > consistency) continue;
      const dayStart = Date.now() - day * DAY_MS;
      const focusCount = int(1, 8);
      let cursor = dayStart - int(0, 6) * 3_600_000; // spread across the day, incl. late evening
      for (let p = 0; p < focusCount; p++) {
        const task = rand() < 0.8 ? pick(liveTasks) : null;
        const partial = rand() < 0.1;
        const duration = partial ? int(120, 1400) : 1500;
        const startedAt = new Date(cursor);
        rows.push({
          userId: user.id,
          taskId: task?.id ?? null,
          type: "FOCUS",
          duration,
          completed: !partial,
          startedAt,
          completedAt: partial ? null : new Date(cursor + duration * 1000),
        });
        cursor += duration * 1000;
        if (!partial) {
          const isLong = (p + 1) % 4 === 0;
          const breakDuration = isLong ? 900 : 300;
          rows.push({
            userId: user.id,
            taskId: null,
            type: isLong ? "LONG_BREAK" : "SHORT_BREAK",
            duration: breakDuration,
            completed: true,
            startedAt: new Date(cursor),
            completedAt: new Date(cursor + breakDuration * 1000),
          });
          cursor += breakDuration * 1000;
        }
      }
    }
    // Never seed into the future.
    const past = rows.filter((r) => r.startedAt.getTime() < Date.now());
    await prisma.pomodoroSession.createMany({ data: past });
    sessionCount += past.length;
    console.log(`  ✓ ${name}: ${past.length} sessions, ${tasks.length} tasks`);
  }

  console.log(`\n✅ Seeded ${NAMES.length} users, ${sessionCount} sessions`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
