"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { findCase } from "@/lib/algorithms/caseLookup";
import { invertAlg } from "@/lib/algorithms/algUtils";
import { CaseIcon } from "@/components/algorithms/CaseIcon";
import { F2lCaseIcon } from "@/components/algorithms/F2lCaseIcon";
import { NO_HISTORY, scheduleHistoryStats, type HistoryStats } from "@/lib/analysis/historyStats";
import type { SolveBreakdown } from "@/lib/analysis/solveBreakdown";
import { compareWithMyHistory, myRecordFor, raceCaseRows, type RaceCaseRow } from "@/lib/race/raceCases";
import type { SplitComparison } from "@/lib/race/raceRecap";
import { useSessionStore } from "@/lib/store/sessionStore";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";

const t = (ms: number | null) => (ms === null ? "—" : formatTime(ms));
const ICON = "h-10 w-10 shrink-0";

function Icon({ row }: { row: RaceCaseRow }): ReactNode {
  if (row.f2l) return <F2lCaseIcon facelets={row.f2l.facelets} pairFacelets={row.f2l.pairFacelets} className={ICON} />;
  if ((row.step === "OLL" || row.step === "PLL") && row.caseName) {
    const found = findCase(row.step, row.caseName);
    if (found) return <CaseIcon setupAlg={invertAlg(found.alg)} kind={row.step} className={cn(ICON, "overflow-hidden rounded-[3px] p-0.5")} />;
  }
  return <span className={ICON} aria-hidden />;
}

const TONE: Record<"good" | "warn" | "neutral", string> = { good: "text-success", warn: "text-danger", neutral: "text-muted" };

function Side({ title, row, history, won }: { title: string; row: RaceCaseRow | undefined; history: HistoryStats; won: boolean }) {
  if (!row) {
    return (
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted-2">{title}</p>
        <p className="mt-1 text-xs text-muted-2">—</p>
      </div>
    );
  }
  const rec = myRecordFor(row, history);
  const verdict = compareWithMyHistory(row, rec);
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-muted-2">{title}</p>
      <div className="mt-1 flex items-center gap-2">
        <Icon row={row} />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">{row.skipped ? "Skipped, free" : (row.caseName ?? row.label)}</p>
          <p className={cn("tabular-timer text-sm", won ? "font-semibold text-success" : "text-foreground")}>{t(row.durationMs)}</p>
        </div>
      </div>
      <dl className="tabular-timer mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[11px] text-muted">
        {row.recognitionMs !== null && row.executionMs !== null && !row.skipped && (
          <>
            <dt>look / turn</dt>
            <dd className="text-foreground">
              {t(row.recognitionMs)} / {t(row.executionMs)}
            </dd>
          </>
        )}
        {row.turns !== null && !row.skipped && (
          <>
            <dt>turns</dt>
            <dd className="text-foreground">
              {row.turns}
              {row.tps !== null && <span className="text-muted"> · {row.tps.toFixed(1)} TPS</span>}
            </dd>
          </>
        )}
      </dl>
      {row.alg && !row.skipped && (
        <p className="mt-1 break-words font-mono text-[11px] leading-snug text-foreground/80">
          {row.alg}
          {row.oneLook === false && <span className="ml-1 font-sans text-warning">two looks</span>}
        </p>
      )}
      {rec && (
        <p className="mt-1.5 text-[10px] leading-snug text-muted-2">
          Your record on this case:{" "}
          {rec.meanMs !== null && rec.bestMs !== null
            ? `avg ${t(rec.meanMs)}, best ${t(rec.bestMs)}`
            : rec.meanTurns !== null && rec.bestTurns !== null
              ? `avg ${rec.meanTurns.toFixed(1)} turns, best ${rec.bestTurns}`
              : ""}{" "}
          ({rec.count}×)
        </p>
      )}
      {verdict && <p className={cn("text-[11px] font-medium", TONE[verdict.tone])}>{verdict.text}</p>}
    </div>
  );
}

/** Your saved history, worked out in idle time so the recap paints first (the same aggregates the solo recap reads). */
function useMyHistory(): HistoryStats {
  const solves = useSessionStore((s) => s.allSolves);
  const [stats, setStats] = useState<HistoryStats>(NO_HISTORY);
  useEffect(() => scheduleHistoryStats(solves, setStats), [solves]);
  return stats;
}

/**
 * Each split of the race with the case each racer had in it and how it went: the case itself drawn, the
 * time split into looking and turning, turns and speed, the algorithm run, and your own record on that
 * case from your history, so a PLL that took 1.9s can be read against what you usually do with it.
 */
export function RaceCaseTable({ mine, theirs, comparisons, opponentName }: { mine: SolveBreakdown; theirs: SolveBreakdown; comparisons: SplitComparison[]; opponentName: string }) {
  const history = useMyHistory();
  const myRows = useMemo(() => raceCaseRows(mine), [mine]);
  const theirRows = useMemo(() => raceCaseRows(theirs), [theirs]);

  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-xs font-semibold">Case by case</p>
      {comparisons.map((c) => {
        const a = myRows.find((r) => r.label === c.label);
        const b = theirRows.find((r) => r.label === c.label);
        return (
          <div key={c.label} className="card rounded-xl p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold">{c.label}</p>
              {c.deltaMs !== null && c.deltaMs !== 0 && (
                <p className={cn("tabular-timer text-[11px] font-medium", c.winner === "me" ? "text-success" : "text-danger")}>
                  {c.winner === "me" ? "You" : opponentName} faster by {(Math.abs(c.deltaMs) / 1000).toFixed(2)}s
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Side title="You" row={a} history={history} won={c.winner === "me"} />
              <Side title={opponentName} row={b} history={history} won={c.winner === "them"} />
            </div>
          </div>
        );
      })}
      <p className="px-1 text-[10px] text-muted-2">&ldquo;Your record&rdquo; is your own history on the case that came up, for either racer.</p>
    </div>
  );
}
