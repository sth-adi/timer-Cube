"use client";

import { useEffect, useRef, useState } from "react";
import { applyMove, inferMove, isFaceMove, moveToken, pairOf, parseMove, type MoveSpec } from "@/lib/cube-engine/stickerTurns";
import { SLICE_PAIR_WINDOW_MS } from "@/lib/smartcube/slicePair";
import { subscribeRawMoves } from "@/lib/store/smartCubeBus";
import type { TurnState } from "./TurnCube";
import { REST_JIGGLE, WOBBLE_MS, rattleAt, turnKick, wobbleAt, type CubeJiggle, type JiggleEvent } from "@/lib/cube3d/jiggle";
import { motionIsOff } from "@/components/motion/motionOff";

export interface TurnView {
  /** The cube as it stands before `turning` (or just the cube, when nothing is turning). */
  facelets: string;
  turning: TurnState | null;
  /** Only with `{ jiggle: true }`: the cube's secondary motion right now (see lib/cube3d/jiggle), for Cube3D. */
  jiggle?: CubeJiggle | null;
}

/** The quickest and slowest a turn is drawn when it isn't catching up. */
export const MIN_TURN_MS = 85;
export const MAX_TURN_MS = 200;
/** A turn with no earlier move to measure against (the first of a run). */
export const FIRST_TURN_MS = 150;
/** However far behind the picture is, a turn is never drawn quicker than this: below it a layer jumps instead of swinging. */
export const RUSH_TURN_MS = 45;
/** How far behind (ms of turns still waiting) the picture has to be to run at double speed; in between it speeds up in proportion. */
const CATCH_UP_MS = 900;

/**
 * How long one turn takes to draw: the real time since the previous move (`gapMs`, on the cube's own clock, clamped to
 * MIN..MAX), so a fast alg looks as fast as it was and a deliberate turn as slow. Turns that arrive together wait for one
 * another and play on at their own speeds; only with a good deal waiting (`behindMs`) is each a little shortened, so the
 * picture catches up without a visible rush. `null` for no earlier move.
 */
export function turnDurationMs(gapMs: number | null, behindMs: number): number {
  const base = gapMs === null || !Number.isFinite(gapMs) ? FIRST_TURN_MS : Math.min(MAX_TURN_MS, Math.max(MIN_TURN_MS, gapMs));
  return Math.max(RUSH_TURN_MS, Math.round(base * (1 - Math.min(0.5, Math.max(0, behindMs) / CATCH_UP_MS))));
}

/** How much drawing is waiting in a queue, at its natural speed. */
export function backlogMs(queue: readonly QueuedTurn[]): number {
  return queue.reduce((sum, t) => sum + turnDurationMs(t.gapMs, 0), 0);
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * How long a face turn that arrives with nothing else going on waits for its other half before it starts. A
 * real M/E/S reaches the app as two opposite-face turns a moment apart; seeing the second before the first
 * has begun lets the pair play as one slice turn from the very start. Only the lone first turn of a run
 * waits; anything behind a turn in flight or in the queue never does.
 */
export const SLICE_HOLD_MS = 45;

/** How early in a turn its other half can still join it (the second layer then sets off late and they end together). */
const JOIN_UNTIL = 0.75;
/** A joined turn keeps at least this much of its duration still to run, so the late layer still visibly swings. */
const JOIN_MIN_REMAINING = 0.6;

export interface QueuedTurn {
  turn: MoveSpec;
  /** Time since the previous change to the target arrived, null for the first. */
  gapMs: number | null;
  /** On the animation-frame clock: do not start before this unless something has joined it (see SLICE_HOLD_MS). */
  holdUntil?: number;
}

export interface ActiveTurn {
  turn: MoveSpec;
  start: number;
  dur: number;
}

export interface TurnClock {
  /** The cube as drawn behind the turn in flight (all finished turns applied). */
  shown: string;
  active: ActiveTurn | null;
  queue: QueuedTurn[];
}

/**
 * Moves the turn clock to `now` (ms on the animation-frame clock): finishes every turn whose time is up (a stalled
 * frame can span several), starting each next one where the last ended rather than a frame later, so a fast
 * stream never drifts behind, then leaves the turn in flight (or none). Turns are applied strictly in queue order.
 */
export function stepTurns(clock: TurnClock, now: number): TurnClock & { finished: { turn: MoveSpec; endAt: number; dur: number }[] } {
  let { shown, active } = clock;
  const finished: { turn: MoveSpec; endAt: number; dur: number }[] = [];
  const queue = [...clock.queue];
  let startAt = now;
  for (;;) {
    if (!active) {
      const head = queue[0];
      if (!head) break;
      // A lone face turn that has only just arrived waits a moment for a possible other half of a slice turn.
      if (head.holdUntil !== undefined && now < head.holdUntil && queue.length === 1 && isFaceMove(head.turn)) break;
      queue.shift();
      active = { turn: head.turn, start: startAt, dur: turnDurationMs(head.gapMs, backlogMs(queue)) };
    }
    if (now - active.start < active.dur) break;
    shown = applyMove(shown, moveToken(active.turn));
    startAt = active.start + active.dur;
    finished.push({ turn: active.turn, endAt: startAt, dur: active.dur });
    active = null;
  }
  return { shown, active, queue, finished };
}

/**
 * Adds a move that has just arrived (`now`, same clock as the turns) to the clock. A face turn that is the
 * other half of a slice turn with the one before it (opposite faces turning the same way, within the
 * slice-pair window of it) is not a second turn: it joins the one before, which becomes a single pair turn,
 * whether that one is still waiting its turn or already under way (then the new layer sets off late and both
 * end together). Everything else is queued in order, held briefly if nothing else is going on (SLICE_HOLD_MS).
 * Pure: returns a new clock and leaves the one it was given alone.
 */
export function enqueueTurn(clock: TurnClock, incoming: QueuedTurn, now: number): TurnClock {
  const queue = [...clock.queue];
  const { active } = clock;
  const near = incoming.gapMs !== null && incoming.gapMs <= SLICE_PAIR_WINDOW_MS;
  if (near && isFaceMove(incoming.turn)) {
    const last = queue[queue.length - 1];
    if (last && isFaceMove(last.turn)) {
      const pair = pairOf(last.turn, incoming.turn);
      if (pair) {
        queue[queue.length - 1] = { turn: pair, gapMs: last.gapMs };
        return { shown: clock.shown, active, queue };
      }
    } else if (!last && active && isFaceMove(active.turn)) {
      const pair = pairOf(active.turn, incoming.turn);
      const p = Math.max(0, (now - active.start) / active.dur);
      if (pair && p < JOIN_UNTIL) {
        // Same progress now, but stretched so that enough is left to run for the late layer to be seen.
        const remaining = Math.max(active.dur * (1 - p), active.dur * JOIN_MIN_REMAINING);
        const dur = remaining / (1 - p);
        return { shown: clock.shown, active: { turn: { pair: pair.pair, lag: p }, start: now - p * dur, dur }, queue };
      }
    }
  }
  const idle = !active && queue.length === 0;
  queue.push(idle && isFaceMove(incoming.turn) ? { ...incoming, holdUntil: now + SLICE_HOLD_MS } : incoming);
  return { shown: clock.shown, active, queue };
}

/**
 * Turns a facelet string that keeps changing (a live cube) into what to draw: each single move
 * between one value and the next plays as layers turning (a face turn, a middle slice or whole-cube rotation, or
 * the two opposite-face turns a real M/E/S arrives as, which play as one slice turn; see enqueueTurn), queued
 * in order and timed by the real gap since the move before it (see turnDurationMs). With `live`, the turns are taken straight
 * from the connected cube instead, so two that arrive in one Bluetooth message, which React would show as a single change, still
 * play one after the other at the pace they were made; `target` then only confirms (or corrects) where they lead. Any other change (a re-sync, a whole new
 * scramble) just snaps, and so does everything under reduced motion. However the turns were timed, the cube
 * ends on exactly the target. All state moves happen in animation frames, never during render or in the effect itself.
 */
export function useTurnAnimation(target: string, opts?: { jiggle?: boolean; live?: boolean }): TurnView {
  const [view, setView] = useState<TurnView>({ facelets: target, turning: null });
  const lastTargetRef = useRef(target);
  const lastArrivalRef = useRef<number | null>(null);
  const shownRef = useRef(target);
  const queueRef = useRef<QueuedTurn[]>([]);
  const activeRef = useRef<ActiveTurn | null>(null);
  const snapRef = useRef(false);
  const rafRef = useRef(0);
  const frameRef = useRef<(now: number) => void>(() => {});
  const jiggleOn = !!opts?.jiggle;
  const jiggleOnRef = useRef(jiggleOn);
  const live = !!opts?.live;
  // The cube after each live turn `target` has not caught up with yet, and when the last one was made.
  const aheadRef = useRef<string[]>([]);
  const lastStampRef = useRef<number | null>(null);
  // Recent finished turns, for the wobble that follows each (a pure function of the time since it ended).
  const eventsRef = useRef<JiggleEvent[]>([]);

  useEffect(() => {
    jiggleOnRef.current = jiggleOn;
  }, [jiggleOn]);

  useEffect(() => {
    // The cube's secondary motion at `now`, or undefined when this caller does not use it.
    const jiggleAt = (now: number): CubeJiggle | null | undefined => {
      if (!jiggleOnRef.current) return undefined;
      if (motionIsOff()) {
        eventsRef.current = [];
        return null;
      }
      eventsRef.current = eventsRef.current.filter((e) => now - e.endMs < WOBBLE_MS);
      return eventsRef.current.length ? { wobble: wobbleAt(eventsRef.current, now), rattle: rattleAt(eventsRef.current, now) } : REST_JIGGLE;
    };
    const frame = (now: number) => {
      rafRef.current = 0;
      if (snapRef.current) {
        eventsRef.current = [];
        // To the latest target, not the one that asked for the snap: turns that came after it were dropped with the queue.
        const to = lastTargetRef.current;
        snapRef.current = false;
        queueRef.current = [];
        activeRef.current = null;
        shownRef.current = to;
        setView({ facelets: to, turning: null });
        return;
      }
      const stepped = stepTurns({ shown: shownRef.current, active: activeRef.current, queue: queueRef.current }, now);
      if (jiggleOnRef.current) {
        for (const f of stepped.finished) {
          const kick = turnKick(f.turn, f.dur);
          if (kick) eventsRef.current.push({ endMs: f.endAt, kick, turn: f.turn });
        }
      }
      shownRef.current = stepped.shown;
      activeRef.current = stepped.active;
      queueRef.current = stepped.queue;
      const active = stepped.active;
      if (!active && queueRef.current.length > 0) {
        // Only a held first turn is left (waiting a moment for its other half): look again next frame.
        rafRef.current = requestAnimationFrame(frameRef.current);
        return;
      }
      if (!active) {
        // Settled: whatever the turns added up to, show the cube as it really is.
        shownRef.current = lastTargetRef.current;
        const jiggle = jiggleAt(now);
        setView(jiggle === undefined ? { facelets: shownRef.current, turning: null } : { facelets: shownRef.current, turning: null, jiggle });
        // Keep drawing while the last turn's wobble dies away; one more frame then puts the cube exactly at rest.
        if (jiggle && eventsRef.current.length > 0) rafRef.current = requestAnimationFrame(frameRef.current);
        return;
      }
      const jiggle = jiggleAt(now);
      setView({ facelets: shownRef.current, turning: { turn: active.turn, progress: (now - active.start) / active.dur, turnMs: active.dur }, ...(jiggle === undefined ? {} : { jiggle }) });
      rafRef.current = requestAnimationFrame(frameRef.current);
    };
    frameRef.current = frame;
  }, []);

  useEffect(() => {
    if (!live) return undefined;
    return subscribeRawMoves(({ token, timeStampMs }) => {
      const turn = parseMove(token);
      if (!turn || prefersReducedMotion()) return;
      const next = applyMove(lastTargetRef.current, token);
      if (next === lastTargetRef.current) return;
      const arrival = performance.now();
      const gapMs = lastStampRef.current === null ? null : Math.max(0, timeStampMs - lastStampRef.current);
      lastStampRef.current = timeStampMs;
      lastArrivalRef.current = arrival;
      lastTargetRef.current = next;
      aheadRef.current.push(next);
      const clock = enqueueTurn({ shown: shownRef.current, active: activeRef.current, queue: queueRef.current }, { turn, gapMs }, arrival);
      activeRef.current = clock.active;
      queueRef.current = clock.queue;
      if (!rafRef.current) rafRef.current = requestAnimationFrame(frameRef.current);
    });
  }, [live]);

  useEffect(() => {
    const previous = lastTargetRef.current;
    const known = aheadRef.current.lastIndexOf(target);
    if (known >= 0) {
      // a live turn already being drawn
      aheadRef.current.splice(0, known + 1);
      return;
    }
    aheadRef.current = [];
    if (previous === target) return;
    lastTargetRef.current = target;
    const arrival = performance.now();
    const gapMs = lastArrivalRef.current === null ? null : arrival - lastArrivalRef.current;
    lastArrivalRef.current = arrival;
    const turn = prefersReducedMotion() ? null : inferMove(previous, target);
    if (turn) {
      const next = enqueueTurn({ shown: shownRef.current, active: activeRef.current, queue: queueRef.current }, { turn, gapMs }, arrival);
      activeRef.current = next.active;
      queueRef.current = next.queue;
    } else {
      snapRef.current = true;
      lastArrivalRef.current = null;
    }
    if (!rafRef.current) rafRef.current = requestAnimationFrame(frameRef.current);
  }, [target]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    },
    [],
  );

  return view;
}
