import { barSpread, turnLevels } from "@/lib/turnstrip/turnStrip";
import { reelViewInto } from "./camera";
import { drawCube, drawGroundShadow } from "./cube3d";
import { CUBE_LAYER_PX, drawCubeLayer } from "./cubeLayer";
import type { CubeLook } from "@/lib/cube3d/look";
import {
  PHASE_HUES,
  LAYOUT_DY,
  REEL_H,
  REEL_W,
  SAFE_X,
  clamp01,
  drawBackdrop,
  easeInOut,
  easeOut,
  easeOutBack,
  fmtTime,
  fontsFor,
  roundRectPath,
  setSpacing,
  textWidth,
} from "./draw";
import { layoutPacing, pacingIndexAt, pacingSegments, playheadX, type PacingSegment, type PacingSlot } from "./pacing";
import { frameAt, tickerCountAt, type ReelTimeline } from "./timeline";
import { withAlpha } from "./theme";
import { drawConfetti, drawFlash, drawPhaseGlow, drawRing } from "./fx";
import { inspectionPose, introProgress, pulseSince } from "./juice";
import { cameraMotionAllowed } from "@/lib/analysis/replayCamera";

export { REEL_H, REEL_W };
/** The staged inspection before the clock starts (see inspectionPose), and the solved card held after it stops. */
export const INTRO_MS = 2400;
export const OUTRO_MS = 2800;

export interface ReelStyle {
  accent: string;
  title: string;
  subtitle: string;
  /** Small watermark at the foot of the card (a username, or the app's name). */
  credit?: string;
  /** The app's own font stacks, when known (see readReelTheme). */
  sans?: string;
  mono?: string;
  /** How the 3D cube is dressed (the Settings choice). */
  look?: CubeLook;
  /** Length of the intro this frame belongs to (default INTRO_MS) — the inspection orbit is spread across it. */
  introMs?: number;
  /** Show the staged inspection (orbit, draining bar, hook line) in the intro. Default true; the montage turns it off. */
  hook?: boolean;
  /** A new personal best: the end card says so and fires confetti. */
  pb?: boolean;
}

// ───────────────────────────── layout (canvas px) ─────────────────────────────
const CX = REEL_W / 2;
const HEADER_Y = 204;
const HERO_Y = 420;
const CHIP_Y = 500;
const CUBE_CY = 850;
const CUBE_SIZE = 190;
/** Where the soft ground shadow sits: under the lowest the cube's silhouette normally reaches. */
const SHADOW_Y = CUBE_CY + 300;
const TICKER_Y = 1216;
const SCRAMBLE_Y = 1196;
const BAR_X = SAFE_X;
const BAR_W = REEL_W - SAFE_X * 2;
const BAR_Y = 1270;
const BAR_H = 16;
const SEG_GAP = 8;
/** The pacing strip's rounded bars (the app's turn strip): each one's width, the room it takes, and the tallest one. */
const WAVE_W = 7;
const WAVE_STEP = 12;
const WAVE_H = 44;
const SEG_MIN_W = 118;
const LABEL_Y = 1320;
const SPLIT_Y = 1352;
const CREDIT_Y = 1422;
/** Turn easing is the same gentle in-out the Gyro Twin uses. */
const TICKER_SLOTS = 3;
const TICKER_GAP = 124;

interface Bar {
  segs: PacingSegment[];
  slots: PacingSlot[];
  wave: WaveBar[][];
}
interface WaveBar {
  /** From the strip's left edge. */
  x: number;
  atMs: number;
  h: number;
}
const bars = new WeakMap<ReelTimeline, Bar>();
/** The pacing bar's geometry for a timeline — worked out once, not per frame. */
function barFor(tl: ReelTimeline): Bar {
  let b = bars.get(tl);
  if (!b) {
    const segs = pacingSegments(tl.phases, tl.totalMs);
    const slots = layoutPacing(segs, BAR_W, SEG_GAP, SEG_MIN_W);
    // Every slot is filled edge to edge with its own whole number of bars.
    const placed = segs.map((g, i) => {
      const n = Math.max(1, Math.round(slots[i].w / WAVE_STEP));
      return Array.from({ length: n }, (_, k) => ({ x: slots[i].x + ((k + 0.5) / n) * slots[i].w, atMs: g.startMs + ((k + 0.5) / n) * (g.endMs - g.startMs) }));
    });
    const levels = turnLevels(tl.timesMs, placed.flat().map((p) => p.atMs), barSpread((tl.totalMs * WAVE_STEP) / BAR_W));
    let k = 0;
    b = { segs, slots, wave: placed.map((row) => row.map((p) => ({ ...p, h: Math.max(WAVE_W, levels[k++] * WAVE_H) }))) };
    bars.set(tl, b);
  }
  return b;
}

const scrambles = new WeakMap<ReelTimeline, string[]>();
function scrambleLines(ctx: CanvasRenderingContext2D, tl: ReelTimeline, maxW: number): string[] {
  let lines = scrambles.get(tl);
  if (!lines) {
    lines = [];
    let line = "";
    for (const w of tl.scramble.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${w}` : w;
      if (line && textWidth(ctx, test) > maxW) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    if (lines.length > 2) lines = [lines[0], `${lines[1]} …`];
    scrambles.set(tl, lines);
  }
  return lines;
}

const VIEW = new Float64Array(9);

/**
 * Draws one frame of a Solve Reel at `t` ms relative to the solve's start
 * (negative = the intro, beyond the total = the outro card).
 *
 * Everything that must be read lives inside the 1:1 safe square (see
 * draw.ts); only the watermark sits outside it. The frame is a pure
 * function of `t`: no state is kept between frames, and nothing but
 * strings is built per frame.
 */
export function renderReelFrame(ctx: CanvasRenderingContext2D, tl: ReelTimeline, t: number, style: ReelStyle): void {
  ctx.save();
  ctx.translate(0, LAYOUT_DY);
  renderReelDesign(ctx, tl, t, style);
  ctx.restore();
}

/** The frame in design space (a 1080x1500 layout): renderReelFrame centres it on the taller canvas, and the highlight reel does the same once for a whole card. */
export function renderReelDesign(ctx: CanvasRenderingContext2D, tl: ReelTimeline, t: number, style: ReelStyle): void {
  const F = fontsFor(style.sans, style.mono);
  const { accent } = style;
  const { segs, slots, wave } = barFor(tl);
  const introMs = style.introMs ?? INTRO_MS;
  const staged = style.hook ?? true;
  const ip = introProgress(t, introMs);
  const pose = t < 0 && staged ? inspectionPose(ip) : null;
  const sinceEnd = t - tl.totalMs;
  ctx.save();
  // The finish lands with a kick: a short, decaying shake (not under reduced motion).
  if (sinceEnd >= 0 && sinceEnd < 380 && cameraMotionAllowed()) {
    const d = 1 - sinceEnd / 380;
    ctx.translate(Math.sin(sinceEnd * 0.09) * 11 * d * d, Math.cos(sinceEnd * 0.12) * 8 * d * d);
  }

  const finished = t >= tl.totalMs;
  const clampT = Math.min(Math.max(t, 0), tl.totalMs);
  const atT = t < 0 ? -Infinity : clampT;
  const frame = frameAt(tl, atT);
  // 0 → 1 over the first half second of the intro (a fade up from the dark), and over the first stretch of the end card.
  const introK = easeOut((t + introMs) / (staged ? 350 : 650));
  const outroK = finished ? clamp01((t - tl.totalMs) / 700) : 0;
  const bump = finished ? easeOutBack((t - tl.totalMs) / 520) : 0;
  const phaseIdx = pacingIndexAt(segs, clampT);
  const hue = t < 0 || finished ? accent : PHASE_HUES[segs[phaseIdx].hue];

  ctx.textBaseline = "alphabetic";
  drawBackdrop(ctx, accent, CUBE_CY, finished ? 1 : 0);
  // The background takes on the colour of the phase being solved, washing across at each handover.
  if (t >= 0 && !finished) {
    const seg = segs[phaseIdx];
    const k = phaseIdx > 0 ? easeOut((clampT - seg.startMs) / 450) : 1;
    drawPhaseGlow(ctx, CX, CUBE_CY + LAYOUT_DY, PHASE_HUES[seg.hue], 0.5 * k);
    if (phaseIdx > 0 && k < 1) drawPhaseGlow(ctx, CX, CUBE_CY + LAYOUT_DY, PHASE_HUES[segs[phaseIdx - 1].hue], 0.5 * (1 - k));
  }

  // ── Header: title at the left, date (or position in the montage) at the right.
  ctx.globalAlpha = introK;
  // An empty title (the single-solve reel) leaves the left of the header bare: just the date.
  if (style.title) {
    roundRectPath(ctx, SAFE_X, HEADER_Y - 20, 20, 20, 6);
    ctx.fillStyle = accent;
    ctx.fill();
    setSpacing(ctx, 3);
    ctx.textAlign = "left";
    ctx.font = F.header;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(style.title.toUpperCase(), SAFE_X + 36, HEADER_Y);
    setSpacing(ctx, 0);
  }
  ctx.textAlign = "right";
  ctx.font = F.headerSub;
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText(style.subtitle, REEL_W - SAFE_X, HEADER_Y);

  // ── Hero: the time. White while it runs, accent once it has stopped.
  ctx.textAlign = "center";
  ctx.font = F.hero;
  const text = fmtTime(clampT);
  const goPop = t >= 0 ? 1 - easeOut(t / 320) : 0; // the clock starting: a quick punch
  const scale = 1 + 0.05 * bump + 0.07 * goPop;
  ctx.save();
  ctx.translate(CX, HERO_Y);
  ctx.scale(scale, scale);
  // Before GO the hero slot carries the hook (staged inspection), so the 0.00 only fades up at the very end of it.
  const heroIntroA = staged ? 0.4 * clamp01((ip - 0.86) / 0.14) : 0.4;
  ctx.globalAlpha = introK * (t < 0 ? heroIntroA : 1);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, 0, 0);
  if (outroK > 0) {
    ctx.globalAlpha = outroK;
    ctx.fillStyle = accent;
    ctx.fillText(text, 0, 0);
  }
  ctx.restore();

  // ── The hook, during the inspection: what is about to happen, before it does.
  if (t < 0 && staged) {
    const a = introK * (1 - clamp01((ip - 0.74) / 0.16));
    if (a > 0) {
      const pop = 0.92 + 0.08 * easeOutBack(ip / 0.14);
      const big = `${fmtTime(tl.totalMs)}s solve`;
      ctx.font = F.display;
      const fit = Math.min(1, (REEL_W - SAFE_X * 2) / textWidth(ctx, big));
      ctx.textAlign = "center";
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(CX, HERO_Y - 24);
      ctx.scale(fit * pop, fit * pop);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(big, 0, 0);
      ctx.restore();
      ctx.font = F.chip;
      setSpacing(ctx, 7);
      ctx.fillStyle = withAlpha(accent, 0.95);
      ctx.fillText("WATCH THE CUBE", CX, HERO_Y + 34);
      setSpacing(ctx, 0);
    }
  }

  // ── Chip row: which phase we're in (or Scramble / Solved) and the pace so far.
  ctx.globalAlpha = introK;
  const moves = tl.moves.length;
  const elapsedS = Math.max(0.001, clampT / 1000);
  const label = t < 0 ? (staged ? "Inspection" : "Scramble") : finished ? (style.pb ? "New PB" : "Solved") : (tl.phases[frame.phaseIndex]?.label ?? "Solving");
  const right = t < 0 ? "" : finished ? `${moves} moves · ${(moves / elapsedS).toFixed(2)} TPS` : clampT > 600 ? `${(frame.done / elapsedS).toFixed(1)} TPS` : "";
  ctx.font = F.chip;
  const lw = textWidth(ctx, label);
  ctx.font = F.small;
  const rw = right ? textWidth(ctx, right) : 0;
  const total = 26 + lw + (right ? 34 + rw : 0);
  let x = CX - total / 2;
  ctx.beginPath();
  ctx.arc(x + 7, CHIP_Y - 11, 7, 0, Math.PI * 2);
  ctx.fillStyle = hue;
  ctx.fill();
  x += 26;
  ctx.textAlign = "left";
  ctx.font = F.chip;
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.fillText(label, x, CHIP_Y);
  if (right) {
    ctx.font = F.small;
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText(right, x + lw + 34, CHIP_Y);
  }

  // ── Inspection: a bar draining toward GO, turning red for the last stretch (the real one does the same).
  if (t < 0 && staged) {
    const bw = 360;
    const bx = CX - bw / 2;
    ctx.globalAlpha = introK;
    roundRectPath(ctx, bx, CHIP_Y + 34, bw, 8, 4);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    const left = 1 - ip;
    if (left > 0.01) {
      roundRectPath(ctx, bx, CHIP_Y + 34, Math.max(8, bw * left), 8, 4);
      ctx.fillStyle = ip > 0.7 ? "#ef4444" : accent;
      ctx.fill();
    }
  }

  // ── The cube, on its soft ground shadow. A layer mid-turn eases in and out.
  // Every landed turn gives the cube a small beat; the clock starting, each phase handover and the finish fire shockwaves behind it.
  const beat = t >= 0 && !finished && frame.done > 0 ? pulseSince(tl.timesMs[frame.done - 1], clampT, 140) : 0;
  const lift = (finished ? 1 + 0.03 * bump : 0.94 + 0.06 * introK) * (1 + 0.016 * beat);
  ctx.globalAlpha = 1;
  if (t >= 0 && !finished) {
    drawRing(ctx, CX, CUBE_CY, t / 520, accent);
    for (let i = 0; i < segs.length - 1; i++) drawRing(ctx, CX, CUBE_CY, (clampT - segs[i].endMs) / 520, PHASE_HUES[segs[i + 1].hue]);
  } else if (finished) {
    drawRing(ctx, CX, CUBE_CY, sinceEnd / 760, accent, 640, 20);
    drawRing(ctx, CX, CUBE_CY, (sinceEnd - 120) / 760, "#ffffff", 540, 8);
  }
  ctx.globalAlpha = introK;
  reelViewInto(VIEW, tl, atT, easeInOut(outroK), pose?.yaw ?? 0, pose?.pitch ?? 0);
  const lin = frame.turning && t >= 0 && !finished ? { token: tl.moves[frame.turning.index], progress: Math.min(1, frame.turning.progress) } : null;
  // The photoreal cube (with its own contact shadow) when three.js is up; otherwise the 2D software cube on a drawn shadow.
  if (!drawCubeLayer(ctx, { facelets: tl.facelets[frame.done], turning: lin, view: VIEW, look: style.look }, CX, CUBE_CY + LAYOUT_DY, CUBE_LAYER_PX * lift)) {
    drawGroundShadow(ctx, CX, SHADOW_Y + LAYOUT_DY, 263 * lift, 0.95);
    const turning = lin ? { token: lin.token, progress: easeInOut(lin.progress) } : undefined;
    drawCube(ctx, tl.facelets[frame.done], { cx: CX, cy: CUBE_CY + LAYOUT_DY, size: CUBE_SIZE * lift, view: VIEW, turning });
  }

  // ── Under the cube: the scramble (before and after), or the move ticker while it solves.
  ctx.globalAlpha = introK;
  ctx.textAlign = "center";
  if (t < 0 || finished) {
    ctx.font = F.scramble;
    ctx.fillStyle = finished ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.72)";
    const lines = scrambleLines(ctx, tl, REEL_W - SAFE_X * 2);
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], CX, SCRAMBLE_Y + i * 34);
  } else {
    drawTicker(ctx, tl, clampT, frame.turning !== null, accent, F.tick, F.tickCurrent);
  }

  // ── Pacing bar: phase colours, a playhead, and each split popping in as its phase finishes.
  drawPacing(ctx, wave, segs, slots, clampT, t < 0, finished, F.label, F.split, outroK);

  // ── Watermark, outside the square-crop safe area.
  if (style.credit) {
    ctx.globalAlpha = introK;
    ctx.textAlign = "center";
    ctx.font = F.credit;
    setSpacing(ctx, 1.5);
    ctx.fillStyle = "rgba(255,255,255,0.34)";
    ctx.fillText(style.credit, CX, CREDIT_Y);
    setSpacing(ctx, 0);
  }
  ctx.globalAlpha = 1;
  // The finish: a white flash, and for a new best a burst of confetti over everything.
  if (finished) {
    drawFlash(ctx, sinceEnd / 200, 0.2);
    // Fired from the cube's base so the burst arcs up past the time without covering it on the way out.
    if (style.pb) drawConfetti(ctx, CX, CUBE_CY + 240, sinceEnd);
  }
  ctx.restore();
}

/** Seven fixed slots: what just happened fading off to the left, the current turn lit in the middle, what's coming dim on the right. */
function drawTicker(ctx: CanvasRenderingContext2D, tl: ReelTimeline, t: number, midTurn: boolean, accent: string, font: string, fontCurrent: string): void {
  const count = tickerCountAt(tl, t);
  // A move still turning counts as the current one, same as a move that has just landed.
  const cur = midTurn && tl.ticker[count] && !tl.ticker[count].rotation ? count : count - 1;
  ctx.textAlign = "center";
  for (let j = -TICKER_SLOTS; j <= TICKER_SLOTS; j++) {
    const e = tl.ticker[cur + j];
    if (!e) continue;
    const d = Math.abs(j);
    const x = CX + j * TICKER_GAP;
    if (j === 0) {
      ctx.font = fontCurrent;
      ctx.fillStyle = accent;
    } else {
      ctx.font = font;
      ctx.fillStyle = j < 0 ? `rgba(255,255,255,${(0.82 - d * 0.2).toFixed(2)})` : `rgba(255,255,255,${(0.36 - d * 0.08).toFixed(2)})`;
    }
    ctx.fillText(e.rotation ? `[${e.token}]` : e.token, x, TICKER_Y);
  }
}

function drawPacing(
  ctx: CanvasRenderingContext2D,
  wave: readonly (readonly WaveBar[])[],
  segs: readonly PacingSegment[],
  slots: readonly PacingSlot[],
  t: number,
  intro: boolean,
  finished: boolean,
  labelFont: string,
  splitFont: string,
  outroK: number,
): void {
  const active = intro ? -1 : pacingIndexAt(segs, t);
  ctx.textAlign = "center";
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    const s = slots[i];
    const x = BAR_X + s.x;
    const hue = PHASE_HUES[g.hue];
    const done = finished || (!intro && t >= g.endMs);
    // Tall where the turns came fast, a dot where they stopped: dim until the clock reaches it.
    const dim = withAlpha(hue, 0.28);
    for (const w of wave[i]) {
      ctx.fillStyle = !intro && (finished || w.atMs <= t) ? hue : dim;
      roundRectPath(ctx, BAR_X + w.x - WAVE_W / 2, BAR_Y + (BAR_H - w.h) / 2, WAVE_W, w.h, WAVE_W / 2);
      ctx.fill();
    }
    // Name under the bar: lit for the stretch being solved, soft for the ones behind and ahead.
    ctx.font = labelFont;
    setSpacing(ctx, 1.6);
    const name = g.detail && g.detail !== "skip" ? `${g.label} · ${g.detail}` : g.detail === "skip" ? `${g.label} skip` : g.label;
    const fit = textWidth(ctx, name.toUpperCase()) <= s.w + SEG_GAP - 6 && (done || i === active) ? name : g.label;
    ctx.fillStyle = i === active && !finished ? "rgba(255,255,255,0.96)" : done ? "rgba(255,255,255,0.66)" : "rgba(255,255,255,0.36)";
    ctx.fillText(fit.toUpperCase(), x + s.w / 2, LABEL_Y);
    setSpacing(ctx, 0);
    // The split, popped in once its phase has ended.
    if (done) {
      const p = finished ? 1 : clamp01((t - g.endMs) / 300);
      const pop = easeOutBack(p);
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * clamp01(p * 1.6);
      ctx.font = splitFont;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(fmtTime(g.endMs - g.startMs), x + s.w / 2, SPLIT_Y + (1 - pop) * 14);
      ctx.globalAlpha = prevAlpha;
    }
  }
  // The playhead: a short bright pill, with a soft halo, riding the strip.
  const hx = BAR_X + playheadX(segs, slots, intro ? 0 : t);
  const fade = 1 - outroK;
  if (fade > 0) {
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * fade * 0.22;
    roundRectPath(ctx, hx - 9, BAR_Y - 20, 18, BAR_H + 40, 9);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = prevAlpha * fade;
    roundRectPath(ctx, hx - 3, BAR_Y - 17, 6, BAR_H + 34, 3);
    ctx.fill();
    ctx.globalAlpha = prevAlpha;
  }
}
