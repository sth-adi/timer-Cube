import { describe, expect, it } from "vitest";
import { barsPath, longestPause, stepEnds, stripBars, turnLevels } from "./turnStrip";

describe("turn strip", () => {
  it("colours each bar by the step under way at that moment", () => {
    const bars = stripBars([500, 3000, 7000, 9000], 10_000, [1000, 5000, 2000, 2000], 10);
    expect(bars.map((b) => b.step)).toEqual([0, 1, 1, 1, 1, 1, 2, 2, 3, 3]);
  });
  it("is tall where the turns came fast and flat in a pause", () => {
    const bars = stripBars([0, 100, 200, 300, 400, 5000, 5600, 6000], 6000, [6000, 0, 0, 0], 24);
    expect(Math.max(...bars.map((b) => b.level))).toBe(1);
    expect(bars[0].level).toBeGreaterThan(0.6);
    expect(bars[10].level).toBeLessThan(0.01);
    expect(bars[0].level).toBeGreaterThan(bars[22].level);
  });
  it("gives a skipped step no bars", () => {
    expect(stepEnds([1000, 5000, 0, null])).toEqual([1000, 6000, 6000, 6000]);
    expect(barsPath(stripBars([500, 6000, 7000], 7000, [1000, 5000, 0, 1000], 14), 2)).toBe("");
  });
  it("draws a pause as a dot, not a hole", () => {
    expect(barsPath([{ at: 0.5, level: 0, step: 0 }], 0)).toBe("M500.0 49.9V50.1");
    expect(barsPath([{ at: 0.5, level: 1, step: 0 }], 0)).toBe("M500.0 6.0V94.0");
  });
  it("has nothing to draw without a time, and stays flat without turns", () => {
    expect(stripBars([100], 0, [0, 0, 0, 0], 10)).toEqual([]);
    expect(turnLevels([], [0, 100], 200)).toEqual([0, 0]);
  });
  it("finds the longest pause, and none in an unbroken run", () => {
    expect(longestPause([0, 100, 1000, 1500])).toEqual({ fromMs: 100, toMs: 1000, ms: 900 });
    expect(longestPause([0, 100, 200])).toBeNull();
    expect(longestPause([])).toBeNull();
  });
});
