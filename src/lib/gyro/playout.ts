import type { Quat } from "./orientation";
import { rotationVector, springStep, type SpringPose } from "./smooth";

/**
 * Plays the cube's orientation back at the speed it really moved.
 *
 * Bluetooth delivers the samples unevenly: two at once, then a gap. Taking the arrival times at face value makes the cube
 * look as if it leapt and then stopped, and aiming ahead along those false speeds makes it whip past where it was going.
 * So the samples are put back on the even beat they were taken at, and the picture runs a fixed moment behind them, always
 * between two real samples: it shows where the cube was, at the speed it was going, and never a guess.
 */

interface Stamped {
  q: Quat;
  at: number;
}

/** The picture is this many beats behind the newest sample, plus whatever lateness the link has been showing. */
const BEATS_BEHIND = 1;
const MIN_DELAY_MS = 20;
const MAX_DELAY_MS = 110;
/** How fast the beat follows the arrivals: slow enough to ride out bunching. */
const FOLLOW = 0.12;
/** Takes the corner off the moment a late sample finally lands. Stiff, so it costs only a frame or so of lag. */
const SOFTEN_OMEGA = 60;
/** A silence this long is a pause in the stream, not lateness: the beat starts again from the next sample. */
const GAP_MS = 220;
const KEEP = 8;

const mul = (a: Quat, b: Quat): Quat => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});

type V3 = [number, number, number];
function turnBy(v: V3, q: Quat): Quat {
  const angle = Math.hypot(...v);
  const s = angle < 1e-9 ? 0.5 : Math.sin(angle / 2) / angle;
  const out = mul({ w: Math.cos(angle / 2), x: v[0] * s, y: v[1] * s, z: v[2] * s }, q);
  const n = Math.hypot(out.x, out.y, out.z, out.w) || 1;
  return { x: out.x / n, y: out.y / n, z: out.z / n, w: out.w / n };
}

/** The speed (rad per ms) through sample `i`, from the samples either side of it. */
function speedAt(s: readonly Stamped[], i: number): V3 {
  const a = s[Math.max(0, i - 1)];
  const b = s[Math.min(s.length - 1, i + 1)];
  const dt = b.at - a.at;
  if (!(dt > 0)) return [0, 0, 0];
  const v = rotationVector(a.q, b.q);
  return [v[0] / dt, v[1] / dt, v[2] / dt];
}

export class PosePlayout {
  private samples: Stamped[] = [];
  private beat = 0;
  private late = 0;
  private lastArrival = 0;
  /** drawn time, eased so that a change of delay never makes the picture jump */
  private delay = 0;
  private pose: SpringPose | null = null;
  private drawnAt = 0;

  push(q: Quat, arrivalMs: number): void {
    const last = this.samples[this.samples.length - 1];
    if (!last || arrivalMs - this.lastArrival > GAP_MS) {
      // the cube was resting (or this is the start): the old pose still held a beat ago
      const beat = this.beat || 40;
      this.samples = last ? [{ q: last.q, at: arrivalMs - beat }, { q, at: arrivalMs }] : [{ q, at: arrivalMs }];
      this.lastArrival = arrivalMs;
      return;
    }
    const gap = arrivalMs - this.lastArrival;
    this.lastArrival = arrivalMs;
    this.beat = this.beat ? this.beat + (gap - this.beat) * 0.08 : Math.max(8, gap);
    const due = last.at + this.beat;
    let at = due + (arrivalMs - due) * FOLLOW;
    at = Math.max(last.at + this.beat * 0.4, Math.min(at, arrivalMs + this.beat * 0.5));
    this.late = Math.max(this.late * 0.97, arrivalMs - at);
    this.samples.push({ q, at });
    if (this.samples.length > KEEP) this.samples.shift();
  }

  /** The pose to draw at `nowMs`, and whether the cube has come to rest in it. Null before the first sample. */
  at(nowMs: number): { q: Quat; settled: boolean } | null {
    const aim = this.aimAt(nowMs);
    if (!aim) return null;
    const dt = nowMs - this.drawnAt;
    this.drawnAt = nowMs;
    const next = this.pose && dt < GAP_MS ? springStep(this.pose, aim.q, Math.max(0, dt), SOFTEN_OMEGA) : { q: aim.q, w: [0, 0, 0] as const, settled: true };
    this.pose = next;
    return { q: next.q, settled: aim.settled && next.settled };
  }

  private aimAt(nowMs: number): { q: Quat; settled: boolean } | null {
    const s = this.samples;
    if (s.length === 0) return null;
    const want = Math.min(MAX_DELAY_MS, Math.max(MIN_DELAY_MS, (this.beat || 40) * BEATS_BEHIND + this.late));
    this.delay = this.delay ? this.delay + (want - this.delay) * 0.02 : want;
    const t = nowMs - this.delay;
    const end = s.length - 1;
    if (t >= s[end].at) return { q: s[end].q, settled: t - s[end].at > GAP_MS };
    if (t <= s[0].at) return { q: s[0].q, settled: false };
    let i = end - 1;
    while (i > 0 && s[i].at > t) i--;
    const a = s[i];
    const b = s[i + 1];
    const dt = b.at - a.at;
    const u = (t - a.at) / dt;
    // a cubic through both samples that leaves and arrives at their real speeds
    const d = rotationVector(a.q, b.q);
    const va = speedAt(s, i);
    const vb = speedAt(s, i + 1);
    const h1 = u * (1 - u) * (1 - u) * dt;
    const h2 = -u * u * (1 - u) * dt;
    const h3 = u * u * (3 - 2 * u);
    return { q: turnBy([0, 1, 2].map((k) => h1 * va[k] + h3 * d[k] + h2 * vb[k]) as V3, a.q), settled: false };
  }
}
