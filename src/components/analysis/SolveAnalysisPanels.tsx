"use client";

import { useEffect, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { getCubeEngineClient } from "@/lib/cube-engine/client";
import type { AnalyzeResult } from "@/lib/analysis/analyze";
import type { GyroStreamData } from "@/lib/gyro/solveGyro";
import { SolveReplay } from "./SolveReplay";
import { PhaseBreakdownCards } from "./PhaseBreakdown";
import { FindingsList } from "./FindingsList";

/**
 * The read-only analysis of one solve that has no local row behind it — a friend's solve, one racer's
 * side of a race: the summary line and stats, what stood out, the 3D reconstruction replay with its
 * phase captions, and the phase-by-phase breakdown. The same pieces the analyzer and the shared-solve
 * page show, computed here from just the scramble, the turns and the time.
 */
export function SolveAnalysisPanels({
  scramble,
  reconstruction,
  timeMs,
  moveTimestamps,
  gyroStream,
  eventTag,
}: {
  scramble: string;
  reconstruction: string;
  timeMs: number;
  /** Per turn, ms from the first turn; omit for an even pace. */
  moveTimestamps?: number[] | null;
  gyroStream?: GyroStreamData | null;
  eventTag?: string | null;
}) {
  // The result is kept with the inputs it was computed for, so a change of solve shows the loading state until the new one arrives.
  const key = `${scramble}|${reconstruction}|${timeMs}`;
  const [done, setDone] = useState<{ key: string; result: AnalyzeResult } | null>(null);
  const result = done !== null && done.key === key ? done.result : null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = getCubeEngineClient();
        await client.ready();
        const analyzed = await client.analyzeSolve({ scramble, reconstruction, timeMs });
        if (!cancelled) setDone({ key, result: analyzed });
      } catch {
        // A solve the analyzer can't model still shows its raw reconstruction below.
        if (!cancelled) setDone({ key, result: { ok: false, errors: ["The analyzer couldn't run."] } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, scramble, reconstruction, timeMs]);

  if (result === null) {
    return (
      <SkeletonGroup label="Analyzing" className="flex flex-col gap-2 px-1">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-3/4" />
      </SkeletonGroup>
    );
  }

  if (!result.ok) {
    return (
      <div className="border-t border-border px-1 pt-4">
        <p className="mb-1 text-sm font-semibold">Detailed analysis isn&apos;t available for this solve</p>
        <p className="break-words font-mono text-xs leading-relaxed text-foreground/80">{reconstruction}</p>
      </div>
    );
  }

  const phases = result.phases;
  return (
    <>
      <div className="px-1">
        <p className="max-w-[65ch] text-pretty text-sm leading-relaxed">{result.summary}</p>
        <div className="tabular-timer mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>
            Cross on <span className="text-foreground">{result.crossFace}</span>
          </span>
          <span>
            <span className="text-foreground">{result.metrics.stm}</span> STM · <span className="text-foreground">{result.metrics.qtm}</span> QTM ·{" "}
            <span className="text-foreground">{result.metrics.rotations}</span> rotations
          </span>
          {result.tps !== undefined && (
            <span>
              <span className="text-foreground">{result.tps.toFixed(1)}</span> TPS
            </span>
          )}
        </div>
      </div>
      <FindingsList findings={result.findings} />
      {phases.length > 0 && (
        <SolveReplay
          scramble={result.scramble}
          phases={phases}
          moves={result.moves}
          findings={result.findings}
          summary={result.summary}
          moveTimestamps={moveTimestamps ?? undefined}
          totalMs={timeMs}
          gyroStream={gyroStream}
          eventTag={eventTag}
        />
      )}
      <PhaseBreakdownCards phases={phases} />
    </>
  );
}
