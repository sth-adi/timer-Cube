import type { Solve } from "@/types";
import type { CFOPSolution } from "@/lib/solvers/cfop";
import { milestoneTimes } from "@/lib/pacer/pacer";
import type { Ghost } from "@/lib/rematch/ghost";

/**
 * Personal solver model: learns how *you* turn through each stretch of a solve, then plays a
 * CFOP solution of any scramble back at that rhythm — "predicted you", a ghost to race.
 *
 * A solve is seven stretches (cross, pairs 1-3, F2L, OLL, PLL, the pacer's milestones). For each,
 * from your own recorded solves, the model keeps two numbers: how long you pause before the
 * stretch's first turn (recognition and planning) and how long between turns once going. A
 * scramble's predicted solve is the solver's cross, four pairs, OLL and PLL laid out with those.
 * "Typical" uses your median; "good day" uses your faster quarter.
 */

export type PredictMode = "typical" | "good";

export interface SegmentProfile {
  /** Gap before the stretch's first turn. */
  pauseMs: number;
  /** Gap between turns inside the stretch. */
  gapMs: number;
}

export interface PersonalModel {
  /** Solves it learned from. */
  solves: number;
  typical: SegmentProfile[];
  good: SegmentProfile[];
}

export const SEGMENTS = ["Cross", "Pair 1", "Pair 2", "Pair 3", "Pair 4", "OLL", "PLL"] as const;
export const MIN_MODEL_SOLVES = 8;
const MAX_TRAIN = 80;
const MIN_SAMPLES = 3;
const MIN_GAP_MS = 40;

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  return s[lo] + (s[Math.ceil(pos)] - s[lo]) * (pos - lo);
}

/** Pause and turn gap for each of the seven stretches of one solve (null where the stretch had no turns / one turn). */
function stretches(moves: readonly string[], timesMs: readonly number[], scramble: string): { pause: number | null; gap: number | null }[] | null {
  const ms = milestoneTimes({ scramble, moves, timesMs });
  if (ms.some((t) => t === null)) return null;
  const idx = ms.map((t) => timesMs.findIndex((x) => x === t));
  if (idx.some((i) => i < 0)) return null;
  const out: { pause: number | null; gap: number | null }[] = [];
  let prevEnd = -1;
  for (let k = 0; k < 7; k++) {
    const end = idx[k];
    const n = end - prevEnd;
    if (n <= 0) {
      out.push({ pause: null, gap: null });
      continue;
    }
    const first = timesMs[prevEnd + 1];
    const startT = k === 0 ? 0 : ms[k - 1]!;
    out.push({ pause: Math.max(0, first - startT), gap: n >= 2 ? (timesMs[end] - first) / (n - 1) : null });
    prevEnd = Math.max(prevEnd, end);
  }
  return out;
}

export function trainPersonalModel(solves: readonly Solve[]): PersonalModel | null {
  const usable = solves
    .filter((s) => s.scramble && s.reconstruction && s.moveTimestamps && s.penalty !== "dnf" && !s.event)
    .sort((a, b) => b.date - a.date)
    .slice(0, MAX_TRAIN);
  const pauses: number[][] = SEGMENTS.map(() => []);
  const gaps: number[][] = SEGMENTS.map(() => []);
  let used = 0;
  for (const s of usable) {
    const moves = s.reconstruction!.split(/\s+/).filter(Boolean);
    if (moves.length !== s.moveTimestamps!.length) continue;
    let st: ReturnType<typeof stretches> = null;
    try {
      st = stretches(moves, s.moveTimestamps!, s.scramble);
    } catch {
      st = null;
    }
    if (!st) continue;
    used++;
    st.forEach((x, k) => {
      if (x.pause !== null) pauses[k].push(x.pause);
      if (x.gap !== null && x.gap >= MIN_GAP_MS) gaps[k].push(x.gap);
    });
  }
  if (used < MIN_MODEL_SOLVES) return null;
  const allGaps = gaps.flat();
  if (allGaps.length === 0) return null;
  const build = (q: number): SegmentProfile[] =>
    SEGMENTS.map((_, k) => ({
      pauseMs: pauses[k].length >= MIN_SAMPLES ? quantile(pauses[k], q) : 0,
      gapMs: gaps[k].length >= MIN_SAMPLES ? quantile(gaps[k], q) : quantile(allGaps, q),
    }));
  return { solves: used, typical: build(0.5), good: build(0.25) };
}

export interface PredictedSolve {
  ghost: Ghost;
  /** Predicted time at the end of each of the seven stretches. */
  splitsMs: number[];
  totalMs: number;
  turns: number;
}

/** A CFOP solution of `scramble` (from the solver, off the main thread in the app), turned at your pace. Null if it can't be split into the seven stretches. */
export function predictSolve(model: PersonalModel, scramble: string, sol: CFOPSolution, mode: PredictMode = "typical"): PredictedSolve | null {
  const parts = [sol.cross, ...[0, 1, 2, 3].map((i) => sol.f2l[i]?.moves ?? []), sol.oll, sol.pll];
  const moves = parts.flat();
  if (moves.length === 0 || moves.join(" ") !== sol.full.join(" ")) return null;
  const profile = model[mode];
  const timesMs: number[] = [];
  const splitsMs: number[] = [];
  let t = 0;
  parts.forEach((part, k) => {
    part.forEach((_, i) => {
      t += i === 0 ? profile[k].pauseMs : profile[k].gapMs;
      t = Math.round(Math.max(t, (timesMs[timesMs.length - 1] ?? 0) + (timesMs.length ? MIN_GAP_MS : 0)));
      timesMs.push(t);
    });
    splitsMs.push(t);
  });
  const totalMs = t;
  return {
    ghost: {
      source: "predicted",
      label: `Predicted you, ${mode === "good" ? "good day" : "typical day"} ${(totalMs / 1000).toFixed(2)}`,
      scramble,
      moves,
      timesMs,
      totalMs,
      evenlyPaced: false,
    },
    splitsMs,
    totalMs,
    turns: moves.length,
  };
}
