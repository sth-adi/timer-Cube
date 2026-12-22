import { newCube } from "@/lib/cube-engine/engine";
import { slerpQuat, type Quat } from "./orientation";
import type { GyroStreamData } from "./solveGyro";

const quatAt = (s: GyroStreamData, i: number): Quat => ({ x: s.qx[i], y: s.qy[i], z: s.qz[i], w: s.qw[i] });

const evened = new WeakMap<GyroStreamData, number[]>();
/** Samples either side that the beat around one is read from, and the silence (ms) that breaks a beat. */
const EVEN_REACH = 5;
const EVEN_GAP_MS = 220;

/**
 * When each sample was really taken. The recorded times are when Bluetooth delivered them, two at once and then a gap, which
 * replays as a leap and a stall; the cube took them at a steady beat, so each is put on the straight line through its neighbours.
 */
export function evenTimes(stream: GyroStreamData): number[] {
  const known = evened.get(stream);
  if (known) return known;
  const raw = stream.atMs;
  const out: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    let a = i;
    let b = i;
    while (a > 0 && i - a < EVEN_REACH && raw[a] - raw[a - 1] < EVEN_GAP_MS) a--;
    while (b < raw.length - 1 && b - i < EVEN_REACH && raw[b + 1] - raw[b] < EVEN_GAP_MS) b++;
    const n = b - a + 1;
    let at = raw[i];
    if (n >= 4) {
      let mean = 0;
      for (let k = a; k <= b; k++) mean += raw[k] / n;
      const mid = (a + b) / 2;
      let up = 0;
      let down = 0;
      for (let k = a; k <= b; k++) {
        up += (k - mid) * (raw[k] - mean);
        down += (k - mid) * (k - mid);
      }
      at = mean + (up / down) * (i - mid);
    }
    out.push(i > 0 ? Math.max(at, out[i - 1] + 1) : at);
  }
  evened.set(stream, out);
  return out;
}

/**
 * The cube's recorded orientation `t` ms into the solve: slerped between the samples either side
 * of it, and held at the first/last sample outside the stream's range. Null for an empty stream.
 */
export function streamQuatAt(stream: GyroStreamData | null | undefined, t: number): Quat | null {
  const n = stream?.atMs.length ?? 0;
  if (!stream || n === 0) return null;
  const at = evenTimes(stream);
  if (t <= at[0]) return quatAt(stream, 0);
  if (t >= at[n - 1]) return quatAt(stream, n - 1);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at[mid] <= t) lo = mid;
    else hi = mid;
  }
  const t0 = at[lo];
  const t1 = at[hi];
  return slerpQuat(quatAt(stream, lo), quatAt(stream, hi), t1 > t0 ? (t - t0) / (t1 - t0) : 0);
}

/**
 * How far into the solve (real ms) a replay is when it sits `positionMs` into its own timeline.
 * The replay squeezes long pauses and gives every turn a fixed length, so its clock isn't the
 * solve's: the end of each move's turn on the replay maps to when that move was really made (a cube
 * reports a turn as it clicks into place), and the
 * stretches between are interpolated. Before the first move and after the last it runs at 1:1.
 * `moveMs` is when each move was made, ms from the solve's start, one per entry of `anchors`.
 */
export function solveMsAtPosition(anchors: readonly number[], moveMs: readonly number[], positionMs: number): number {
  const n = Math.min(anchors.length, moveMs.length);
  if (n === 0) return Math.max(0, positionMs);
  if (positionMs <= anchors[0]) return Math.max(0, moveMs[0] + (positionMs - anchors[0]));
  if (positionMs >= anchors[n - 1]) return moveMs[n - 1] + (positionMs - anchors[n - 1]);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (anchors[mid] <= positionMs) lo = mid;
    else hi = mid;
  }
  const span = anchors[hi] - anchors[lo];
  return span > 0 ? moveMs[lo] + ((positionMs - anchors[lo]) / span) * (moveMs[hi] - moveMs[lo]) : moveMs[lo];
}

/**
 * The cube's stickers after each of `moves`, starting from `setup` (a scramble, or a scramble plus
 * the moves already made): one string more than there are moves, the first being the setup itself.
 * Null if the setup or a move can't be applied.
 */
export function faceletsAfterMoves(setup: string, moves: readonly string[]): string[] | null {
  try {
    const cube = newCube();
    if (setup.trim()) cube.move(setup.trim());
    const out = [cube.asString()];
    for (const m of moves) {
      cube.move(m);
      out.push(cube.asString());
    }
    return out;
  } catch {
    return null;
  }
}
