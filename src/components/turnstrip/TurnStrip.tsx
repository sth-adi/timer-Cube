import { useMemo } from "react";
import { barsPath, longestPause, stripBars, type StripStep } from "@/lib/turnstrip/turnStrip";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import "@/styles/turnstrip.css";

const STEPS: readonly StripStep[] = [0, 1, 2, 3];
const STEP_NAMES = ["Cross", "F2L", "OLL", "PLL"] as const;

interface TurnStripProps {
  /** When each turn was made, ms from the start of the solve. */
  timesMs: readonly number[];
  totalMs: number;
  /** How long cross, F2L, OLL and PLL each took. */
  stepsMs: readonly (number | null)[];
  /** How many bars to draw: about one per 5-6px of the width it gets. */
  bars: number;
  className?: string;
  /** Draws itself in from left to right, once. */
  entrance?: boolean;
}

/** A solve as rounded bars, tall where the turns came fast (see lib/turnstrip). Decorative: whatever sits beside it says the numbers. */
export function TurnStrip({ timesMs, totalMs, stepsMs, bars, className, entrance = false }: TurnStripProps) {
  const paths = useMemo(() => {
    const drawn = stripBars(timesMs, totalMs, stepsMs, bars);
    return STEPS.map((s) => barsPath(drawn, s));
  }, [timesMs, totalMs, stepsMs, bars]);
  return (
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className={cn("turn-strip", className)} data-entrance={entrance || undefined} aria-hidden="true" focusable="false">
      {paths.map((d, i) => d && <path key={i} d={d} data-step={i} />)}
    </svg>
  );
}

/** The recap's version: the strip at full width, its longest pause marked where it happened, and the four step times under it. */
export function TurnTimeline({ timesMs, totalMs, stepsMs, gold, entrance }: Omit<TurnStripProps, "bars" | "className"> & { /** Steps that set a new best. */ gold?: readonly boolean[] }) {
  const pause = useMemo(() => longestPause(timesMs), [timesMs]);
  const mid = pause && totalMs > 0 ? ((pause.fromMs + pause.toMs) / 2 / totalMs) * 100 : 0;
  return (
    <div className="flex w-full flex-col gap-3" data-testid="turn-timeline">
      <div>
        <TurnStrip timesMs={timesMs} totalMs={totalMs} stepsMs={stepsMs} bars={58} entrance={entrance} className="h-14 w-full" />
        {pause && (
          <div className="relative mt-1.5 h-5">
            <span className="turn-pause" style={{ left: `${(pause.fromMs / totalMs) * 100}%`, width: `${(pause.ms / totalMs) * 100}%` }} aria-hidden="true" />
            {/* Held inside the strip's ends, so a pause at the very start or finish still reads. */}
            <span className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap text-[11px] leading-4 text-muted" style={{ left: `clamp(2.75rem, ${mid}%, calc(100% - 2.75rem))` }}>
              {formatTime(pause.ms)} pause
            </span>
          </div>
        )}
      </div>
      <dl className="grid grid-cols-4 gap-2">
        {STEP_NAMES.map((name, i) => (
          <div key={name} className="flex min-w-0 flex-col gap-0.5" data-gold-step={gold?.[i] || undefined}>
            <dt className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="turn-key" data-step={i} aria-hidden="true" />
              {name}
              {gold?.[i] && (
                <span className="text-warning" title="Your fastest ever">
                  <span aria-hidden="true">★</span>
                  <span className="sr-only">, your fastest ever</span>
                </span>
              )}
            </dt>
            <dd className={cn("text-[15px] font-semibold tabular-nums", gold?.[i] ? "text-warning" : "text-foreground")}>{stepsMs[i] == null ? "—" : formatTime(stepsMs[i])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
