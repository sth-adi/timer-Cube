import { SphericalHarmonics3, Vector3 } from "three";
import type { StudioLight } from "./lookStyle";

/**
 * The photo studio the cube stands in, as a formula: how bright the room is in any direction. There are no lamps in the
 * scene, only this. The renderer turns it into its reflection map, and the reference path tracer (scripts/cube-truth) is
 * given the very same numbers, so the two can be compared pixel by pixel.
 *
 * Directions are measured from the camera's side: azimuth 0 is behind the camera, + to its right, elevation 0 the horizon (degrees).
 */

export interface Softbox {
  az: number;
  el: number;
  /** half sizes and edge softness, degrees */
  halfAz: number;
  halfEl: number;
  soft: number;
  power: number;
  tint: keyof StudioLight;
}

export const SOFTBOXES: readonly Softbox[] = [
  // the big overhead panel, a little toward the camera: most of the light
  { az: 0, el: 90, halfAz: 180, halfEl: 38, soft: 16, power: 4.4, tint: "key" },
  // a broad window over the camera's left shoulder, for the front faces
  { az: -38, el: 30, halfAz: 34, halfEl: 24, soft: 12, power: 4.6, tint: "key" },
  { az: 72, el: 22, halfAz: 24, halfEl: 26, soft: 12, power: 3.4, tint: "fill" },
  // tall thin strips: the reflections that slide over the stickers as the cube tilts
  { az: -82, el: 2, halfAz: 5, halfEl: 44, soft: 3, power: 7, tint: "fill" },
  { az: 128, el: 2, halfAz: 6, halfEl: 44, soft: 3, power: 5, tint: "rim" },
  // low behind the cube: a gleam across the top face and along the far edges
  { az: 180, el: 16, halfAz: 34, halfEl: 5, soft: 4, power: 6, tint: "rim" },
];

/** The room itself: dim walls, and a floor that gives a little light back. */
const WALL = 0.32;
const FLOOR = 0.2;

const step = (edge: number, soft: number, x: number) => {
  const t = Math.min(1, Math.max(0, (edge + soft - x) / (2 * soft)));
  return t * t * (3 - 2 * t);
};
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

const room = (el: number) => FLOOR + (WALL - FLOOR) * step(0, 25, -el);

/** The studio as an equirectangular RGBA float image, laid out the way three.js reads one (first row looks straight down). `yawDeg` is where the camera stands. */
export function studioEquirect(width: number, height: number, yawDeg: number, light: StudioLight): Float32Array {
  const data = new Float32Array(width * height * 4);
  // Every softbox is a row profile times a column profile, so the columns are worked out once.
  const across = SOFTBOXES.map((b) =>
    Float32Array.from({ length: width }, (_, x) => {
      // three.js: u = atan2(z, x) / 2pi + 0.5; azimuth here runs from +z toward +x
      const phi = ((x + 0.5) / width - 0.5) * 360;
      return b.halfAz >= 180 ? 1 : step(b.halfAz, b.soft, Math.abs(wrap(90 - phi - yawDeg - b.az)));
    }),
  );
  for (let y = 0; y < height; y++) {
    const el = ((y + 0.5) / height - 0.5) * 180;
    const base = room(el);
    const row = y * width * 4;
    for (let i = row; i < row + width * 4; i += 4) {
      data[i] = data[i + 1] = data[i + 2] = base;
      data[i + 3] = 1;
    }
    SOFTBOXES.forEach((b, bi) => {
      const k = step(b.halfEl, b.soft, Math.abs(el - b.el)) * b.power;
      if (k === 0) return;
      const [r, g, bl] = light[b.tint];
      for (let x = 0; x < width; x++) {
        const v = k * across[bi][x];
        if (v === 0) continue;
        data[row + x * 4] += v * r;
        data[row + x * 4 + 1] += v * g;
        data[row + x * 4 + 2] += v * bl;
      }
    });
  }
  return data;
}

/** The same studio boiled down to how much soft light reaches a surface facing any given way. */
export function studioSoftLight(yawDeg: number, light: StudioLight): SphericalHarmonics3 {
  const w = 64;
  const h = 32;
  const data = studioEquirect(w, h, yawDeg, light);
  const sh = new SphericalHarmonics3();
  const basis: number[] = new Array(9).fill(0);
  const dir = new Vector3();
  const colour = new Vector3();
  for (let y = 0; y < h; y++) {
    const el = ((y + 0.5) / h - 0.5) * Math.PI;
    const solid = ((2 * Math.PI) / w) * (Math.PI / h) * Math.cos(el);
    for (let x = 0; x < w; x++) {
      const phi = ((x + 0.5) / w - 0.5) * 2 * Math.PI;
      SphericalHarmonics3.getBasisAt(dir.set(Math.cos(phi) * Math.cos(el), Math.sin(el), Math.sin(phi) * Math.cos(el)), basis);
      colour.fromArray(data, (y * w + x) * 4).multiplyScalar(solid);
      sh.coefficients.forEach((c, i) => c.addScaledVector(colour, basis[i]));
    }
  }
  return sh;
}
