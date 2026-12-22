/**
 * The turn strip: a solve drawn as a row of rounded bars, like a voice note. Tall where the turns came
 * fast, down to a dot where they stopped, in the colour of the step. It is the app's own way of showing
 * a solve, so the solve list, the recap, the share card and the reel all draw it from here.
 */

/** 0 cross, 1 F2L, 2 OLL, 3 PLL. */
export type StripStep = 0 | 1 | 2 | 3;

export interface StripBar {
  /** 0-1 along the solve, at the bar's middle. */
  at: number;
  /** 0-1: how fast the turning was there, against the fastest stretch drawn. */
  level: number;
  step: StripStep;
}

/** A gap shorter than this is just turning, not a pause worth pointing at. */
export const MIN_PAUSE_MS = 400;

/** When each step ended (ms from the start), from how long each took. A step that hasn't a time ends where the last one did. */
export function stepEnds(stepsMs: readonly (number | null)[]): number[] {
  let at = 0;
  return stepsMs.map((ms) => (at += ms ?? 0));
}

/** How busy the turning was at each moment asked about (0-1 against the busiest of them). `spreadMs` is how far one turn reaches either side. */
export function turnLevels(timesMs: readonly number[], atMs: readonly number[], spreadMs: number): number[] {
  const raw = atMs.map((at) => timesMs.reduce((sum, t) => sum + Math.exp(-(((at - t) / spreadMs) ** 2) / 2), 0));
  const max = Math.max(0, ...raw);
  return raw.map((v) => (max > 0 ? v / max : 0));
}

/** Wide enough to join neighbouring turns into one swell, and never narrower than a bar, so no turn falls between two. */
export function barSpread(msPerBar: number): number {
  return Math.max(200, msPerBar * 0.55);
}

/** The solve as `count` evenly spaced bars. */
export function stripBars(timesMs: readonly number[], totalMs: number, stepsMs: readonly (number | null)[], count: number): StripBar[] {
  if (!(totalMs > 0) || count < 1) return [];
  const ends = stepEnds(stepsMs);
  const mids = Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * totalMs);
  const levels = turnLevels(timesMs, mids, barSpread(totalMs / count));
  return mids.map((ms, i) => {
    const s = ends.findIndex((end) => ms <= end);
    return { at: ms / totalMs, level: levels[i], step: (s === -1 ? 3 : Math.min(3, s)) as StripStep };
  });
}

/** One SVG path (0-1000 wide, 0-100 tall) of a step's bars, drawn with round ends; "" when it has none. */
export function barsPath(bars: readonly StripBar[], step: StripStep): string {
  let d = "";
  for (const b of bars) {
    if (b.step !== step) continue;
    // Never quite zero length: a pause is a dot, not a missing bar.
    const half = Math.max(0.1, b.level * 44);
    d += `M${(b.at * 1000).toFixed(1)} ${(50 - half).toFixed(1)}V${(50 + half).toFixed(1)}`;
  }
  return d;
}

export interface StripPause {
  fromMs: number;
  toMs: number;
  ms: number;
}

/** The longest gap between two turns, or null when nothing in the solve was really a pause. */
export function longestPause(timesMs: readonly number[]): StripPause | null {
  let best: StripPause | null = null;
  for (let i = 1; i < timesMs.length; i++) {
    const ms = timesMs[i] - timesMs[i - 1];
    if (ms >= MIN_PAUSE_MS && ms > (best?.ms ?? 0)) best = { fromMs: timesMs[i - 1], toMs: timesMs[i], ms };
  }
  return best;
}
