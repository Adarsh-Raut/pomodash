import { describe, expect, it } from "vitest";
import { deltaText } from "@/components/stats/HighlightCards";

describe("deltaText", () => {
  it("shows growth and decline against the previous period", () => {
    expect(deltaText(1180, 1000, "week", 0)).toBe("+18% vs last week");
    expect(deltaText(800, 1000, "month", 0)).toBe("−20% vs last month");
    expect(deltaText(1000, 1000, "year", 0)).toBe("Same as last year");
  });

  it("is honest when there is nothing to compare", () => {
    expect(deltaText(500, 0, "week", 0)).toBe("No earlier data to compare");
    expect(deltaText(0, 0, "week", 0)).toBe("");
  });

  it("does not say 'last week' when browsing older periods", () => {
    expect(deltaText(1200, 1000, "week", 3)).toBe("+20% vs the period before");
  });
});
