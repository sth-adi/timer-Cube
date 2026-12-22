"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { liveElapsedMs } from "@/components/timer/liveClockMath";

/**
 * The live clock of a smart-cube solve, split out of SmartCubeTimer so a frame re-renders only the
 * handful of readouts that show the time, never the whole 1600-line screen.
 *
 * One requestAnimationFrame loop is shared by everything below and runs only while something is
 * subscribed (i.e. while a solve records). It's a plain external store, so the parent never
 * holds the per-frame time in state.
 */

let frameNow = 0;
let frameRaf: number | null = null;
const frameListeners = new Set<() => void>();

function frame() {
  frameNow = performance.now();
  for (const notify of frameListeners) notify();
  frameRaf = requestAnimationFrame(frame);
}

function subscribeFrame(notify: () => void) {
  frameListeners.add(notify);
  if (frameRaf === null) frameRaf = requestAnimationFrame(frame);
  return () => {
    frameListeners.delete(notify);
    if (frameListeners.size === 0 && frameRaf !== null) {
      cancelAnimationFrame(frameRaf);
      frameRaf = null;
      // Back to "no frame yet", so the next solve doesn't start from a stale reading.
      frameNow = 0;
    }
  };
}

const subscribeNever = () => () => {};
const getFrameNow = () => frameNow;
const getZero = () => 0;

/** A performance.now() reading refreshed every animation frame while `active`, and 0 otherwise (and before the first frame). */
export function useFrameNow(active: boolean): number {
  return useSyncExternalStore(active ? subscribeFrame : subscribeNever, active ? getFrameNow : getZero, getZero);
}

/** Elapsed ms of the running solve, advancing every frame while `active`. See liveElapsedMs for the arithmetic. */
export function useLiveElapsedMs(active: boolean, startedAtMs: number | null, lastMoveMs: number): number {
  return liveElapsedMs(useFrameNow(active), startedAtMs, lastMoveMs);
}

/**
 * Runs `children` with the solve's elapsed ms (and the raw frame time) and re-renders only itself
 * each frame. Wrap exactly the readout that needs the time; everything else stays in the parent.
 */
export function LiveElapsed({
  active,
  startedAtMs,
  lastMoveMs,
  children,
}: {
  active: boolean;
  startedAtMs: number | null;
  lastMoveMs: number;
  children: (elapsedMs: number, nowMs: number) => ReactNode;
}) {
  const nowMs = useFrameNow(active);
  return <>{children(liveElapsedMs(nowMs, startedAtMs, lastMoveMs), nowMs)}</>;
}
