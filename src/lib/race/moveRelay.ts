/**
 * Keeping the opponent's live cube in step with the real one. The cube store's move list is not
 * append-only: two quarter turns of one face become a double turn by replacing the last entry (R, R
 * becomes R2) and the list stays the same length. Sending only "what's new" therefore left the
 * watcher with the wrong turn and every turn after it applied to the wrong cube. Moves are sent by
 * position instead, and a move at a position replaces what was there and drops anything after it.
 */

export interface RelayedMove {
  token: string;
  timeStampMs: number;
}

/** The first position where `next` differs from what was already sent (or `prev.length` when only more were added). */
export function firstChangedIndex(prev: readonly RelayedMove[], next: readonly RelayedMove[]): number {
  const n = Math.min(prev.length, next.length);
  for (let i = 0; i < n; i++) {
    if (prev[i].token !== next[i].token || prev[i].timeStampMs !== next[i].timeStampMs) return i;
  }
  return n;
}

/** A recorded turn: a face, wide or slice turn, or a whole-cube rotation, with an optional ' or 2. */
const TOKEN = /^[URFDLBMESurfdlbxyz][2']?$/;

export const isMoveToken = (v: unknown): v is string => typeof v === "string" && TOKEN.test(v);

/** No real solve comes near this. */
const MAX_MOVES = 1500;

/**
 * The opponent's list after a move arrives for `index`: it replaces that position and drops anything
 * after it. A message from an older client (no index) is appended. A bad token or position is ignored.
 */
export function applyRemoteMove(list: readonly RelayedMove[], index: unknown, token: unknown, timeStampMs: unknown): RelayedMove[] {
  if (!isMoveToken(token) || typeof timeStampMs !== "number" || !Number.isFinite(timeStampMs)) return list as RelayedMove[];
  const move = { token, timeStampMs };
  if (index === undefined) return list.length >= MAX_MOVES ? (list as RelayedMove[]) : [...list, move];
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > list.length || index >= MAX_MOVES) return list as RelayedMove[];
  return [...list.slice(0, index), move];
}
