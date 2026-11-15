"use client";

import { useEffect, useRef, useState } from "react";
import { Bluetooth, Eye, Hourglass } from "lucide-react";
import { getGyroLog, useSmartCubeStore } from "@/lib/store/smartCubeStore";
import { calibrationFor, useGyroStore } from "@/lib/store/gyroStore";
import { useRaceStore } from "@/lib/store/raceStore";
import { useSettingsStore } from "@/lib/store/settingsStore";
import { useSmartCubeFlow } from "@/hooks/useSmartCubeFlow";
import { useScrambleGuide } from "@/hooks/useScrambleGuide";
import { firstChangedIndex } from "@/lib/race/moveRelay";
import { summarizeSolveGyro } from "@/lib/gyro/solveGyro";
import { inspectionPenaltyFor } from "@/components/timer/smartCubeSave";
import { inspectionPenalty, INSPECTION_MS } from "@/lib/timer/timerMachine";
import { ScrambleGuidePanel } from "@/components/smartcube/ScrambleGuidePanel";
import { LiveInspectionDigits, LiveInspectionRing, LiveInspectionTicks } from "@/components/timer/LiveInspection";
import { LiveElapsed, useFrameNow } from "@/components/timer/liveClock";
import { LiveDigits } from "@/components/timer/LiveDigits";
import { LiveCubeMimic } from "@/components/timer/LiveCubeMimic";
import { ScrambleNet } from "@/components/scramble/ScrambleNet";
import { raceTimeLabel, type RacePhase } from "@/lib/race/racePenalty";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";

const PHASE_COPY: Record<RacePhase, string> = {
  waiting: "Getting ready",
  scrambling: "Scrambling their cube",
  inspecting: "Inspecting",
  solving: "Solving",
  done: "Finished",
};

/** The racer's own time, big, with its penalty: "12.34", "12.34+" (a +2) or "DNF". */
function FinalTime({ rawMs, timeMs, penalty }: { rawMs: number; timeMs: number; penalty: "none" | "plus2" | "dnf" }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="timer-digits live-digits text-center text-5xl font-bold">{raceTimeLabel(timeMs, penalty, formatTime)}</p>
      {penalty === "plus2" && <p className="text-[11px] text-warning">{formatTime(rawMs)} + 2s for starting after 15s of inspection</p>}
      {penalty === "dnf" && <p className="text-[11px] text-danger">Inspection ran past 17s, counted as a DNF</p>}
    </div>
  );
}

/** Ends your attempt as a DNF, so a race one racer can't finish still ends and a rematch can start. Asks twice. */
function GiveUpButton({ onGiveUp }: { onGiveUp: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="flex items-center gap-2 text-[11px]">
      <button type="button" onClick={onGiveUp} className="rounded-md bg-danger/15 px-2.5 py-1 font-semibold text-danger">
        Yes, take a DNF
      </button>
      <button type="button" onClick={() => setSure(false)} className="text-muted-2 hover:text-foreground">
        Keep going
      </button>
    </span>
  ) : (
    <button type="button" onClick={() => setSure(true)} className="text-[11px] text-muted-2 underline hover:text-danger">
      Give up (DNF)
    </button>
  );
}

/**
 * Your side of the race on a smart cube, on your own schedule: the scramble is walked through turn by
 * turn (with the fix when you slip), inspection starts the moment the cube matches it and runs on its
 * own clock, and your first turn starts the solve, so you can cut inspection short. Nothing here waits for the
 * other racer; only the result does.
 */
export function SmartRaceSide({ scramble }: { scramble: string }) {
  const connected = useSmartCubeStore((s) => s.connected);
  const armed = useSmartCubeStore((s) => s.armed);
  const recording = useSmartCubeStore((s) => s.recording);
  const moves = useSmartCubeStore((s) => s.moves);
  const startedAtMs = useSmartCubeStore((s) => s.startedAtMs);
  const solvedAtMs = useSmartCubeStore((s) => s.solvedAtMs);
  const protocolName = useSmartCubeStore((s) => s.protocolName);
  const inspectionEnabled = useSettingsStore((s) => s.inspectionEnabled);
  const myTimeMs = useRaceStore((s) => s.myTimeMs);
  const myRawMs = useRaceStore((s) => s.myRawMs);
  const myPenalty = useRaceStore((s) => s.myPenalty);
  const finish = useRaceStore((s) => s.finish);
  const reportMove = useRaceStore((s) => s.reportMove);
  const setMyPhase = useRaceStore((s) => s.setMyPhase);

  const flow = useSmartCubeFlow(scramble);
  const done = myTimeMs !== null;
  useScrambleGuide(scramble, connected && !armed && !recording && flow.phase === "scrambling" && !done);

  const phase: RacePhase = done ? "done" : recording ? "solving" : armed ? "inspecting" : "scrambling";
  useEffect(() => {
    setMyPhase(phase);
  }, [phase, setMyPhase]);

  // Every new turn goes to the opponent the instant it happens, so they can watch the solve live.
  // The list is not append-only (two quarter turns become one double turn by replacing the last entry), so
  // turns go by position: from the first one that differs from what the opponent already has.
  const sentRef = useRef<{ token: string; timeStampMs: number }[]>([]);
  useEffect(() => {
    const from = firstChangedIndex(sentRef.current, moves);
    for (let i = from; i < moves.length; i++) reportMove(moves[i].token, moves[i].timeStampMs, i);
    sentRef.current = moves.map((m) => ({ token: m.token, timeStampMs: m.timeStampMs }));
  }, [moves, reportMove]);

  // Finished the moment the cube reads solved, timed by the cube's own clock from your first turn.
  const finishedForRef = useRef<number | null>(null);
  useEffect(() => {
    if (done || solvedAtMs === null || startedAtMs === null) return;
    if (finishedForRef.current === solvedAtMs) return;
    finishedForRef.current = solvedAtMs;
    const turns = moves.map((m) => ({ token: m.token, tMs: Math.max(0, m.timeStampMs - startedAtMs) }));
    let gyroStream = null;
    try {
      gyroStream = summarizeSolveGyro(getGyroLog(), useGyroStore.getState().ref, calibrationFor(protocolName).calibration, moves, startedAtMs)?.stream ?? null;
    } catch {
      // No gyro read: the recap just has no Gyro Twin.
    }
    finish(solvedAtMs - startedAtMs, { penalty: inspectionPenaltyFor(startedAtMs, flow.inspectionStartedAtMs) ?? "none", moves: turns, gyroStream });
  }, [done, solvedAtMs, startedAtMs, moves, protocolName, flow.inspectionStartedAtMs, finish]);

  const lastMoveMs = moves[moves.length - 1]?.timeStampMs ?? startedAtMs ?? 0;
  const giveUp = () => {
    if (done) return;
    useSmartCubeStore.getState().cancel();
    finish(0, { penalty: "dnf" });
  };

  return (
    <div className="flex min-h-[19rem] flex-col items-center justify-center gap-3 py-2">
      {done && myRawMs !== null ? (
        <FinalTime rawMs={myRawMs} timeMs={myTimeMs} penalty={myPenalty} />
      ) : recording ? (
        <>
          <LiveElapsed active startedAtMs={startedAtMs} lastMoveMs={lastMoveMs}>
            {(liveMs) => <LiveDigits text={formatTime(liveMs)} />}
          </LiveElapsed>
          <p className="text-xs text-muted-2">Solving, finishes the moment your cube is solved</p>
        </>
      ) : armed ? (
        <>
          <LiveInspectionRing active startedAtMs={flow.inspectionStartedAtMs} fallbackMs={flow.inspectionRemainingMs} />
          {inspectionEnabled && flow.inspectionStartedAtMs !== null ? (
            <>
              <LiveInspectionDigits startedAtMs={flow.inspectionStartedAtMs} fallbackMs={flow.inspectionRemainingMs} penalty={flow.pendingPenalty} />
              <LiveInspectionTicks startedAtMs={flow.inspectionStartedAtMs} fallbackMs={flow.inspectionRemainingMs} penalty={flow.pendingPenalty} />
            </>
          ) : (
            <p className="text-2xl font-bold">Ready</p>
          )}
          <p className="max-w-xs text-center text-xs text-muted">
            {flow.pendingPenalty === "dnf"
              ? "Inspection ran past 17s, this attempt will be a DNF"
              : flow.pendingPenalty === "plus2"
                ? "Past 15s: starting now is a +2"
                : "Make your first turn whenever you like to start the solve. Your opponent doesn't have to be in step with you."}
          </p>
        </>
      ) : (
        <>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <Bluetooth size={12} className="text-accent" /> Scramble your cube
          </p>
          <ScrambleGuidePanel />
          <p className="text-[11px] text-muted-2">Inspection (15s) starts the moment your cube matches the scramble.</p>
        </>
      )}
      {!done && <GiveUpButton onGiveUp={giveUp} />}
    </div>
  );
}

/**
 * Your side with no smart cube: scramble by hand, then Space (or a tap) starts inspection, starts the
 * solve (any time within it, or straight away), and stops the clock. Penalties work as on a smart cube.
 */
export function ManualRaceSide({ scramble }: { scramble: string }) {
  const [stage, setStage] = useState<"idle" | "inspecting" | "solving">("idle");
  const inspectionEnabled = useSettingsStore((s) => s.inspectionEnabled);
  const myTimeMs = useRaceStore((s) => s.myTimeMs);
  const myRawMs = useRaceStore((s) => s.myRawMs);
  const myPenalty = useRaceStore((s) => s.myPenalty);
  const finish = useRaceStore((s) => s.finish);
  const setMyPhase = useRaceStore((s) => s.setMyPhase);
  const [marks, setMarks] = useState({ inspectAt: 0, solveAt: 0 });
  const marksRef = useRef(marks);
  const penaltyRef = useRef<"none" | "plus2" | "dnf">("none");
  const stageRef = useRef(stage);
  const done = myTimeMs !== null;
  const now = useFrameNow(stage !== "idle" && !done);

  const phase: RacePhase = done ? "done" : stage === "solving" ? "solving" : stage === "inspecting" ? "inspecting" : "scrambling";
  useEffect(() => {
    setMyPhase(phase);
  }, [phase, setMyPhase]);

  const advance = () => {
    if (done) return;
    const t = performance.now();
    const cur = stageRef.current;
    if (cur === "idle") {
      if (inspectionEnabled) {
        marksRef.current = { inspectAt: t, solveAt: 0 };
        setMarks(marksRef.current);
        stageRef.current = "inspecting";
        setStage("inspecting");
      } else {
        marksRef.current = { inspectAt: 0, solveAt: t };
        setMarks(marksRef.current);
        penaltyRef.current = "none";
        stageRef.current = "solving";
        setStage("solving");
      }
    } else if (cur === "inspecting") {
      penaltyRef.current = inspectionPenalty(t - marksRef.current.inspectAt);
      marksRef.current = { ...marksRef.current, solveAt: t };
      setMarks(marksRef.current);
      stageRef.current = "solving";
      setStage("solving");
    } else {
      finish(t - marksRef.current.solveAt, { penalty: penaltyRef.current });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || done) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      e.preventDefault();
      advance();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspectionEnabled, done]);

  const inspectElapsed = Math.max(0, now - marks.inspectAt);
  const inspectLeft = Math.max(0, Math.ceil((INSPECTION_MS - inspectElapsed) / 1000));
  const pending = inspectionPenalty(inspectElapsed);

  return (
    <div className="flex min-h-[19rem] flex-col items-center justify-center gap-3 py-2">
      {done && myRawMs !== null ? (
        <FinalTime rawMs={myRawMs} timeMs={myTimeMs} penalty={myPenalty} />
      ) : (
        <>
          {stage === "idle" && (
            <>
              <div className="mx-auto w-full max-w-[11rem]">
                <ScrambleNet scramble={scramble} className="w-full" />
              </div>
              <p className="tabular-timer max-w-sm break-words text-center text-sm font-medium leading-relaxed">{scramble}</p>
            </>
          )}
          {stage === "inspecting" && (
            <>
              <p className={cn("timer-digits text-center text-7xl font-bold", pending === "dnf" ? "text-danger" : pending === "plus2" ? "text-warning" : "")}>
                {pending === "none" ? inspectLeft : pending === "plus2" ? "+2" : "DNF"}
              </p>
              <p className="text-xs text-muted">Press Space (or tap) to start your solve</p>
            </>
          )}
          {stage === "solving" && <LiveDigits text={formatTime(Math.max(0, now - marks.solveAt))} />}
          <button
            type="button"
            onClick={advance}
            className="w-full max-w-xs rounded-xl bg-accent py-3 text-sm font-semibold text-accent-fg active:opacity-80"
          >
            {stage === "idle" ? (inspectionEnabled ? "Scrambled, start inspection" : "Start solve") : stage === "inspecting" ? "Start solve" : "Stop"}
          </button>
          <p className="text-[11px] text-muted-2">or press Space</p>
          <GiveUpButton onGiveUp={() => finish(0, { penalty: "dnf" })} />
        </>
      )}
    </div>
  );
}

/**
 * The other racer, full size: their cube turning live on a big 3D view as their turns arrive, what
 * they're doing (scrambling, inspecting, solving) and their clock, then their result. Their phase and
 * turns are relayed as they happen, so you can watch the whole solve even while you're still scrambling.
 */
export function OpponentStage({ scramble, large = false }: { scramble: string; large?: boolean }) {
  const opponentPhase = useRaceStore((s) => s.opponentPhase);
  const opponentPhaseAtMs = useRaceStore((s) => s.opponentPhaseAtMs);
  const opponentMoves = useRaceStore((s) => s.opponentMoves);
  const opponentTimeMs = useRaceStore((s) => s.opponentTimeMs);
  const opponentRawMs = useRaceStore((s) => s.opponentRawMs);
  const opponentPenalty = useRaceStore((s) => s.opponentPenalty);
  const opponentHasSmartCube = useRaceStore((s) => s.opponentHasSmartCube);
  const [nowMs, setNowMs] = useState(0);

  // Their clock is read off when we heard they started: about right, never to the millisecond.
  useEffect(() => {
    if (opponentPhase !== "solving" && opponentPhase !== "inspecting") return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [opponentPhase]);

  const sincePhase = opponentPhaseAtMs !== null && nowMs > 0 ? Math.max(0, nowMs - opponentPhaseAtMs) : 0;
  const done = opponentTimeMs !== null && opponentRawMs !== null;
  const solving = opponentPhase === "solving" && !done;

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
        <Eye size={12} /> Opponent {opponentHasSmartCube && <Bluetooth size={11} className="text-accent" />}
        <span className={cn("rounded-md px-1.5 py-0.5 text-[10px]", done ? "bg-success/15 text-success" : solving ? "bg-accent-soft text-accent" : "bg-bg-panel-2 text-muted-2")}>
          {done ? "Finished" : PHASE_COPY[opponentPhase]}
        </span>
      </p>

      {opponentHasSmartCube ? (
        <div className={cn("w-full overflow-hidden rounded-xl bg-bg-panel-2", large ? "aspect-square max-h-[70vh]" : "aspect-square max-h-[22rem]")}>
          <LiveCubeMimic remote scramble={scramble} moves={opponentMoves} idle={opponentPhase !== "solving" && !done} className="h-full w-full" />
        </div>
      ) : (
        <div className="flex h-40 w-full items-center justify-center rounded-xl bg-bg-panel-2">
          <Hourglass size={20} className="text-muted-2" />
        </div>
      )}

      {done ? (
        <FinalTime rawMs={opponentRawMs} timeMs={opponentTimeMs} penalty={opponentPenalty} />
      ) : solving ? (
        <p className="tabular-timer text-3xl font-bold text-muted">
          ~{formatTime(sincePhase)} <span className="text-xs font-normal">· {opponentMoves.length} turns</span>
        </p>
      ) : opponentPhase === "inspecting" ? (
        <p className="tabular-timer text-2xl font-bold text-muted">{Math.max(0, Math.ceil((INSPECTION_MS - sincePhase) / 1000))}s</p>
      ) : null}
    </div>
  );
}
