"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, UserMinus } from "lucide-react";
import { useSessionStore } from "@/lib/store/sessionStore";
import { rollingAverages } from "@/lib/stats/stats";
import { fetchFriendHistory, unfollow, type Friend, type FriendHistory } from "@/lib/social/friends";
import { compareRows, summarize, threeByThreeSolves, winner, type FriendSummary } from "@/lib/social/friendStats";
import { formatRelativeTime } from "@/lib/utils/relativeTime";
import { formatTime } from "@/lib/utils/time";
import { solveFinalMs, type Solve } from "@/types";
import { cn } from "@/lib/utils/cn";
import { useNow } from "@/hooks/useNow";
import { FriendSolveView } from "./FriendSolveView";

type Tab = "overview" | "solves" | "compare";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "solves", label: "Solves" },
  { id: "compare", label: "Compare" },
];

const t = (ms: number | null) => (ms === null ? "—" : formatTime(ms));

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card rounded-xl p-3">
      <p className="text-[11px] font-medium text-muted-2">{label}</p>
      <p className="tabular-timer mt-1 text-xl font-semibold leading-none">{value}</p>
    </div>
  );
}

/** A friend's rolling ao12 over their last 200 solves, as a plain line. */
function Trend({ solves }: { solves: Solve[] }) {
  const points = useMemo(() => {
    const recent = solves.slice(-212);
    return rollingAverages(recent, 12).filter((v): v is number => v !== null);
  }, [solves]);
  if (points.length < 3) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);
  const path = points.map((v, i) => `${i === 0 ? "M" : "L"}${((i / (points.length - 1)) * 300).toFixed(1)} ${(46 - ((v - min) / span) * 42).toFixed(1)}`).join(" ");
  return (
    <div className="card rounded-xl p-3">
      <p className="text-[11px] font-medium text-muted-2">Rolling ao12 · last {points.length} windows</p>
      <svg viewBox="0 0 300 50" className="mt-2 h-14 w-full" preserveAspectRatio="none" role="img" aria-label={`Rolling ao12 from ${t(points[0])} to ${t(points[points.length - 1])}`}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-accent" />
      </svg>
      <div className="tabular-timer flex justify-between text-[11px] text-muted">
        <span>{t(points[0])}</span>
        <span>{t(points[points.length - 1])}</span>
      </div>
    </div>
  );
}

function Overview({ summary, solves }: { summary: FriendSummary; solves: Solve[] }) {
  const { stats } = summary;
  const now = useNow();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Best single" value={t(stats.best)} />
        <Stat label="Best ao5" value={t(stats.bestAo5)} />
        <Stat label="Best ao12" value={t(stats.bestAo12)} />
        <Stat label="Current ao12" value={t(stats.ao12)} />
        <Stat label="Current ao100" value={t(stats.ao100)} />
        <Stat label="Mean" value={t(stats.mean)} />
      </div>
      <Trend solves={solves} />
      <div className="card rounded-xl p-3 text-xs text-muted">
        <p>
          <span className="text-foreground">{summary.total}</span> solves · <span className="text-foreground">{summary.today}</span> today ·{" "}
          <span className="text-foreground">{summary.last7Days}</span> this week · <span className="text-foreground">{summary.streakDays}</span> day streak
          {summary.lastSolveAt !== null && <> · last solve {formatRelativeTime(summary.lastSolveAt, now)}</>}
        </p>
        <p className="tabular-timer mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {summary.subCounts
            .filter((s) => s.count > 0)
            .map((s) => (
              <span key={s.seconds}>
                sub-{s.seconds}: <span className="text-foreground">{s.count}</span>
              </span>
            ))}
        </p>
      </div>
    </div>
  );
}

function SolvesTab({ solves, onOpen }: { solves: Solve[]; onOpen: (id: string) => void }) {
  const [onlyRecon, setOnlyRecon] = useState(false);
  const [shown, setShown] = useState(40);
  const list = useMemo(() => {
    const newestFirst = [...solves].reverse();
    return onlyRecon ? newestFirst.filter((s) => s.reconstruction) : newestFirst;
  }, [solves, onlyRecon]);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 px-1 text-xs text-muted">
        <input type="checkbox" checked={onlyRecon} onChange={(e) => setOnlyRecon(e.target.checked)} />
        Only solves with a reconstruction
      </label>
      <ul className="card divide-y divide-border rounded-xl">
        {list.slice(0, shown).map((s) => {
          const ms = solveFinalMs(s);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s.id)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-bg-panel-2"
              >
                <span className="tabular-timer text-sm font-semibold">
                  {ms === null ? "DNF" : formatTime(ms)}
                  {s.penalty === "plus2" && <span className="ml-1 text-[11px] font-medium text-muted-2">+2</span>}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-2">{s.scramble}</span>
                <span className="shrink-0 text-[11px] text-muted-2">
                  {s.reconstruction ? "replay · " : ""}
                  {new Date(s.date).toLocaleDateString()}
                </span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-3 py-4 text-xs text-muted">No solves to show.</li>}
      </ul>
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 60)} className="hit-y self-center rounded-md bg-bg-panel-2 px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground">
          Show more
        </button>
      )}
    </div>
  );
}

function CompareTab({ mine, theirs, name }: { mine: FriendSummary; theirs: FriendSummary; name: string }) {
  const rows = compareRows(mine, theirs);
  return (
    <div className="card rounded-xl p-3">
      <div className="grid grid-cols-3 pb-1 text-[11px] font-medium text-muted-2">
        <span className="text-right">You</span>
        <span />
        <span className="truncate">{name}</span>
      </div>
      {rows.map((r) => {
        const w = winner(r);
        const show = (v: number | null) => (v === null ? "—" : r.kind === "time" ? formatTime(v) : String(v));
        return (
          <div key={r.label} className="grid grid-cols-3 items-center gap-1 py-1 text-xs">
            <span className={cn("tabular-timer text-right", w === "you" && "font-semibold text-success")}>{show(r.you)}</span>
            <span className="text-center text-[11px] text-muted-2">{r.label}</span>
            <span className={cn("tabular-timer text-left", w === "them" && "font-semibold text-success")}>{show(r.them)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** One friend, in full: overview, browsable solves (open one for its replay) and a head-to-head with you. */
export function FriendProfile({ me, friend, onBack, onUnfollowed }: { me: string; friend: Friend; onBack: () => void; onUnfollowed: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [history, setHistory] = useState<FriendHistory | null | "loading">("loading");
  const [openSolve, setOpenSolve] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mySessions = useSessionStore((s) => s.sessions);
  const myAll = useSessionStore((s) => s.allSolves);

  useEffect(() => {
    let cancelled = false;
    void fetchFriendHistory(friend.userId).then((h) => {
      if (!cancelled) setHistory(h);
    });
    return () => {
      cancelled = true;
    };
  }, [friend.userId]);

  const theirSolves = useMemo(() => (history && history !== "loading" ? threeByThreeSolves(history) : []), [history]);
  const now = useNow(60_000);
  const theirs = useMemo(() => summarize(theirSolves, now), [theirSolves, now]);
  const mine = useMemo(() => summarize(threeByThreeSolves({ sessions: mySessions, solves: myAll }), now), [mySessions, myAll, now]);
  const hidden = history === null || (history !== "loading" && history.solves.length === 0 && friend.totalSolves > 0);

  if (openSolve) return <FriendSolveView friendId={friend.userId} friendName={friend.username} solveId={openSolve} onBack={() => setOpenSolve(null)} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <button type="button" onClick={onBack} className="hit-y flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground">
          <ArrowLeft size={13} strokeWidth={1.75} /> Friends
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await unfollow(me, friend.userId);
            setBusy(false);
            if (ok) onUnfollowed();
          }}
          className="hit-y flex items-center gap-1.5 rounded-md bg-bg-panel-2 px-2.5 py-1 text-xs font-medium text-muted hover:text-foreground disabled:opacity-50"
        >
          <UserMinus size={13} strokeWidth={1.75} /> Unfollow
        </button>
      </div>

      <h2 className="px-1 text-xl font-semibold tracking-[-0.02em]">@{friend.username}</h2>

      {history === "loading" && (
        <p className="flex items-center gap-2 px-1 text-xs text-muted">
          <Loader2 size={13} className="animate-spin" /> Loading {friend.username}&apos;s solves…
        </p>
      )}

      {hidden && (
        <div className="card flex flex-col gap-2 rounded-xl p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <EyeOff size={14} /> {friend.username} isn&apos;t sharing their solves
          </p>
          <p className="text-xs text-muted">You can see their public bests only. They can turn on &ldquo;Let followers see my solves&rdquo; on their Friends page.</p>
          <p className="tabular-timer text-xs text-muted">
            Best {t(friend.bestSingleMs)} · ao5 {t(friend.bestAo5Ms)} · ao12 {t(friend.bestAo12Ms)} · {friend.totalSolves} solves
          </p>
        </div>
      )}

      {history && history !== "loading" && !hidden && (
        <>
          <p className="flex items-center gap-1.5 px-1 text-[11px] text-muted-2">
            <Eye size={12} /> Showing ordinary 3x3 solves
          </p>
          <div role="tablist" aria-label="Friend views" className="flex gap-1.5 px-1">
            {TABS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => setTab(x.id)}
                className={cn(
                  "hit-y rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  tab === x.id ? "bg-accent-soft text-accent" : "bg-bg-panel-2 text-muted hover:text-foreground",
                )}
              >
                {x.label}
              </button>
            ))}
          </div>
          {tab === "overview" && <Overview summary={theirs} solves={theirSolves} />}
          {tab === "solves" && <SolvesTab solves={theirSolves} onOpen={setOpenSolve} />}
          {tab === "compare" && <CompareTab mine={mine} theirs={theirs} name={`@${friend.username}`} />}
        </>
      )}
    </div>
  );
}
