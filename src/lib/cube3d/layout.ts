import { STICKERS, moveGeometry, type MoveSpec, type Vec3 } from "@/lib/cube-engine/stickerTurns";

/**
 * Pure maths behind the 3D renderer (no three.js import, so it is cheap to test and never lands in a bundle).
 *
 * The facelet geometry in stickerTurns uses CSS 3D axes (x right, y DOWN, z toward the viewer). Three.js is
 * y-up right-handed, and so are the gyro quaternions, so a CSS point (x, y, z) is drawn at (x, -y, z); a turn
 * about CSS x or z then runs the opposite way round in three.js (the y flip), a turn about y the same way.
 */

export interface CubieSticker {
  /** facelet index 0..53 */
  index: number;
  /** outward normal in three.js axes */
  normal: Vec3;
}

export interface CubieLayout {
  key: string;
  /** rest position in three.js axes, one unit per cubie */
  pos: Vec3;
  /** the same cubie's coordinates in stickerTurns' CSS axes (what moveGeometry's layers are measured in) */
  css: Vec3;
  stickers: CubieSticker[];
}

const toThree = (v: Vec3): Vec3 => [v[0] === 0 ? 0 : v[0], v[1] === 0 ? 0 : -v[1], v[2] === 0 ? 0 : v[2]];

/** The 26 outer cubies and the facelets they carry. */
export const CUBIE_LAYOUT: readonly CubieLayout[] = (() => {
  const map = new Map<string, CubieLayout>();
  STICKERS.forEach((s, index) => {
    const key = s.cubie.join(",");
    const c = map.get(key) ?? { key, pos: toThree(s.cubie), css: s.cubie, stickers: [] };
    c.stickers.push({ index, normal: toThree(s.normal) });
    map.set(key, c);
  });
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const key = [x, y, z].join(",");
        if (!map.has(key) && !(x === 0 && y === 0 && z === 0)) map.set(key, { key, pos: toThree([x, y, z]), css: [x, y, z], stickers: [] });
      }
  return [...map.values()];
})();

/**
 * The turn ease: a layer picks up speed, coasts, and stops against its detent, going about 2% past it and settling back.
 * It ends at exactly 1 with zero speed and passes 0.5 at the half. The coast matters: a curve that is all acceleration and
 * braking peaks at nearly twice the turn's real speed, and every fast turn looks quicker than the hand that made it.
 */
export const SETTLE = 0.02;
/** The share of the turn spent speeding up, and again slowing down. Its fastest moment is 1 / (1 - RAMP) of the average speed. */
export const RAMP = 0.28;
const COAST = 1 / (1 - RAMP);
/** The distance covered `x` (0..1) of the way through speeding up along a smoothstep, as a share of coasting for that long. */
const ramped = (x: number) => x * x * x - (x * x * x * x) / 2;

export function easeTurn(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const s = c < RAMP ? COAST * RAMP * ramped(c / RAMP) : c > 1 - RAMP ? 1 - COAST * RAMP * ramped((1 - c) / RAMP) : COAST * (c - RAMP / 2);
  const x = Math.max(0, Math.min(1, (c - 0.8) / 0.2));
  const sx = Math.sin(Math.PI * x);
  return s + SETTLE * sx * sx;
}

/** Slope of easeTurn (d eased / d t), used to estimate how fast a turn is moving. */
export function easeTurnSlope(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const e = Math.min(1, Math.min(c, 1 - c) / RAMP);
  const x = (c - 0.8) / 0.2;
  const bump = x > 0 && x < 1 ? (SETTLE * Math.PI * Math.sin(2 * Math.PI * x)) / 0.2 : 0;
  return COAST * e * e * (3 - 2 * e) + bump;
}

/** One turning group of cubies: angle (radians, three.js sense) about three.js axis `axis` (0 x, 1 y, 2 z). */
export interface LayerAngle {
  axis: 0 | 1 | 2;
  angle: number;
  /** angular speed as a fraction of the part's whole turn per unit progress (eased slope), signed like `angle` */
  slope: number;
}

/** Per cubie (same order as CUBIE_LAYOUT): the turn it is in, or null when it stays put. */
export function cubieTurns(turn: MoveSpec | null, progress: number): (LayerAngle | null)[] {
  if (!turn) return CUBIE_LAYOUT.map(() => null);
  const geo = moveGeometry(turn);
  const p = Math.max(0, Math.min(1, progress));
  const flip = geo.axis === 1 ? 1 : -1;
  return CUBIE_LAYOUT.map((c) => {
    const part = geo.parts.find((pt) => (pt.layers as readonly number[]).includes(c.css[geo.axis]));
    if (!part) return null;
    // a part that set off late covers its turn in what is left of the move, so both end together
    const own = part.lag > 0 ? Math.max(0, (p - part.lag) / (1 - part.lag)) : p;
    const k = (flip * part.degrees * Math.PI) / 180;
    const slope = part.lag > 0 ? (p > part.lag ? easeTurnSlope(own) / (1 - part.lag) : 0) : easeTurnSlope(own);
    return { axis: geo.axis, angle: k * easeTurn(own), slope: k * slope };
  });
}

/** Rotate a three.js point about a principal axis by `angle` radians (right-handed). */
export function rotateAbout(axis: 0 | 1 | 2, angle: number, v: Vec3): [number, number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

/**
 * A `stickerFills` entry (the CSS colour TurnCube paints a sticker with: "rgb(r,g,b)" or "#rrggbb") as "#rrggbb", or null when it is
 * not one of those. The 3D cube lights and tone-maps it like any sticker colour, so a dimmed fill keeps its relation to the others.
 */
export function fillToHex(css: string | undefined): string | null {
  if (!css) return null;
  const hex = /^#([0-9a-f]{6})$/i.exec(css.trim());
  if (hex) return `#${hex[1].toLowerCase()}`;
  const m = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/i.exec(css.trim());
  if (!m) return null;
  const ch = (v: string) => Math.max(0, Math.min(255, Number(v))).toString(16).padStart(2, "0");
  return `#${ch(m[1])}${ch(m[2])}${ch(m[3])}`;
}

/** Deterministic hash of a sticker index to -1..1, so each sticker has its own steady tone nudge. */
export function stickerJitter(index: number): number {
  let h = Math.imul(index + 1, 0x9e3779b1) ^ 0x85ebca6b;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return ((h >>> 0) % 2001) / 1000 - 1;
}

/** A "#rrggbb" colour (0..1) with that sticker's tone variation (`strength` is the largest fractional brightness change). */
export function toneColor(hex: string, index: number, strength = 0.035): [number, number, number] {
  const k = 1 + stickerJitter(index) * strength;
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  return [Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)];
}

/** A turn is taken to last this long when nobody says how long it is on screen. */
export const ASSUMED_TURN_MS = 160;
const FRAME_MS = 1000 / 60;
/** How much of each frame the shutter is open: half, as a film camera has it. */
const SHUTTER = 0.5;
/** Two exposures further apart than this at the layer's edge are seen as two edges. */
const WIDEST_STEP_PX = 6;

/**
 * Motion blur the way a camera makes it: the moments of a turn (as progress, newest first) that one frame is exposed over.
 * The frame is the average of the cube drawn at each. Enough moments that the layer's outer edge moves about 3 pixels from
 * one to the next (`pxPerUnit` pixels to one piece), at most `budget`; just the one when the layer is hardly moving. When the
 * budget is too small for the whole streak the shutter closes sooner instead: a short smooth smear, never a row of ghosts.
 */
export function exposures(turn: MoveSpec, progress: number, turnMs: number | undefined, pxPerUnit: number, budget: number): number[] {
  const ms = turnMs !== undefined && Number.isFinite(turnMs) && turnMs > 0 ? Math.max(40, turnMs) : ASSUMED_TURN_MS;
  const span = (SHUTTER * FRAME_MS) / ms;
  const from = Math.max(0, progress - span);
  let slope = 0;
  for (const t of cubieTurns(turn, (progress + from) / 2)) slope = Math.max(slope, Math.abs(t?.slope ?? 0));
  const edgePx = slope * (progress - from) * 1.9 * pxPerUnit;
  const n = Math.max(1, Math.min(Math.floor(budget), Math.ceil(edgePx / 3)));
  const open = (progress - from) * Math.min(1, (n * WIDEST_STEP_PX) / Math.max(edgePx, 1e-6));
  return Array.from({ length: n }, (_, i) => progress - (open * i) / n);
}
