"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { SolveAnalysisPanels } from "@/components/analysis/SolveAnalysisPanels";
import { fetchFriendSolveDetail, type FriendSolveDetail } from "@/lib/social/friends";
import { formatTime } from "@/lib/utils/time";
import { solveFinalMs } from "@/types";

/**
 * One of a friend's solves, opened up: the same reconstruction replay, phase breakdown and findings the
 * owner sees in the analyzer, computed here from the row (as the shared-solve page does). Read-only.
 */
export function FriendSolveView({ friendId, friendName, solveId, onBack }: { friendId: string; friendName: string; solveId: string; onBack: () => void }) {
  const [detail, setDetail] = useState<FriendSolveDetail | null | "loading">("loading");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const d = await fetchFriendSolveDetail(friendId, solveId);
      if (cancelled) return;
      setDetail(d);
    })();
    return () => {
      cancelled = true;
    };
  }, [friendId, solveId]);

  const solve = detail !== "loading" ? detail?.solve : null;
  const final = solve ? solveFinalMs(solve) : null;

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="hit-y flex items-center gap-1.5 self-start px-1 text-xs font-medium text-muted hover:text-foreground">
        <ArrowLeft size={13} strokeWidth={1.75} /> Back to {friendName}
      </button>

      {detail === "loading" && (
        <SkeletonGroup label="Loading solve" className="card flex flex-col gap-3 rounded-xl p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-12 w-40" />
          <Skeleton className="h-3 w-full" />
        </SkeletonGroup>
      )}

      {detail === null && (
        <div className="card rounded-xl p-5" role="alert">
          <p className="text-sm font-semibold">Couldn&apos;t load this solve</p>
          <p className="mt-1 text-xs text-muted">{friendName} may have turned off sharing, or you&apos;re offline.</p>
        </div>
      )}

      {solve && detail !== "loading" && detail && (
        <>
          <div className="card rounded-xl p-5">
            <p className="text-xs font-medium text-muted-2">
              {friendName} · {new Date(solve.date).toLocaleString()}
              {solve.penalty === "plus2" ? " · +2" : solve.penalty === "dnf" ? " · DNF" : ""}
            </p>
            <p className="tabular-timer mt-1.5 text-5xl font-bold leading-none tracking-[-0.02em]">{final !== null ? formatTime(final) : "DNF"}</p>
            <p className="mt-4 break-words border-t border-border pt-3 font-mono text-xs leading-relaxed text-muted">{solve.scramble}</p>
            {solve.comment && <p className="mt-3 text-sm text-foreground/90">&ldquo;{solve.comment}&rdquo;</p>}
          </div>

          {!solve.reconstruction && <p className="px-1 text-xs text-muted">No reconstruction was recorded for this solve (it wasn&apos;t timed on a smart cube).</p>}

          {solve.reconstruction && (
            <SolveAnalysisPanels
              scramble={solve.scramble}
              reconstruction={solve.reconstruction}
              timeMs={solve.timeMs}
              moveTimestamps={detail.moveTimestamps}
              gyroStream={detail.gyroStream}
              eventTag={solve.event}
            />
          )}
        </>
      )}
    </div>
  );
}
