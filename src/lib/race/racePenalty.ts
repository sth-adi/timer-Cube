import type { Penalty } from "@/types";

/**
 * How a race result counts penalties. Both racers inspect and start on their own, so the race is
 * decided on each one's own time: +2 adds two seconds, a DNF loses to any finished time. A DNF is
 * carried as a time larger than any real solve so every comparison (who won, ratings) just works
 * without a special case, and is only turned back into the word "DNF" when shown.
 */
export const RACE_DNF_MS = 3_599_999;
export const PLUS_TWO_MS = 2000;

export function effectiveRaceMs(rawMs: number, penalty: Penalty): number {
  if (penalty === "dnf") return RACE_DNF_MS;
  return penalty === "plus2" ? rawMs + PLUS_TWO_MS : rawMs;
}

export const isRaceDnf = (ms: number): boolean => ms >= RACE_DNF_MS;

/** "12.34", "12.34+" for a +2, or "DNF". `format` is the app's time formatter. */
export function raceTimeLabel(ms: number, penalty: Penalty, format: (ms: number) => string): string {
  if (isRaceDnf(ms) || penalty === "dnf") return "DNF";
  return penalty === "plus2" ? `${format(ms)}+` : format(ms);
}

/** What a finished race says about the result, from effective times. */
export function raceVerdict(mine: number, theirs: number): { result: "won" | "lost" | "tied"; byMs: number | null } {
  if (isRaceDnf(mine) && isRaceDnf(theirs)) return { result: "tied", byMs: null };
  if (mine === theirs) return { result: "tied", byMs: 0 };
  const result = mine < theirs ? "won" : "lost";
  // A margin over a DNF is not a time.
  return { result, byMs: isRaceDnf(mine) || isRaceDnf(theirs) ? null : Math.abs(mine - theirs) };
}

/** Whether a phase message from a peer is one we know. */
export const RACE_PHASES = ["waiting", "scrambling", "inspecting", "solving", "done"] as const;
export type RacePhase = (typeof RACE_PHASES)[number];
export const asRacePhase = (v: unknown): RacePhase | null => (typeof v === "string" && (RACE_PHASES as readonly string[]).includes(v) ? (v as RacePhase) : null);

/** The penalty a peer claims for its result; anything else is "none". */
export const asPenalty = (v: unknown): Penalty => (v === "plus2" || v === "dnf" ? v : "none");
