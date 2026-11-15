import { Cube } from "@/lib/cube-engine/engine";
import { recognizeF2lCase } from "@/lib/analysis/f2lCase";
import { crossLookaheadFacelets } from "@/lib/analysis/pieceLookahead";
import type { HistoryStats } from "@/lib/analysis/historyStats";
import type { SolveBreakdown } from "@/lib/analysis/solveBreakdown";

/**
 * The case-by-case detail behind each split of a race: which case each racer had at every step
 * (the OLL and PLL by name, each F2L pair by its own case, how much of the cross was already there),
 * how long they looked and how long they turned, how many turns it took, and the algorithm run.
 * Read off the same breakdown a saved solve gets. Pure; components/race/RaceCaseTable.tsx draws it.
 */

export type RaceStep = "Cross" | "F2L" | "OLL" | "PLL";

export interface RaceCaseRow {
  /** The split's label: "Cross", "F2L 1".."F2L 4", "OLL", "PLL". */
  label: string;
  step: RaceStep;
  caseName: string | null;
  /** Key into the history: the case name for OLL/PLL, the F2L case's own stable key. Null for the cross. */
  historyKey: string | null;
  /** What to draw for an F2L pair: the cube as the case sat in front of you. */
  f2l: { facelets: string; pairFacelets: number[] } | null;
  durationMs: number | null;
  recognitionMs: number | null;
  executionMs: number | null;
  /** Face and slice turns made in the step (whole-cube rotations don't count). */
  turns: number | null;
  /** Turns per second while turning (after the look); null when it can't be told. */
  tps: number | null;
  /** The algorithm executed, as written (OLL and PLL only). */
  alg: string | null;
  /** Done as one algorithm rather than two looks (OLL and PLL only). */
  oneLook: boolean | null;
  /** The step was free: the case came out solved. */
  skipped: boolean;
}

const ROTATION = /^[xyz]/;

function cubeAt(scramble: string, tokens: readonly { token: string; timeStampMs: number }[], atMs: number): InstanceType<typeof Cube> {
  const cube = new Cube();
  const alg = [scramble, ...tokens.filter((m) => m.timeStampMs <= atMs).map((m) => m.token)].join(" ").trim();
  if (alg) cube.move(alg);
  return cube;
}

const stepOf = (label: string): RaceStep => (label === "Cross" ? "Cross" : label === "OLL" ? "OLL" : label === "PLL" ? "PLL" : "F2L");

/** One row of case detail per split of the racer's solve. */
export function raceCaseRows(b: SolveBreakdown): RaceCaseRow[] {
  return b.rows.map((row) => {
    const step = stepOf(row.label);
    const duration = row.totalMs;
    const skipped = step === "OLL" || step === "PLL" ? !!row.caseName && /skip/i.test(row.caseName) : duration === 0;

    // Turns made inside the step: after it became reachable up to its end (the cross also counts its own first turn).
    const from = row.startMs;
    const to = row.atMs;
    const turns =
      from !== null && to !== null
        ? b.frameMoves.filter((m) => (step === "Cross" ? m.timeStampMs >= from : m.timeStampMs > from) && m.timeStampMs <= to && !ROTATION.test(m.token)).length
        : null;
    const exec = row.executionMs;
    const tps = turns !== null && exec !== null && exec > 0 && turns > 0 ? turns / (exec / 1000) : null;

    let caseName: string | null = row.caseName;
    let historyKey: string | null = null;
    let f2l: RaceCaseRow["f2l"] = null;
    if (step === "OLL" || step === "PLL") {
      historyKey = row.caseName && !skipped ? row.caseName : null;
    } else if (step === "F2L" && row.f2lPairIndex !== null && row.startMs !== null) {
      // The case is what was in front of you when you started the pair.
      const found = recognizeF2lCase(cubeAt(b.frameScramble, b.frameMoves, row.startMs), row.f2lPairIndex);
      if (found) {
        caseName = found.name;
        historyKey = found.key;
        f2l = { facelets: found.facelets, pairFacelets: found.pairFacelets };
      }
    } else if (step === "Cross") {
      const solved = crossLookaheadFacelets(b.frameScramble).size / 2;
      caseName = solved > 0 ? `${solved} edge${solved === 1 ? "" : "s"} already solved` : null;
    }

    const execution = step === "OLL" || step === "PLL" ? b.executions.find((e) => e.step === step) : undefined;
    return {
      label: row.label,
      step,
      caseName,
      historyKey,
      f2l,
      durationMs: duration,
      recognitionMs: row.recognitionMs,
      executionMs: exec,
      turns,
      tps,
      alg: execution?.mergedAlg ?? null,
      oneLook: execution ? execution.oneLook : null,
      skipped,
    };
  });
}

/** Your own record on the case that came up, from your saved history: how often, your average and your best. */
export interface MyCaseRecord {
  count: number;
  /** OLL/PLL: execution time. */
  meanMs: number | null;
  bestMs: number | null;
  /** F2L: turns the pair took. */
  meanTurns: number | null;
  bestTurns: number | null;
}

export function myRecordFor(row: RaceCaseRow, h: HistoryStats): MyCaseRecord | null {
  if (!row.historyKey || row.skipped) return null;
  if (row.step === "OLL" || row.step === "PLL") {
    const r = h.caseHistory.get(row.historyKey);
    return r ? { count: r.count, meanMs: r.meanMs, bestMs: r.bestMs, meanTurns: null, bestTurns: null } : null;
  }
  if (row.step === "F2L") {
    const r = h.f2lHistory.get(row.historyKey);
    return r ? { count: r.count, meanMs: null, bestMs: null, meanTurns: r.meanTurns, bestTurns: r.bestTurns } : null;
  }
  return null;
}

export interface CaseVerdict {
  text: string;
  tone: "good" | "warn" | "neutral";
}

/** Fewer solves of a case than this say nothing about what is usual. */
const MIN_COUNT = 3;
/** Within this of your average counts as a usual one. */
const USUAL_MS = 80;

/**
 * How this racer's step compares with your own history on the same case: faster or slower than your
 * average for an OLL/PLL, more or fewer turns than usual for an F2L pair. Null when there is no
 * history, or too little of it to say.
 */
export function compareWithMyHistory(row: RaceCaseRow, rec: MyCaseRecord | null): CaseVerdict | null {
  if (!rec || rec.count < MIN_COUNT) return null;
  const secs = (ms: number) => (ms / 1000).toFixed(2);
  if ((row.step === "OLL" || row.step === "PLL") && rec.meanMs !== null && rec.bestMs !== null && row.durationMs !== null) {
    if (row.durationMs < rec.bestMs) return { text: `${secs(rec.bestMs - row.durationMs)}s under your best on this case`, tone: "good" };
    const d = row.durationMs - rec.meanMs;
    if (Math.abs(d) <= USUAL_MS) return { text: "about your average on this case", tone: "neutral" };
    return d < 0 ? { text: `${secs(-d)}s faster than your average`, tone: "good" } : { text: `${secs(d)}s slower than your average`, tone: "warn" };
  }
  if (row.step === "F2L" && rec.meanTurns !== null && row.turns !== null) {
    const d = row.turns - rec.meanTurns;
    if (Math.abs(d) < 1) return { text: "the usual number of turns for this case", tone: "neutral" };
    const n = Math.round(Math.abs(d));
    return d < 0 ? { text: `${n} fewer turn${n === 1 ? "" : "s"} than your usual`, tone: "good" } : { text: `${n} more turn${n === 1 ? "" : "s"} than your usual`, tone: "warn" };
  }
  return null;
}
