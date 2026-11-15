"use client";

import { useMemo, useState } from "react";
import { Bluetooth, Flag } from "lucide-react";
import { RaceCaseTable } from "./RaceCaseTable";
import { SolveAnalysisPanels } from "@/components/analysis/SolveAnalysisPanels";
import { compareSplits, leadPoints, racerBreakdown, raceStory, type RecapMove, type SplitComparison } from "@/lib/race/raceRecap";
import type { GyroStreamData } from "@/lib/gyro/solveGyro";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";

type View = "splits" | "me" | "them";

const t = (ms: number | null) => (ms === null ? "—" : formatTime(ms));
const signed = (ms: number) => `${ms < 0 ? "−" : "+"}${(Math.abs(ms) / 1000).toFixed(2)}`;

/** The lead over the race: above the line you were ahead, below it your opponent was — one point per phase boundary. */
function LeadGraph({ rows }: { rows: SplitComparison[] }) {
  const pts = useMemo(() => leadPoints(rows), [rows]);
  if (pts.length < 3) return null;
  const maxT = Math.max(...pts.map((p) => p.endMs), 1);
  const maxGap = Math.max(...pts.map((p) => Math.abs(p.gapMs)), 500);
  const W = 300;
  const H = 80;
  const x = (ms: number) => (ms / maxT) * W;
  const y = (gap: number) => H / 2 + (gap / maxGap) * (H / 2 - 6); // negative gap (me ahead) is up
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.endMs).toFixed(1)} ${y(p.gapMs).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <div className="card rounded-xl p-3">
      <p className="text-[11px] font-medium text-muted-2">Lead through the race</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-24 w-full" preserveAspectRatio="none" role="img" aria-label={`You finished ${last.gapMs <= 0 ? "ahead" : "behind"} by ${(Math.abs(last.gapMs) / 1000).toFixed(2)} seconds`}>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="currentColor" strokeOpacity="0.25" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" className="text-accent" />
        {pts.slice(1).map((p) => (
          <circle key={p.endMs} cx={x(p.endMs)} cy={y(p.gapMs)} r="2.5" className="fill-accent" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-muted-2">
        <span>↑ you ahead</span>
        <span>↓ opponent ahead</span>
      </div>
    </div>
  );
}

function SplitsTable({ rows, opponentName }: { rows: SplitComparison[]; opponentName: string }) {
  return (
    <div className="card rounded-xl p-3">
      <div className="grid grid-cols-[3.5rem_1fr_1fr_3.5rem] items-end gap-x-2 pb-1 text-[11px] font-medium text-muted-2">
        <span>Phase</span>
        <span className="text-right">You</span>
        <span className="truncate text-right">{opponentName}</span>
        <span className="text-right">Δ</span>
      </div>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[3.5rem_1fr_1fr_3.5rem] items-start gap-x-2 border-t border-border py-1.5 text-xs">
          <span className="font-medium text-muted">{r.label}</span>
          {(["me", "them"] as const).map((who) => {
            const s = r[who];
            const won = r.winner === who;
            return (
              <span key={who} className="text-right">
                <span className={cn("tabular-timer", won ? "font-semibold text-success" : "text-foreground")}>{t(s.durationMs)}</span>
                {s.caseName && <span className="block truncate text-[10px] text-muted-2">{s.caseName}</span>}
                {s.recognitionMs !== null && s.durationMs !== null && s.recognitionMs > 0 && (
                  <span className="tabular-timer block text-[10px] text-muted-2">look {t(s.recognitionMs)}</span>
                )}
              </span>
            );
          })}
          <span className={cn("tabular-timer text-right", r.deltaMs === null ? "text-muted-2" : r.deltaMs < 0 ? "text-success" : r.deltaMs > 0 ? "text-danger" : "text-muted")}>
            {r.deltaMs === null ? "—" : r.deltaMs === 0 ? "=" : signed(r.deltaMs)}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * The race, read back: both racers' solves rebuilt phase by phase (Cross, F2L pairs, OLL, PLL — the
 * same breakdown a normal smart-cube solve gets), set side by side with a lead graph, and each
 * racer's full recap — 3D replay, findings, phase breakdown — a tap away. Racers without a smart
 * cube have a time but no turns, so they have no splits to compare.
 */
export function RaceRecap({
  scramble,
  myTimeMs,
  opponentTimeMs,
  myMoves,
  opponentMoves,
  myGyroStream,
  opponentGyroStream,
  opponentName = "Opponent",
}: {
  scramble: string;
  myTimeMs: number;
  opponentTimeMs: number;
  myMoves: RecapMove[] | null;
  opponentMoves: RecapMove[] | null;
  /** Each racer's cube orientation through the solve, when their cube has a gyro. */
  myGyroStream?: GyroStreamData | null;
  opponentGyroStream?: GyroStreamData | null;
  opponentName?: string;
}) {
  const [view, setView] = useState<View>("splits");
  const mine = useMemo(() => racerBreakdown(scramble, myMoves, myTimeMs, 0), [scramble, myMoves, myTimeMs]);
  const theirs = useMemo(() => racerBreakdown(scramble, opponentMoves, opponentTimeMs, 0), [scramble, opponentMoves, opponentTimeMs]);
  const rows = useMemo(() => (mine && theirs ? compareSplits(mine.rows, theirs.rows) : null), [mine, theirs]);
  const story = useMemo(() => (rows ? raceStory(rows) : null), [rows]);

  const tabs: { id: View; label: string; enabled: boolean }[] = [
    { id: "splits", label: "Splits", enabled: true },
    { id: "me", label: "Your solve", enabled: mine !== null },
    { id: "them", label: `${opponentName}'s solve`, enabled: theirs !== null },
  ];

  const missing = [!mine && "you", !theirs && opponentName.toLowerCase() === "opponent" ? "your opponent" : !theirs && opponentName].filter(Boolean);

  return (
    <div className="flex w-full flex-col gap-3 border-t border-border pt-4">
      <div role="tablist" aria-label="Race recap" className="flex flex-wrap justify-center gap-1.5">
        {tabs
          .filter((x) => x.enabled)
          .map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={view === x.id}
              onClick={() => setView(x.id)}
              className={cn("hit-y rounded-md px-3 py-1.5 text-xs font-medium transition-colors", view === x.id ? "bg-accent-soft text-accent" : "bg-bg-panel-2 text-muted hover:text-foreground")}
            >
              {x.label}
            </button>
          ))}
      </div>

      {view === "splits" && (
        <>
          {rows && story ? (
            <>
              <p className="flex items-start gap-1.5 px-1 text-xs text-muted">
                <Flag size={13} className="mt-0.5 shrink-0 text-accent" />
                <span>
                  {story.decisive ? (
                    <>
                      {story.decisive.by === "me" ? "You" : opponentName} won the race in{" "}
                      <span className="font-semibold text-foreground">{story.decisive.label}</span> by {(story.decisive.ms / 1000).toFixed(2)}s
                    </>
                  ) : (
                    "Level phase for phase"
                  )}
                  {story.leadChanges > 0 ? `; the lead changed hands ${story.leadChanges} ${story.leadChanges === 1 ? "time" : "times"}.` : "."}
                </span>
              </p>
              <SplitsTable rows={rows} opponentName={opponentName} />
              <LeadGraph rows={rows} />
              {mine && theirs && <RaceCaseTable mine={mine} theirs={theirs} comparisons={rows} opponentName={opponentName} />}
            </>
          ) : (
            <div className="card flex flex-col gap-1.5 rounded-xl p-4 text-xs text-muted">
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <Bluetooth size={13} /> No splits to compare
              </p>
              <p>
                Phase splits need both racers on a smart cube, since they&apos;re read from the turns.
                {missing.length > 0 ? ` Missing: ${missing.join(" and ")}.` : ""}
              </p>
              {(mine || theirs) && <p>The other tabs show the full recap for whoever did have turns recorded.</p>}
            </div>
          )}
        </>
      )}

      {view === "me" && mine && myMoves && (
        <SolveAnalysisPanels scramble={scramble} reconstruction={myMoves.map((m) => m.token).join(" ")} timeMs={myTimeMs} moveTimestamps={myMoves.map((m) => m.tMs)} gyroStream={myGyroStream} />
      )}
      {view === "them" && theirs && opponentMoves && (
        <SolveAnalysisPanels scramble={scramble} reconstruction={opponentMoves.map((m) => m.token).join(" ")} timeMs={opponentTimeMs} moveTimestamps={opponentMoves.map((m) => m.tMs)} gyroStream={opponentGyroStream} />
      )}
    </div>
  );
}
