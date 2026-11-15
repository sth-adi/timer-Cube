import type { PostSolvePhaseRow } from "@/lib/analysis/postSolveTable";
import { solveBreakdown, type SolveBreakdown } from "@/lib/analysis/solveBreakdown";
import type { Solve } from "@/types";

/**
 * The post-race recap: each racer's finished solve rebuilt the way any saved smart-cube solve is
 * (analysis/solveBreakdown.ts), then set side by side. Pure — the UI (components/race/RaceRecap.tsx)
 * only draws what this returns.
 */

/** One turn of a finished solve, timed in ms from that racer's own first turn. */
export interface RecapMove {
  token: string;
  tMs: number;
}

/** A recorded turn: a face, wide or slice turn, or a whole-cube rotation, with an optional ' or 2. */
const TOKEN = /^[URFDLBMESurfdlbxyz][2']?$/;
/** No real solve comes near this; it stops a peer sending an endless list. */
const MAX_MOVES = 1500;

/**
 * A move list read off the wire, or null when it isn't a plausible solve: the opponent's data is
 * untrusted input, and the recap replays it on a virtual cube.
 */
export function sanitizeRecapMoves(value: unknown): RecapMove[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MOVES) return null;
  const out: RecapMove[] = [];
  let prev = -Infinity;
  for (const m of value) {
    if (!m || typeof m !== "object") return null;
    const { token, tMs } = m as { token?: unknown; tMs?: unknown };
    if (typeof token !== "string" || !TOKEN.test(token)) return null;
    if (typeof tMs !== "number" || !Number.isFinite(tMs) || tMs < 0 || tMs > 3_600_000 || tMs < prev) return null;
    prev = tMs;
    out.push({ token, tMs });
  }
  return out;
}

/** The racer's solve in the shape the saved-solve breakdown reads (turns with a time for each). */
export function racerSolve(scramble: string, moves: readonly RecapMove[], timeMs: number, date: number): Solve | null {
  if (!scramble || moves.length === 0) return null;
  return {
    id: "race",
    sessionId: "",
    timeMs,
    penalty: "none",
    scramble,
    date,
    reconstruction: moves.map((m) => m.token).join(" "),
    moveTimestamps: moves.map((m) => m.tMs),
  };
}

/** The recap breakdown of one racer's solve, or null when it can't be rebuilt (no cube moves, or the turns don't solve the scramble). */
export function racerBreakdown(scramble: string, moves: readonly RecapMove[] | null, timeMs: number, date: number): SolveBreakdown | null {
  if (!moves) return null;
  const solve = racerSolve(scramble, moves, timeMs, date);
  return solve ? solveBreakdown(solve) : null;
}

export interface PhaseSplit {
  /** Time spent in the phase. */
  durationMs: number | null;
  /** When it finished, from the racer's first turn. */
  endMs: number | null;
  /** The pause before the first turn toward it — reading the case. */
  recognitionMs: number | null;
  /** The case recognised for OLL and PLL. */
  caseName: string | null;
}

export interface SplitComparison {
  label: string;
  me: PhaseSplit;
  them: PhaseSplit;
  /** My phase time minus theirs: negative means I was faster. Null when either is unknown. */
  deltaMs: number | null;
  winner: "me" | "them" | "tie" | null;
  /** My finish time of this phase minus theirs: negative means I was ahead at that point. */
  gapAfterMs: number | null;
}

const splitOf = (row: PostSolvePhaseRow | undefined): PhaseSplit => ({
  durationMs: row?.totalMs ?? null,
  endMs: row?.atMs ?? null,
  recognitionMs: row?.recognitionMs ?? null,
  caseName: row?.caseName ?? null,
});

/** The two racers' recap rows lined up phase by phase (matched by label: Cross, F2L 1-4, OLL, PLL). */
export function compareSplits(mine: readonly PostSolvePhaseRow[], theirs: readonly PostSolvePhaseRow[]): SplitComparison[] {
  const labels: string[] = [];
  for (const r of [...mine, ...theirs]) if (!labels.includes(r.label)) labels.push(r.label);
  const order = (l: string) => (l === "Cross" ? 0 : l.startsWith("F2L") ? 1 + Number(l.slice(4)) / 10 : l === "OLL" ? 2 : l === "PLL" ? 3 : 4);
  labels.sort((a, b) => order(a) - order(b));
  return labels.map((label) => {
    const me = splitOf(mine.find((r) => r.label === label));
    const them = splitOf(theirs.find((r) => r.label === label));
    const deltaMs = me.durationMs !== null && them.durationMs !== null ? me.durationMs - them.durationMs : null;
    return {
      label,
      me,
      them,
      deltaMs,
      winner: deltaMs === null ? null : deltaMs < 0 ? "me" : deltaMs > 0 ? "them" : "tie",
      gapAfterMs: me.endMs !== null && them.endMs !== null ? me.endMs - them.endMs : null,
    };
  });
}

export interface RaceStory {
  /** The phase that opened the biggest gap, and who won it. */
  decisive: { label: string; by: "me" | "them"; ms: number } | null;
  /** The racer who led at the most phase boundaries, and how many of them. */
  leadChanges: number;
}

/** A one-line read of how the race was won: where the biggest swing was, and how often the lead changed hands. */
export function raceStory(rows: readonly SplitComparison[]): RaceStory {
  let decisive: RaceStory["decisive"] = null;
  for (const r of rows) {
    if (r.deltaMs === null || r.deltaMs === 0) continue;
    const ms = Math.abs(r.deltaMs);
    if (!decisive || ms > decisive.ms) decisive = { label: r.label, by: r.deltaMs < 0 ? "me" : "them", ms };
  }
  let leadChanges = 0;
  let last: "me" | "them" | null = null;
  for (const r of rows) {
    if (r.gapAfterMs === null || r.gapAfterMs === 0) continue;
    const leader = r.gapAfterMs < 0 ? "me" : "them";
    if (last !== null && leader !== last) leadChanges++;
    last = leader;
  }
  return { decisive, leadChanges };
}

/** The gap (mine minus theirs, ms) at each phase boundary, from the start: the points of the lead graph. */
export function leadPoints(rows: readonly SplitComparison[]): { endMs: number; gapMs: number }[] {
  const pts: { endMs: number; gapMs: number }[] = [{ endMs: 0, gapMs: 0 }];
  for (const r of rows) {
    if (r.gapAfterMs === null || r.me.endMs === null || r.them.endMs === null) continue;
    pts.push({ endMs: Math.max(r.me.endMs, r.them.endMs), gapMs: r.gapAfterMs });
  }
  return pts;
}
