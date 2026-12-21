import { crossHeuristic } from "@/lib/solvers/cross";
import { PAIR_LABELS, crossSolved, replayStates, type XraySolveInput } from "./common";
import { analyzeF2lFlow } from "./f2lFlow";

/**
 * Regret: how many turns each stretch of the solve wasted against the true
 * minimum, and which individual turns were the wasted ones. Cross and every F2L
 * pair are measured exactly, from the position you were actually in, off the
 * same exact distance tables the rest of X-Ray uses, so "optimal" here is a
 * real lower bound, not an estimate. (The last layer isn't covered.)
 */

export interface RegretSegment {
  kind: "cross" | "pair";
  label: string;
  /** Inclusive move indices spanned. */
  startMove: number;
  endMove: number;
  used: number;
  optimal: number;
  /** Turns beyond the minimum (never negative). */
  extra: number;
  /** Time spent on the stretch, and the share of it that the extra turns account for. */
  ms: number;
  extraMs: number;
}

export interface RegretMark {
  moveIndex: number;
  /** progress: got a step closer; neutral: moved sideways; backward: made it worse. */
  kind: "progress" | "neutral" | "backward";
}

export interface RegretReport {
  segments: RegretSegment[];
  marks: RegretMark[];
  totalExtra: number;
  totalExtraMs: number;
  /** The segment that wasted the most time, if any wasted anything. */
  worst: RegretSegment | null;
}

function markFor(before: number, after: number): RegretMark["kind"] {
  return after < before ? "progress" : after === before ? "neutral" : "backward";
}

export function analyzeRegret(input: XraySolveInput): RegretReport | null {
  const { start, after } = replayStates(input.scramble, input.moves);
  const crossIdx = after.findIndex(crossSolved);
  if (crossIdx < 0) return null;
  const t = (i: number) => input.timesMs[i] ?? 0;

  const segments: RegretSegment[] = [];
  const marks: RegretMark[] = [];

  const crossOptimal = crossHeuristic(start);
  const crossUsed = crossIdx + 1;
  const crossMs = Math.max(0, t(crossIdx));
  let prev = crossHeuristic(start);
  for (let i = 0; i <= crossIdx; i++) {
    const d = crossHeuristic(after[i]);
    marks.push({ moveIndex: i, kind: markFor(prev, d) });
    prev = d;
  }
  const crossExtra = Math.max(0, crossUsed - crossOptimal);
  segments.push({
    kind: "cross",
    label: "Cross",
    startMove: 0,
    endMove: crossIdx,
    used: crossUsed,
    optimal: crossOptimal,
    extra: crossExtra,
    ms: crossMs,
    extraMs: crossUsed ? (crossMs * crossExtra) / crossUsed : 0,
  });

  const flow = analyzeF2lFlow(input);
  if (flow) {
    const base = flow.points[0]?.moveIndex ?? crossIdx;
    for (const d of flow.decisions) {
      for (let i = d.startIndex + 1; i <= d.endIndex; i++) {
        const before = flow.points[i - 1 - base]?.distances[d.pair];
        const now = flow.points[i - base]?.distances[d.pair];
        if (before === undefined || now === undefined) continue;
        marks.push({ moveIndex: i, kind: markFor(before, now) });
      }
      const extra = Math.max(0, d.movesUsed - d.chosenDistance);
      const ms = Math.max(0, d.endMs - d.startMs);
      segments.push({
        kind: "pair",
        label: `${PAIR_LABELS[d.pair]} pair`,
        startMove: d.startIndex + 1,
        endMove: d.endIndex,
        used: d.movesUsed,
        optimal: d.chosenDistance,
        extra,
        ms,
        extraMs: d.movesUsed ? (ms * extra) / d.movesUsed : 0,
      });
    }
  }

  const totalExtra = segments.reduce((s, x) => s + x.extra, 0);
  const totalExtraMs = segments.reduce((s, x) => s + x.extraMs, 0);
  const worst = segments.reduce<RegretSegment | null>((w, x) => (x.extra > 0 && (!w || x.extraMs > w.extraMs) ? x : w), null);
  return { segments, marks, totalExtra, totalExtraMs, worst };
}
