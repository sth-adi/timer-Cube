"use client";

import { useState } from "react";
import { Eye, Rows2, Trophy, User } from "lucide-react";
import { useRaceStore } from "@/lib/store/raceStore";
import { raceTimeLabel, raceVerdict } from "@/lib/race/racePenalty";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import { ManualRaceSide, OpponentStage, SmartRaceSide } from "./RaceSides";
import { RaceRecap } from "./RaceRecap";

type Focus = "split" | "opponent" | "me";

const FOCUS: { id: Focus; label: string; icon: typeof Rows2 }[] = [
  { id: "split", label: "Both", icon: Rows2 },
  { id: "opponent", label: "Watch opponent", icon: Eye },
  { id: "me", label: "My side", icon: User },
];

/**
 * The race while it's on. Each racer works through their own scramble, inspection and solve with no
 * shared clock, and the screen shows both sides at once: yours on the left, the opponent's live 3D
 * cube on the right. "Watch opponent" gives their cube the whole screen while yours keeps running in
 * the background (your side stays mounted, so nothing you do on the cube is missed).
 */
export function RaceArena({ scramble, hasCube }: { scramble: string; hasCube: boolean }) {
  const [focus, setFocus] = useState<Focus>("split");
  const myPhase = useRaceStore((s) => s.myPhase);
  const myTimeMs = useRaceStore((s) => s.myTimeMs);
  const myRawMs = useRaceStore((s) => s.myRawMs);
  const myPenalty = useRaceStore((s) => s.myPenalty);
  const opponentTimeMs = useRaceStore((s) => s.opponentTimeMs);

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="What to watch" className="mx-auto flex gap-1 rounded-lg bg-bg-panel-2 p-1">
        {FOCUS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={focus === id}
            onClick={() => setFocus(id)}
            className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold", focus === id ? "bg-accent text-accent-fg" : "text-muted hover:text-foreground")}
          >
            <Icon size={12} strokeWidth={1.75} /> {label}
          </button>
        ))}
      </div>

      {focus === "opponent" && (
        <p className="mx-auto rounded-md bg-bg-panel-2 px-3 py-1 text-[11px] text-muted">
          You: {myTimeMs !== null && myRawMs !== null ? `finished ${raceTimeLabel(myTimeMs, myPenalty, formatTime)}` : myPhase === "solving" ? "solving…" : myPhase === "inspecting" ? "inspecting, switch back to see your clock" : "scrambling, switch back to see your next turns"}
        </p>
      )}

      <div className={cn("grid gap-4", focus === "split" && "lg:grid-cols-2")}>
        <section aria-label="Your side" className={cn("flex flex-col items-center gap-1", focus === "opponent" && "hidden")}>
          <p className="text-[11px] font-semibold text-muted">You</p>
          {hasCube ? <SmartRaceSide scramble={scramble} /> : <ManualRaceSide scramble={scramble} />}
        </section>
        <section aria-label="Opponent" className={cn(focus === "me" && "hidden")}>
          <OpponentStage scramble={scramble} large={focus === "opponent"} />
        </section>
      </div>

      {myTimeMs !== null && opponentTimeMs === null && <p className="text-center text-[11px] text-muted-2">You&apos;re done, watching your opponent finish…</p>}
    </div>
  );
}

/** The finished race: who won (penalties counted), both times, rating, rematch, and the full recap. */
export function RaceResult({
  scramble,
  isHost,
  onRematch,
  myRating,
  ratingDelta,
}: {
  scramble: string;
  isHost: boolean;
  onRematch: () => void;
  myRating: number | null;
  ratingDelta: number | null;
}) {
  const myTimeMs = useRaceStore((s) => s.myTimeMs);
  const myRawMs = useRaceStore((s) => s.myRawMs);
  const myPenalty = useRaceStore((s) => s.myPenalty);
  const opponentTimeMs = useRaceStore((s) => s.opponentTimeMs);
  const opponentRawMs = useRaceStore((s) => s.opponentRawMs);
  const opponentPenalty = useRaceStore((s) => s.opponentPenalty);
  const myRecapMoves = useRaceStore((s) => s.myRecapMoves);
  const opponentRecapMoves = useRaceStore((s) => s.opponentRecapMoves);
  const myGyroStream = useRaceStore((s) => s.myGyroStream);
  const opponentGyroStream = useRaceStore((s) => s.opponentGyroStream);

  if (myTimeMs === null || opponentTimeMs === null || myRawMs === null || opponentRawMs === null) return null;
  const verdict = raceVerdict(myTimeMs, opponentTimeMs);

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <Trophy size={24} className={cn(verdict.result === "won" ? "text-warning" : "text-muted-2")} strokeWidth={1.75} />
      <p className="text-base font-semibold">
        {verdict.result === "tied"
          ? "Tied"
          : `You ${verdict.result}${verdict.byMs !== null ? ` by ${formatTime(verdict.byMs)}` : verdict.result === "won" ? ", their solve was a DNF" : ", yours was a DNF"}`}
      </p>
      <div className="flex gap-8 text-center">
        <div>
          <p className="text-[10px] text-muted-2">You</p>
          <p className="tabular-timer text-xl font-semibold">{raceTimeLabel(myTimeMs, myPenalty, formatTime)}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-2">Opponent</p>
          <p className="tabular-timer text-xl font-semibold">{raceTimeLabel(opponentTimeMs, opponentPenalty, formatTime)}</p>
        </div>
      </div>
      {ratingDelta !== null && myRating !== null && (
        <p className={cn("text-xs font-semibold", ratingDelta >= 0 ? "text-success" : "text-danger")}>
          {ratingDelta >= 0 ? "+" : ""}
          {ratingDelta} rating → {myRating}
        </p>
      )}
      {isHost ? (
        <button type="button" onClick={onRematch} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg">
          Rematch
        </button>
      ) : (
        <p className="text-[11px] text-muted-2">Waiting for the host to start a rematch…</p>
      )}
      <RaceRecap
        key={scramble}
        scramble={scramble}
        myTimeMs={myRawMs}
        opponentTimeMs={opponentRawMs}
        myMoves={myRecapMoves}
        opponentMoves={opponentRecapMoves}
        myGyroStream={myGyroStream}
        opponentGyroStream={opponentGyroStream}
      />
    </div>
  );
}
