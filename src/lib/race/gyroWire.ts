import type { GyroStreamData } from "@/lib/gyro/solveGyro";

/**
 * Sending a solve's gyro stream to the opponent so their replay can tilt the Gyro Twin too. A data
 * channel message has a size limit that differs by browser, so the stream goes in small pieces and is
 * put back together on the other side. Everything arriving is from a peer, so it is checked.
 */

export interface GyroChunk {
  /** Position of this piece, from 0, and how many pieces there are. */
  i: number;
  n: number;
  atMs: number[];
  qx: number[];
  qy: number[];
  qz: number[];
  qw: number[];
}

/** About 12 KB of JSON per message: under every browser's limit. */
const TARGET_BYTES = 12_000;
/** Generous for a real solve (a few hundred samples), small enough that a peer can't make us hold much. */
const MAX_SAMPLES = 20_000;
const MAX_CHUNKS = 400;

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** The stream cut into pieces, with the quaternion parts rounded to 4 places and times to whole ms (invisible in a replay, a third of the size). */
export function chunkGyroStream(stream: GyroStreamData): GyroChunk[] {
  const count = Math.min(stream.atMs.length, MAX_SAMPLES);
  // One sample is five numbers, roughly 40 bytes written out.
  const perChunk = Math.max(1, Math.floor(TARGET_BYTES / 40));
  const n = Math.max(1, Math.ceil(count / perChunk));
  const chunks: GyroChunk[] = [];
  for (let i = 0; i < n; i++) {
    const from = i * perChunk;
    const to = Math.min(count, from + perChunk);
    chunks.push({
      i,
      n,
      atMs: stream.atMs.slice(from, to).map((v) => Math.round(v)),
      qx: stream.qx.slice(from, to).map((v) => round(v, 4)),
      qy: stream.qy.slice(from, to).map((v) => round(v, 4)),
      qz: stream.qz.slice(from, to).map((v) => round(v, 4)),
      qw: stream.qw.slice(from, to).map((v) => round(v, 4)),
    });
  }
  return chunks;
}

const isNumbers = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => typeof x === "number" && Number.isFinite(x));

/** One piece read off the wire, or null if it isn't a well-formed piece. */
export function readGyroChunk(value: unknown): GyroChunk | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const { i, n } = v;
  if (typeof i !== "number" || typeof n !== "number" || !Number.isInteger(i) || !Number.isInteger(n)) return null;
  if (n < 1 || n > MAX_CHUNKS || i < 0 || i >= n) return null;
  const { atMs, qx, qy, qz, qw } = v;
  if (!isNumbers(atMs) || !isNumbers(qx) || !isNumbers(qy) || !isNumbers(qz) || !isNumbers(qw)) return null;
  if (atMs.length === 0 || atMs.length > MAX_SAMPLES) return null;
  if ([qx, qy, qz, qw].some((a) => a.length !== atMs.length)) return null;
  return { i, n, atMs, qx, qy, qz, qw };
}

/** Collects pieces until the whole stream is here. A new `n` (a different stream) starts over. */
export class GyroAssembler {
  private parts = new Map<number, GyroChunk>();
  private total = 0;

  reset(): void {
    this.parts.clear();
    this.total = 0;
  }

  /** Adds a piece; returns the whole stream once every piece has arrived, otherwise null. */
  add(chunk: GyroChunk): GyroStreamData | null {
    if (chunk.n !== this.total) {
      this.parts.clear();
      this.total = chunk.n;
    }
    this.parts.set(chunk.i, chunk);
    if (this.parts.size < this.total) return null;
    const atMs: number[] = [];
    const qx: number[] = [];
    const qy: number[] = [];
    const qz: number[] = [];
    const qw: number[] = [];
    for (let i = 0; i < this.total; i++) {
      const p = this.parts.get(i);
      if (!p) return null;
      atMs.push(...p.atMs);
      qx.push(...p.qx);
      qy.push(...p.qy);
      qz.push(...p.qz);
      qw.push(...p.qw);
    }
    if (atMs.length > MAX_SAMPLES || atMs.length < 2) {
      this.reset();
      return null;
    }
    // Times must run forward; a replay interpolates between neighbours.
    for (let i = 1; i < atMs.length; i++) {
      if (atMs[i] < atMs[i - 1]) {
        this.reset();
        return null;
      }
    }
    this.reset();
    return { atMs, qx, qy, qz, qw };
  }
}
