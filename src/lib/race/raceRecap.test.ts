import { describe, expect, it } from "vitest";
import { fullSolveOn } from "@/lib/smartcube/testSolves";
import { compareSplits, leadPoints, racerBreakdown, raceStory, sanitizeRecapMoves, type RecapMove } from "./raceRecap";
import type { PostSolvePhaseRow } from "@/lib/analysis/postSolveTable";

const timed = (tokens: string[], gap: number): RecapMove[] => tokens.map((token, i) => ({ token, tMs: i * gap }));

const row = (label: string, atMs: number | null, totalMs: number | null): PostSolvePhaseRow => ({
  label,
  group: null,
  caseName: null,
  f2lPairIndex: null,
  startMs: null,
  atMs,
  totalMs,
  recognitionMs: null,
  executionMs: null,
});

describe("sanitizeRecapMoves", () => {
  it("accepts a plausible, ordered move list", () => {
    expect(sanitizeRecapMoves([{ token: "R", tMs: 0 }, { token: "U'", tMs: 120 }, { token: "r2", tMs: 120 }])).toHaveLength(3);
  });

  it("rejects anything else a peer could send", () => {
    expect(sanitizeRecapMoves(null)).toBeNull();
    expect(sanitizeRecapMoves([])).toBeNull();
    expect(sanitizeRecapMoves("R U")).toBeNull();
    expect(sanitizeRecapMoves([{ token: "Q", tMs: 0 }])).toBeNull();
    expect(sanitizeRecapMoves([{ token: "R", tMs: -1 }])).toBeNull();
    expect(sanitizeRecapMoves([{ token: "R", tMs: Number.NaN }])).toBeNull();
    expect(sanitizeRecapMoves([{ token: "R", tMs: 500 }, { token: "U", tMs: 100 }])).toBeNull();
    expect(sanitizeRecapMoves([{ token: "R U", tMs: 0 }])).toBeNull();
    expect(sanitizeRecapMoves(Array.from({ length: 5000 }, (_, i) => ({ token: "R", tMs: i })))).toBeNull();
  });
});

describe("compareSplits / raceStory / leadPoints", () => {
  const me = [row("Cross", 2000, 2000), row("F2L 1", 4000, 2000), row("OLL", 6000, 2000), row("PLL", 8000, 2000)];
  const them = [row("Cross", 1500, 1500), row("F2L 1", 4500, 3000), row("OLL", 5500, 1000), row("PLL", 9000, 3500)];

  it("lines the phases up and says who won each", () => {
    const rows = compareSplits(me, them);
    expect(rows.map((r) => r.label)).toEqual(["Cross", "F2L 1", "OLL", "PLL"]);
    expect(rows.map((r) => r.winner)).toEqual(["them", "me", "them", "me"]);
    expect(rows[1].deltaMs).toBe(-1000);
    expect(rows[3].gapAfterMs).toBe(-1000); // I finish a second ahead
  });

  it("finds the decisive phase and counts lead changes", () => {
    const rows = compareSplits(me, them);
    expect(raceStory(rows).decisive).toEqual({ label: "PLL", by: "me", ms: 1500 });
    // them ahead after Cross, me after F2L 1, them after OLL, me after PLL
    expect(raceStory(rows).leadChanges).toBe(3);
  });

  it("tolerates a racer with fewer phases or unknown boundaries", () => {
    const rows = compareSplits(me, [row("Cross", 1500, 1500), row("F2L 1", null, null)]);
    expect(rows.find((r) => r.label === "PLL")!.winner).toBeNull();
    expect(rows.find((r) => r.label === "F2L 1")!.gapAfterMs).toBeNull();
    expect(raceStory(rows).decisive?.label).toBe("Cross");
  });

  it("draws the lead graph from zero through each known boundary", () => {
    const pts = leadPoints(compareSplits(me, them));
    expect(pts[0]).toEqual({ endMs: 0, gapMs: 0 });
    expect(pts).toHaveLength(5);
    expect(pts[4]).toEqual({ endMs: 9000, gapMs: -1000 });
  });
});

describe("racerBreakdown", () => {
  it("rebuilds two racers on the same scramble and compares them phase by phase", () => {
    const { scramble, moves } = fullSolveOn("U");
    const fast = racerBreakdown(scramble, timed(moves, 100), (moves.length - 1) * 100, 0);
    const slow = racerBreakdown(scramble, timed(moves, 160), (moves.length - 1) * 160, 0);
    expect(fast && slow).toBeTruthy();
    const rows = compareSplits(fast!.rows, slow!.rows);
    expect(rows.map((r) => r.label)).toEqual(["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"]);
    // Same moves, paced 1.6x slower: the faster racer wins every phase and is never behind.
    expect(rows.every((r) => r.winner === "me" || r.winner === "tie")).toBe(true);
    expect(rows.every((r) => r.gapAfterMs !== null && r.gapAfterMs <= 0)).toBe(true);
    expect(raceStory(rows).leadChanges).toBe(0);
  }, 60_000);

  it("declines moves that don't solve the scramble, and a keyboard racer with no moves", () => {
    const { scramble, moves } = fullSolveOn("U");
    expect(racerBreakdown(scramble, timed(moves.slice(0, 5), 100), 400, 0)).toBeNull();
    expect(racerBreakdown(scramble, null, 12000, 0)).toBeNull();
  }, 60_000);
});
