import { describe, expect, it } from "vitest";
import { PosePlayout } from "./playout";
import { quatAngleDeg } from "./smooth";

const yaw = (deg: number) => ({ x: 0, y: Math.sin((deg * Math.PI) / 360), z: 0, w: Math.cos((deg * Math.PI) / 360) });
/** A quarter regrip there and back every 0.7 s: 250 ms each, 540 degrees a second at its fastest. */
const truth = (t: number) => {
  const s = Math.min(1, Math.max(0, ((t % 700) - 150) / 250));
  const k = s * s * (3 - 2 * s);
  return (Math.floor(t / 700) % 2 ? 1 - k : k) * 90;
};

/** Plays a stream through at 60 fps: the fastest it was drawn (against the real fastest) and how far past the real stops it went. */
function play(hz: number, delivery: "even" | "jitter" | "bunched") {
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const beat = 1000 / hz;
  const samples = Array.from({ length: Math.floor(14_000 / beat) }, (_, i) => {
    const t = i * beat;
    return { t, at: delivery === "jitter" ? t + 15 + rnd() * beat * 0.8 : delivery === "bunched" && i % 2 === 0 ? t + beat + 14 : t + 15 };
  }).sort((a, b) => a.at - b.at || a.t - b.t);
  const p = new PosePlayout();
  let k = 0;
  let drawn = yaw(0);
  let fastest = 0;
  let past = 0;
  for (let now = 0; now < 13_500; now += 1000 / 60) {
    for (; k < samples.length && samples[k].at <= now; k++) p.push(yaw(truth(samples[k].t)), samples[k].at);
    const q = p.at(now)?.q;
    if (!q) continue;
    if (now > 2000) {
      fastest = Math.max(fastest, (quatAngleDeg(drawn, q) * 60) / 540);
      const deg = (Math.atan2(q.y, q.w) * 360) / Math.PI;
      past = Math.max(past, deg - 90, -deg);
    }
    drawn = q;
  }
  return { fastest, past };
}

describe("PosePlayout", () => {
  for (const hz of [20, 30, 50])
    for (const delivery of ["even", "jitter", "bunched"] as const)
      it(`moves at the cube's own speed: ${hz} samples a second, ${delivery}`, () => {
        const { fastest, past } = play(hz, delivery);
        expect(fastest).toBeLessThan(1.05);
        expect(fastest).toBeGreaterThan(0.85);
        expect(past).toBeLessThan(1);
      });
  it("has nothing to draw before a sample, and comes to rest on the last one", () => {
    const p = new PosePlayout();
    expect(p.at(0)).toBeNull();
    for (let i = 0; i < 10; i++) p.push(yaw(i), i * 40);
    let last = p.at(360)!;
    for (let t = 376; t < 1200; t += 16) last = p.at(t)!;
    expect(last.settled).toBe(true);
    expect(quatAngleDeg(last.q, yaw(9))).toBeLessThan(0.1);
  });
});
