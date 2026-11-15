import { describe, expect, it } from "vitest";
import { fullSolveOn } from "@/lib/smartcube/testSolves";
import { NO_HISTORY, type HistoryStats } from "@/lib/analysis/historyStats";
import { racerBreakdown, type RecapMove } from "./raceRecap";
import { compareWithMyHistory, myRecordFor, raceCaseRows, type RaceCaseRow } from "./raceCases";

const timed = (tokens: string[], gap: number): RecapMove[] => tokens.map((token, i) => ({ token, tMs: i * gap }));

describe("raceCaseRows", () => {
  const { scramble, moves } = fullSolveOn("U");
  const b = racerBreakdown(scramble, timed(moves, 120), (moves.length - 1) * 120, 0)!;
  const rows = raceCaseRows(b);

  it("has one row per split, in order", () => {
    expect(rows.map((r) => r.label)).toEqual(["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"]);
    expect(rows.map((r) => r.step)).toEqual(["Cross", "F2L", "F2L", "F2L", "F2L", "OLL", "PLL"]);
  }, 60_000);

  it("names the last-layer cases, the F2L pairs and the algorithm used", () => {
    const oll = rows.find((r) => r.step === "OLL")!;
    const pll = rows.find((r) => r.step === "PLL")!;
    expect(oll.caseName).toBeTruthy();
    expect(pll.caseName).toBeTruthy();
    expect(oll.historyKey).toBe(oll.caseName);
    for (const r of rows.filter((x) => x.step === "F2L")) {
      expect(r.caseName).toBeTruthy();
      expect(r.f2l).not.toBeNull();
      expect(r.historyKey).toBeTruthy();
    }
  }, 60_000);

  it("counts every turn of the solve exactly once", () => {
    const total = rows.reduce((n, r) => n + (r.turns ?? 0), 0);
    expect(total).toBe(moves.filter((m) => !/^[xyz]/.test(m)).length);
  }, 60_000);

  it("gives a turning speed only where there is a time to divide by", () => {
    for (const r of rows) {
      if (r.tps !== null) expect(r.tps).toBeGreaterThan(0);
      if (r.executionMs === null || r.executionMs <= 0) expect(r.tps).toBeNull();
    }
  }, 60_000);
});

const row = (over: Partial<RaceCaseRow>): RaceCaseRow => ({
  label: "OLL",
  step: "OLL",
  caseName: "Sune",
  historyKey: "Sune",
  f2l: null,
  durationMs: 1000,
  recognitionMs: 300,
  executionMs: 700,
  turns: 7,
  tps: 10,
  alg: null,
  oneLook: null,
  skipped: false,
  ...over,
});

const history = (over: Partial<HistoryStats>): HistoryStats => ({ ...NO_HISTORY, ...over });

describe("compareWithMyHistory", () => {
  const record = { count: 10, meanMs: 1400, bestMs: 900, meanTurns: null, bestTurns: null };

  it("says faster, slower, about the same, or a new best", () => {
    expect(compareWithMyHistory(row({ durationMs: 1000 }), record)?.tone).toBe("good");
    expect(compareWithMyHistory(row({ durationMs: 1000 }), record)?.text).toBe("0.40s faster than your average");
    expect(compareWithMyHistory(row({ durationMs: 1800 }), record)).toEqual({ text: "0.40s slower than your average", tone: "warn" });
    expect(compareWithMyHistory(row({ durationMs: 1430 }), record)?.tone).toBe("neutral");
    expect(compareWithMyHistory(row({ durationMs: 800 }), record)).toEqual({ text: "0.10s under your best on this case", tone: "good" });
  });

  it("is silent without enough history to call anything usual", () => {
    expect(compareWithMyHistory(row({}), null)).toBeNull();
    expect(compareWithMyHistory(row({}), { ...record, count: 2 })).toBeNull();
  });

  it("judges an F2L pair by turns", () => {
    const rec = { count: 6, meanMs: null, bestMs: null, meanTurns: 8, bestTurns: 6 };
    const f2l = (turns: number) => row({ step: "F2L", label: "F2L 1", turns, durationMs: 1200 });
    expect(compareWithMyHistory(f2l(10), rec)).toEqual({ text: "2 more turns than your usual", tone: "warn" });
    expect(compareWithMyHistory(f2l(7), rec)).toEqual({ text: "1 fewer turn than your usual", tone: "good" });
    expect(compareWithMyHistory(f2l(8), rec)?.tone).toBe("neutral");
  });
});

describe("myRecordFor", () => {
  it("reads OLL/PLL from the case history and F2L from the pair history, and skips free steps", () => {
    const h = history({
      caseHistory: new Map([["Sune", { count: 4, meanMs: 1500, bestMs: 1000 }]]),
      f2lHistory: new Map([["k1", { count: 5, meanTurns: 7, bestTurns: 5 }]]),
    });
    expect(myRecordFor(row({}), h)).toMatchObject({ count: 4, meanMs: 1500 });
    expect(myRecordFor(row({ step: "F2L", label: "F2L 2", historyKey: "k1" }), h)).toMatchObject({ count: 5, meanTurns: 7 });
    expect(myRecordFor(row({ skipped: true }), h)).toBeNull();
    expect(myRecordFor(row({ historyKey: "Unseen" }), h)).toBeNull();
    expect(myRecordFor(row({ step: "Cross", label: "Cross", historyKey: null }), h)).toBeNull();
  });
});
