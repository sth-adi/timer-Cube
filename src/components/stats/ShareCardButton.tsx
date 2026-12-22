"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { useSessionStore } from "@/lib/store/sessionStore";
import { useAuthStore } from "@/lib/store/authStore";
import { PHASE_LABELS, type PhaseCount } from "@/lib/store/settingsStore";
import { useStatsSolves } from "@/hooks/useStatsSolves";
import { comparableTime, computePhaseSplits, computeSessionStats } from "@/lib/stats/stats";
import { displayUsername } from "@/lib/auth/username";
import { solveSummary } from "@/lib/analysis/solveFilter";
import { renderShareCard, canvasToBlob } from "@/lib/share/shareCard";

export function ShareCardButton() {
  // Same list the insights panel shows: Stats scope, 2-handed solves only.
  const { solves } = useStatsSolves();
  const sessions = useSessionStore((s) => s.sessions);
  const activeSessionId = useSessionStore((s) => s.activeSessionId);
  const user = useAuthStore((s) => s.user);
  const [busy, setBusy] = useState(false);

  const sessionName = sessions.find((s) => s.id === activeSessionId)?.name ?? "Session";

  const onShare = async () => {
    setBusy(true);
    try {
      const stats = computeSessionStats(solves);
      // Oldest first, so the trend reads left to right; a DNF is Infinity here and a gap on the card.
      const recent = [...solves].sort((a, b) => a.date - b.date).slice(-40).map(comparableTime);
      const split = computePhaseSplits(solves, (n) => PHASE_LABELS[n as PhaseCount] ?? []);
      // The best single as a turn strip, when it has its turns recorded (a +2 is left to the phase bar: its strip would not add up to the time shown).
      const best = solves.find((s) => s.penalty === "none" && comparableTime(s) === stats.best);
      const steps = best?.moveTimestamps ? solveSummary(best)?.steps : undefined;
      const canvas = await renderShareCard({
        sessionName,
        stats,
        recent,
        phases: split?.phases.map((p) => ({ label: p.label, share: p.share, meanMs: p.meanMs })),
        bestTurns: best?.moveTimestamps && steps ? { timesMs: best.moveTimestamps, totalMs: best.timeMs, stepsMs: steps } : undefined,
        username: user ? displayUsername(user) : null,
      });
      const blob = await canvasToBlob(canvas);
      if (!blob) return;

      const file = new File([blob], "cube-timer-stats.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My Cube Timer stats" });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cube-timer-stats.png";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // A cancelled share sheet throws — nothing to surface to the user.
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onShare}
      disabled={solves.length === 0 || busy}
      className="hit-y flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-accent active:translate-y-px disabled:opacity-40"
    >
      <Share2 size={14} strokeWidth={1.75} /> Share stats
    </button>
  );
}
