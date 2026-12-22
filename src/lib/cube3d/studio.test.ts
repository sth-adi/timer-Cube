import { describe, expect, it } from "vitest";
import { studioLight } from "./lookStyle";
import { studioEquirect } from "./studio";

describe("the studio", () => {
  const w = 128;
  const h = 64;
  const at = (d: Float32Array, x: number, y: number) => d[(y * w + ((x + w) % w)) * 4];
  it("is brightest overhead and never black", () => {
    const d = studioEquirect(w, h, 0, studioLight(null));
    expect(at(d, 0, h - 1)).toBeGreaterThan(at(d, 0, 0) * 5);
    for (let i = 0; i < d.length; i += 4) expect(d[i]).toBeGreaterThan(0.1);
  });
  it("goes round with the camera", () => {
    const a = studioEquirect(w, h, 0, studioLight(null));
    const b = studioEquirect(w, h, 90, studioLight(null));
    for (let x = 0; x < w; x += 5) expect(at(b, x - w / 4, 40)).toBeCloseTo(at(a, x, 40), 4);
  });
});
