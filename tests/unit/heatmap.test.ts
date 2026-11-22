import { describe, expect, it } from "vitest";
import { buildHeatmap, heatLevel, HEATMAP_WEEKS } from "@/lib/heatmap";

// Wed 4 Mar 2026
const TODAY = { y: 2026, m: 3, d: 4 };

describe("heatLevel", () => {
  it("scales with the user's own goal", () => {
    expect(heatLevel(0, 8)).toBe(0);
    expect(heatLevel(1, 8)).toBe(1);
    expect(heatLevel(3, 8)).toBe(2);
    expect(heatLevel(5, 8)).toBe(3);
    expect(heatLevel(8, 8)).toBe(4);
    expect(heatLevel(12, 8)).toBe(4);
    expect(heatLevel(1, 1)).toBe(4); // a goal of 1 is met by 1
  });
});

describe("buildHeatmap", () => {
  it("is 16 week columns of 7 days, Monday first, ending with this week", () => {
    const h = buildHeatmap(new Map(), TODAY, 8);
    expect(h.cells).toHaveLength(HEATMAP_WEEKS * 7);
    expect(h.monthLabels).toHaveLength(HEATMAP_WEEKS);
    expect(h.cells[0].key).toBe("2025-11-17"); // Monday 15 weeks before 2 Mar
    expect(h.cells[h.cells.length - 7].key).toBe("2026-03-02"); // this week's Monday
  });

  it("marks days after today as future and never counts them", () => {
    const h = buildHeatmap(new Map([["2026-03-05", 9]]), TODAY, 8);
    const thu = h.cells.find((c) => c.key === "2026-03-05")!;
    expect(thu.future).toBe(true);
    expect(thu.count).toBe(0);
    expect(h.activeDays).toBe(0);
  });

  it("counts active days against the days that have happened", () => {
    const counts = new Map([
      ["2026-03-04", 2],
      ["2026-03-03", 5],
      ["2026-02-20", 1],
    ]);
    const h = buildHeatmap(counts, TODAY, 8);
    expect(h.activeDays).toBe(3);
    // 15 full weeks (105 days) + Mon, Tue, Wed of this week
    expect(h.daysElapsed).toBe(108);
  });

  it("finds the best weekday by total completed sessions", () => {
    const counts = new Map([
      ["2026-03-03", 5], // Tue
      ["2026-02-24", 4], // Tue
      ["2026-03-04", 6], // Wed
    ]);
    expect(buildHeatmap(counts, TODAY, 8).bestWeekday).toBe("Tuesday");
    expect(buildHeatmap(new Map(), TODAY, 8).bestWeekday).toBeNull();
  });

  it("labels the week where a new month begins", () => {
    const labels = buildHeatmap(new Map(), TODAY, 8).monthLabels;
    expect(labels[0]).toBe("Nov");
    expect(labels.filter(Boolean)).toEqual(["Nov", "Dec", "Jan", "Feb", "Mar"]);
  });
});
