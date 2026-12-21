"use client";

import type { RegretReport } from "@/lib/xray/regret";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";

const MARK_TONE = { progress: "bg-success", neutral: "bg-warning", backward: "bg-danger" } as const;
const MARK_LABEL = { progress: "got closer", neutral: "no progress", backward: "moved away" } as const;

/**
 * Regret: every cross and F2L turn as a tick (green = closer to the goal, amber
 * = sideways, red = further away), with what each stretch cost against the true
 * minimum. The distances are exact, so "optimal" is a real lower bound.
 */
export function RegretStrip({ report }: { report: RegretReport }) {
  const { segments, marks, totalExtra, totalExtraMs, worst } = report;
  return (
    <section className="flex flex-col gap-3" data-testid="regret-strip">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">Wasted turns</h2>
        <span className="text-xs tabular-nums text-muted">
          {totalExtra === 0 ? "None through F2L" : `${totalExtra} extra turn${totalExtra === 1 ? "" : "s"} · about ${formatTime(Math.round(totalExtraMs))}`}
        </span>
      </div>

      <div className="flex h-6 items-stretch gap-px" role="img" aria-label={`${marks.length} turns through F2L: ${marks.filter((m) => m.kind === "progress").length} closer, ${marks.filter((m) => m.kind === "neutral").length} sideways, ${marks.filter((m) => m.kind === "backward").length} further away`}>
        {marks.map((m) => (
          <span key={m.moveIndex} title={`Turn ${m.moveIndex + 1}: ${MARK_LABEL[m.kind]}`} className={cn("min-w-[3px] flex-1 rounded-[2px]", MARK_TONE[m.kind], m.kind === "progress" && "opacity-70")} />
        ))}
      </div>

      <ul className="flex flex-col divide-y divide-border text-sm">
        {segments.map((s) => (
          <li key={`${s.kind}-${s.startMove}`} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="text-foreground">{s.label}</span>
            <span className="tabular-nums text-muted">
              {s.used} turns, best {s.optimal}
              {s.extra > 0 && <span className={cn("ml-2 font-medium", s === worst ? "text-danger" : "text-warning")}>+{s.extra} · {formatTime(Math.round(s.extraMs))}</span>}
            </span>
          </li>
        ))}
      </ul>
      {worst && (
        <p className="text-xs text-muted">
          Biggest loss: {worst.label.toLowerCase()}, {worst.extra} turn{worst.extra === 1 ? "" : "s"} over the minimum. The last layer isn&apos;t measured.
        </p>
      )}
    </section>
  );
}
