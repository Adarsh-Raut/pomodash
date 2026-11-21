// Time-zone helpers. The server runs in UTC (Vercel), but "today", "this week"
// and streaks must follow the *user's* calendar. All maths here is done on
// calendar days (y/m/d) plus Intl for zone offsets — no server-local Date getters.

export const TZ_COOKIE = "tz";
export const DEFAULT_TZ = "UTC";

export type Ymd = { y: number; m: number; d: number };

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function safeTimeZone(tz: string | null | undefined): string {
  return isValidTimeZone(tz) ? tz : DEFAULT_TZ;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();
function formatterFor(tz: string) {
  let f = formatterCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatterCache.set(tz, f);
  }
  return f;
}

function wallParts(date: Date, tz: string) {
  const out: Record<string, number> = {};
  for (const p of formatterFor(tz).formatToParts(date)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out as {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  };
}

/** Calendar date of `date` as seen in `tz`. */
export function toYmd(date: Date, tz: string): Ymd {
  const p = wallParts(date, tz);
  return { y: p.year, m: p.month, d: p.day };
}

export function ymdKey({ y, m, d }: Ymd): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseYmdKey(key: string): Ymd {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
}

export function dayKey(date: Date, tz: string): string {
  return ymdKey(toYmd(date, tz));
}

/** Whole days since 1970-01-01 for a calendar date (zone independent). */
export function dayNumber({ y, m, d }: Ymd): number {
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function addDays(ymd: Ymd, n: number): Ymd {
  const t = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** 0 = Monday … 6 = Sunday */
export function weekdayMon0({ y, m, d }: Ymd): number {
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The UTC instant at which the wall clock in `tz` reads 00:00 on `ymd`. */
export function startOfDay(ymd: Ymd, tz: string): Date {
  const wallAsUtc = Date.UTC(ymd.y, ymd.m - 1, ymd.d, 0, 0, 0);
  // Offset can differ either side of a DST change; settle on a fixed point.
  let guess = wallAsUtc;
  for (let i = 0; i < 3; i++) {
    const p = wallParts(new Date(guess), tz);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const next = guess - (shown - wallAsUtc);
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

/** Last millisecond of `ymd` in `tz`. */
export function endOfDay(ymd: Ymd, tz: string): Date {
  return new Date(startOfDay(addDays(ymd, 1), tz).getTime() - 1);
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const monthShort = (m: number) => MONTHS[m - 1];
export const monthLong = (m: number) => MONTHS_LONG[m - 1];
export const weekdayShort = (ymd: Ymd) => WEEKDAYS[weekdayMon0(ymd)];

// ---------------------------------------------------------------------------
// Ranges
// ---------------------------------------------------------------------------

export type StatsPeriod = "week" | "month" | "year";

export type Bucket = { key: string; label: string };

export type PeriodRange = {
  start: Date;
  end: Date;
  label: string;
  buckets: Bucket[];
  /** "day" buckets are keyed YYYY-MM-DD, "month" buckets YYYY-MM */
  bucketUnit: "day" | "month";
};

export function getPeriodRange(
  period: StatsPeriod,
  offset: number,
  tz: string,
  now: Date = new Date(),
): PeriodRange {
  const today = toYmd(now, tz);

  if (period === "week") {
    const monday = addDays(today, -weekdayMon0(today) - offset * 7);
    const sunday = addDays(monday, 6);
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(monday, i);
      return {
        key: ymdKey(d),
        label: `${monthShort(d.m)} ${d.d} (${weekdayShort(d)})`,
      };
    });
    return {
      start: startOfDay(monday, tz),
      end: endOfDay(sunday, tz),
      label:
        offset === 0
          ? "This Week"
          : offset === 1
            ? "Last Week"
            : `${monday.d} ${monthShort(monday.m)} – ${sunday.d} ${monthShort(sunday.m)}`,
      buckets,
      bucketUnit: "day",
    };
  }

  if (period === "month") {
    const idx = today.y * 12 + (today.m - 1) - offset;
    const y = Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    const n = daysInMonth(y, m);
    const buckets = Array.from({ length: n }, (_, i) => {
      const d = { y, m, d: i + 1 };
      return { key: ymdKey(d), label: `${monthShort(m)} ${i + 1}` };
    });
    return {
      start: startOfDay({ y, m, d: 1 }, tz),
      end: endOfDay({ y, m, d: n }, tz),
      label:
        offset === 0
          ? "This Month"
          : offset === 1
            ? "Last Month"
            : `${monthLong(m)} ${y}`,
      buckets,
      bucketUnit: "day",
    };
  }

  const y = today.y - offset;
  return {
    start: startOfDay({ y, m: 1, d: 1 }, tz),
    end: endOfDay({ y, m: 12, d: 31 }, tz),
    label: offset === 0 ? "This Year" : offset === 1 ? "Last Year" : String(y),
    buckets: Array.from({ length: 12 }, (_, i) => ({
      key: `${y}-${String(i + 1).padStart(2, "0")}`,
      label: monthShort(i + 1),
    })),
    bucketUnit: "month",
  };
}

/** Bucket key for an instant, matching `PeriodRange.buckets[].key`. */
export function bucketKeyFor(
  date: Date,
  unit: "day" | "month",
  tz: string,
): string {
  const key = dayKey(date, tz);
  return unit === "day" ? key : key.slice(0, 7);
}

export function getTodayRange(tz: string, now: Date = new Date()) {
  const today = toYmd(now, tz);
  return { start: startOfDay(today, tz), end: endOfDay(today, tz) };
}

// ---------------------------------------------------------------------------
// Streaks
// ---------------------------------------------------------------------------

/**
 * `dayKeys` are distinct YYYY-MM-DD strings (in the user's zone) on which at
 * least one focus session was completed. A streak that ended yesterday is
 * still "current" — today is not over yet.
 */
export function calculateStreaks(
  dayKeys: Iterable<string>,
  today: Ymd,
): { currentStreak: number; longestStreak: number } {
  const nums = Array.from(new Set(Array.from(dayKeys, (k) => dayNumber(parseYmdKey(k)))))
    .sort((a, b) => a - b);
  if (nums.length === 0) return { currentStreak: 0, longestStreak: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    run = nums[i] - nums[i - 1] === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const set = new Set(nums);
  const todayNum = dayNumber(today);
  let cursor = set.has(todayNum) ? todayNum : todayNum - 1;
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor--;
  }

  return { currentStreak: current, longestStreak: longest };
}
