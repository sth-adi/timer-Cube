import { describe, expect, it } from "vitest";
import { GyroAssembler, chunkGyroStream, readGyroChunk } from "./gyroWire";
import type { GyroStreamData } from "@/lib/gyro/solveGyro";

function stream(n: number): GyroStreamData {
  const range = Array.from({ length: n }, (_, i) => i);
  return {
    atMs: range.map((i) => i * 16.6667),
    qx: range.map((i) => Math.sin(i / 10)),
    qy: range.map((i) => Math.cos(i / 10)),
    qz: range.map(() => 0.123456789),
    qw: range.map(() => 0.5),
  };
}

describe("chunkGyroStream", () => {
  it("keeps a short stream in one piece and cuts a long one into pieces under the message limit", () => {
    expect(chunkGyroStream(stream(50))).toHaveLength(1);
    const long = chunkGyroStream(stream(3000));
    expect(long.length).toBeGreaterThan(1);
    for (const c of long) expect(JSON.stringify({ t: "gyro", ...c }).length).toBeLessThan(16_000);
    expect(long.every((c) => c.n === long.length)).toBe(true);
  });

  it("rounds to a size worth sending", () => {
    const [c] = chunkGyroStream(stream(5));
    expect(c.qz[0]).toBe(0.1235);
    expect(Number.isInteger(c.atMs[1])).toBe(true);
  });
});

describe("round trip", () => {
  it("reassembles the stream whatever order the pieces arrive in", () => {
    const original = stream(2500);
    const pieces = chunkGyroStream(original).map((c) => readGyroChunk(JSON.parse(JSON.stringify(c)))!);
    const a = new GyroAssembler();
    let result = null;
    for (const p of [...pieces].reverse()) result = a.add(p) ?? result;
    expect(result).not.toBeNull();
    expect(result!.atMs).toHaveLength(2500);
    expect(Math.abs(result!.qx[1234] - original.qx[1234])).toBeLessThan(0.0001);
    expect(result!.atMs[10]).toBe(Math.round(original.atMs[10]));
  });

  it("is not done until the last piece arrives", () => {
    const pieces = chunkGyroStream(stream(2500));
    const a = new GyroAssembler();
    expect(a.add(pieces[0])).toBeNull();
  });
});

describe("hostile input", () => {
  const ok = { i: 0, n: 1, atMs: [0, 10], qx: [0, 0], qy: [0, 0], qz: [0, 0], qw: [1, 1] };

  it("accepts a well-formed piece", () => {
    expect(readGyroChunk(ok)).not.toBeNull();
  });

  it("rejects malformed pieces", () => {
    expect(readGyroChunk(null)).toBeNull();
    expect(readGyroChunk({ ...ok, n: 0 })).toBeNull();
    expect(readGyroChunk({ ...ok, n: 100000 })).toBeNull();
    expect(readGyroChunk({ ...ok, i: 1 })).toBeNull();
    expect(readGyroChunk({ ...ok, i: 0.5 })).toBeNull();
    expect(readGyroChunk({ ...ok, qx: [0] })).toBeNull();
    expect(readGyroChunk({ ...ok, qw: [1, Number.NaN] })).toBeNull();
    expect(readGyroChunk({ ...ok, atMs: ["a", "b"] })).toBeNull();
    expect(readGyroChunk({ ...ok, atMs: [], qx: [], qy: [], qz: [], qw: [] })).toBeNull();
  });

  it("drops a stream whose times run backwards, or that is a single sample", () => {
    const a = new GyroAssembler();
    expect(a.add({ ...ok, atMs: [50, 10] })).toBeNull();
    expect(a.add({ i: 0, n: 1, atMs: [5], qx: [0], qy: [0], qz: [0], qw: [1] })).toBeNull();
  });
});
