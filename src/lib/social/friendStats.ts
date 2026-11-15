import { computeSessionStats, normalSolves, type SessionStats } from "@/lib/stats/stats";
import type { Friend, FriendHistory } from "./friends";
import { solveFinalMs, type Solve } from "@/types";

/** Pure maths over a friend's history, kept apart from the fetching so it can be tested. */

const DAY_MS = 86_400_000;

/** Ordinary 3x3 solves, oldest first — the same selection the published public stats use (cloudSync.publicStatsFor). */
export function threeByThreeSolves(history: FriendHistory): Solve[] {
  const ids = new Set(history.sessions.filter((s) => s.event === "333").map((s) => s.id));
  return normalSolves(history.solves.filter((s) => ids.has(s.sessionId)));
}

export interface FriendSummary {
  stats: SessionStats;
  total: number;
  today: number;
  last7Days: number;
  /** Consecutive days (ending today or yesterday) with at least one solve. */
  streakDays: number;
  lastSolveAt: number | null;
  /** Sub-X counts, by threshold in seconds. */
  subCounts: { seconds: number; count: number }[];
}

const SUB_THRESHOLDS_S = [60, 30, 20, 15, 12, 10, 8];

function dayKey(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function summarize(solves: readonly Solve[], now: number): FriendSummary {
  const list = [...solves];
  const stats = computeSessionStats(list);
  const today0 = dayKey(now);
  const days = new Set(list.map((s) => dayKey(s.date)));
  let streak = 0;
  let cursor = days.has(today0) ? today0 : today0 - DAY_MS;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  const finals = list.map((s) => solveFinalMs(s)).filter((n): n is number => n !== null);
  return {
    stats,
    total: list.length,
    today: list.filter((s) => s.date >= today0).length,
    last7Days: list.filter((s) => s.date >= now - 7 * DAY_MS).length,
    streakDays: streak,
    lastSolveAt: list.length ? Math.max(...list.map((s) => s.date)) : null,
    subCounts: SUB_THRESHOLDS_S.map((seconds) => ({ seconds, count: finals.filter((ms) => ms < seconds * 1000).length })),
  };
}

// --- Activity feed -------------------------------------------------------------

export type FeedEvent =
  | { kind: "pb-single"; at: number; username: string; ms: number; previousMs: number; solveId: string }
  | { kind: "first-sub"; at: number; username: string; seconds: number; ms: number; solveId: string }
  | { kind: "big-day"; at: number; username: string; count: number };

const BIG_DAY_SOLVES = 25;
const MILESTONES_S = [60, 30, 20, 15, 12, 10, 9, 8, 7, 6, 5];

/**
 * What a friend has done lately: single PBs, first sub-X solves, and unusually busy days. `solves` is the
 * friend's ordinary 3x3 history, oldest first; only events inside the last `days` days are returned,
 * but PBs are judged against everything before them.
 */
export function buildFeed(username: string, solves: readonly Solve[], now: number, days = 14): FeedEvent[] {
  const since = now - days * DAY_MS;
  const events: FeedEvent[] = [];
  let best = Infinity;
  const reached = new Set<number>();
  for (const s of solves) {
    const ms = solveFinalMs(s);
    if (ms === null) continue;
    if (ms < best) {
      if (Number.isFinite(best) && s.date >= since) events.push({ kind: "pb-single", at: s.date, username, ms, previousMs: best, solveId: s.id });
      best = ms;
    }
    for (const sec of MILESTONES_S) {
      if (ms < sec * 1000 && !reached.has(sec)) {
        reached.add(sec);
        if (s.date >= since) events.push({ kind: "first-sub", at: s.date, username, seconds: sec, ms, solveId: s.id });
      }
    }
  }
  // A solve that is both a PB and a first sub-X is told once, as the milestone (the more specific of the two).
  const milestoneSolves = new Set(events.flatMap((e) => (e.kind === "first-sub" ? [e.solveId] : [])));
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === "pb-single" && milestoneSolves.has(e.solveId)) events.splice(i, 1);
  }
  const perDay = new Map<number, number>();
  for (const s of solves) if (s.date >= since) perDay.set(dayKey(s.date), (perDay.get(dayKey(s.date)) ?? 0) + 1);
  for (const [day, count] of perDay) if (count >= BIG_DAY_SOLVES) events.push({ kind: "big-day", at: day + DAY_MS - 1, username, count });
  return events.sort((a, b) => b.at - a.at);
}

// --- Head to head -------------------------------------------------------------

export interface CompareRow {
  label: string;
  you: number | null;
  them: number | null;
  /** Lower is better for times; higher is better for counts. */
  better: "lower" | "higher";
  kind: "time" | "count";
}

export function winner(row: CompareRow): "you" | "them" | "tie" | null {
  const { you, them } = row;
  if (you === null && them === null) return null;
  if (you === null) return "them";
  if (them === null) return "you";
  if (you === them) return "tie";
  const youLower = you < them;
  return (row.better === "lower" ? youLower : !youLower) ? "you" : "them";
}

export function compareRows(mine: FriendSummary, theirs: FriendSummary): CompareRow[] {
  const t = (label: string, you: number | null, them: number | null): CompareRow => ({ label, you, them, better: "lower", kind: "time" });
  const c = (label: string, you: number, them: number): CompareRow => ({ label, you, them, better: "higher", kind: "count" });
  const a = mine.stats;
  const b = theirs.stats;
  return [
    t("Best single", a.best, b.best),
    t("Best ao5", a.bestAo5, b.bestAo5),
    t("Best ao12", a.bestAo12, b.bestAo12),
    t("Current ao5", a.ao5, b.ao5),
    t("Current ao12", a.ao12, b.ao12),
    t("Current ao50", a.ao50, b.ao50),
    t("Current ao100", a.ao100, b.ao100),
    t("Mean", a.mean, b.mean),
    c("Total solves", mine.total, theirs.total),
    c("Solves this week", mine.last7Days, theirs.last7Days),
    c("Day streak", mine.streakDays, theirs.streakDays),
  ];
}

// --- Leaderboard --------------------------------------------------------------

export type LeaderboardMetric = "single" | "ao5" | "ao12" | "solves";

export interface LeaderboardEntry {
  userId: string;
  username: string;
  value: number;
  isYou: boolean;
}

/** Friends plus you ranked on one metric, best first; accounts with no value for it are left out. */
export function buildLeaderboard(you: Friend | null, friends: readonly Friend[], metric: LeaderboardMetric): LeaderboardEntry[] {
  const pick = (f: Friend): number | null =>
    metric === "single" ? f.bestSingleMs : metric === "ao5" ? f.bestAo5Ms : metric === "ao12" ? f.bestAo12Ms : f.totalSolves > 0 ? f.totalSolves : null;
  const entries: LeaderboardEntry[] = [];
  for (const f of you ? [you, ...friends] : friends) {
    const value = pick(f);
    if (value !== null) entries.push({ userId: f.userId, username: f.username, value, isYou: you !== null && f.userId === you.userId });
  }
  return entries.sort((x, y) => (metric === "solves" ? y.value - x.value : x.value - y.value));
}
