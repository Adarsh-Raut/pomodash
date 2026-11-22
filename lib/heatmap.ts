import {
  addDays,
  monthShort,
  weekdayMon0,
  ymdKey,
  type Ymd,
} from "./tz";

export const HEATMAP_WEEKS = 16;
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export type HeatCell = {
  key: string; // YYYY-MM-DD in the user's zone
  count: number;
  future: boolean;
  /** 0 = nothing, 1..4 = increasing intensity */
  level: 0 | 1 | 2 | 3 | 4;
};

export type Heatmap = {
  /** Column-major: 16 weeks x 7 days, Monday first. */
  cells: HeatCell[];
  /** One entry per week column: month name where a new month starts, else "". */
  monthLabels: string[];
  activeDays: number;
  /** Days that have happened so far inside the grid (the denominator for activeDays). */
  daysElapsed: number;
  bestWeekday: string | null;
};

/** Intensity relative to the user's own daily goal, so it means the same for everyone. */
export function heatLevel(count: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  const g = Math.max(1, goal);
  if (count >= g) return 4;
  if (count >= g * 0.6) return 3;
  if (count >= g * 0.3) return 2;
  return 1;
}

/**
 * `counts` maps YYYY-MM-DD -> completed focus sessions. The grid ends with the
 * current week (Monday-first), so every column is a calendar week.
 */
export function buildHeatmap(
  counts: ReadonlyMap<string, number>,
  today: Ymd,
  goal: number,
  weeks = HEATMAP_WEEKS,
): Heatmap {
  const firstMonday = addDays(today, -weekdayMon0(today) - (weeks - 1) * 7);
  const todayKey = ymdKey(today);

  const cells: HeatCell[] = [];
  const monthLabels: string[] = [];
  const perWeekday = new Array<number>(7).fill(0);
  let activeDays = 0;
  let daysElapsed = 0;
  let lastMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const monday = addDays(firstMonday, w * 7);
    monthLabels.push(monday.m !== lastMonth ? monthShort(monday.m) : "");
    lastMonth = monday.m;

    for (let d = 0; d < 7; d++) {
      const date = addDays(monday, d);
      const key = ymdKey(date);
      const future = key > todayKey; // YYYY-MM-DD sorts chronologically
      const count = future ? 0 : (counts.get(key) ?? 0);
      if (!future) {
        daysElapsed++;
        if (count > 0) activeDays++;
        perWeekday[d] += count;
      }
      cells.push({ key, count, future, level: future ? 0 : heatLevel(count, goal) });
    }
  }

  const best = Math.max(...perWeekday);
  return {
    cells,
    monthLabels,
    activeDays,
    daysElapsed,
    bestWeekday: best > 0 ? WEEKDAY_NAMES[perWeekday.indexOf(best)] : null,
  };
}
