import { getSupabaseClient } from "@/lib/supabase/client";
import { withTimeout } from "@/lib/supabase/withTimeout";
import { readGyroStream } from "./shareSolve";
import type { GyroStreamData } from "@/lib/gyro/solveGyro";
import type { Session, Solve } from "@/types";

/**
 * Friends = one-way follows (migration 20261115000000_friends.sql). Following needs no approval; what
 * a follower can actually read is decided by the followee's `visible_to_followers` switch, enforced by
 * row-level security — nothing here is trusted to hide data.
 */

export interface Friend {
  userId: string;
  username: string;
  /** The followee's switch: when false the profile shows only the public stats row. */
  visible: boolean;
  bestSingleMs: number | null;
  bestAo5Ms: number | null;
  bestAo12Ms: number | null;
  totalSolves: number;
}

export type FriendResult<T> = { ok: true; value: T } | { ok: false; reason: "no-client" | "not-found" | "self" | "error" };

interface StatsRow {
  user_id: string;
  username: string;
  visible_to_followers: boolean | null;
  best_single_ms: number | null;
  best_ao5_ms: number | null;
  best_ao12_ms: number | null;
  total_solves: number | null;
}

const STATS_COLUMNS = "user_id, username, visible_to_followers, best_single_ms, best_ao5_ms, best_ao12_ms, total_solves";

function rowToFriend(r: StatsRow): Friend {
  return {
    userId: r.user_id,
    username: r.username,
    visible: r.visible_to_followers === true,
    bestSingleMs: r.best_single_ms,
    bestAo5Ms: r.best_ao5_ms,
    bestAo12Ms: r.best_ao12_ms,
    totalSolves: r.total_solves ?? 0,
  };
}

/** Everyone the signed-in account follows, newest follow first. Empty on any failure. */
export async function fetchFollowing(userId: string): Promise<Friend[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  try {
    const follows = await withTimeout(supabase.from("follows").select("followee_id, created_at").eq("follower_id", userId).order("created_at", { ascending: false }));
    if (follows.error || !follows.data?.length) return [];
    const ids = follows.data.map((f) => f.followee_id as string);
    const stats = await withTimeout(supabase.from("public_stats").select(STATS_COLUMNS).in("user_id", ids));
    if (stats.error || !stats.data) return [];
    const byId = new Map((stats.data as StatsRow[]).map((r) => [r.user_id, rowToFriend(r)]));
    return ids.flatMap((id) => {
      const f = byId.get(id);
      return f ? [f] : [];
    });
  } catch {
    return [];
  }
}

/** How many accounts follow this one. 0 on any failure. */
export async function fetchFollowerCount(userId: string): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  try {
    const { count } = await withTimeout(supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", userId));
    return count ?? 0;
  } catch {
    return 0;
  }
}

/** Follows the account with this username. */
export async function followByUsername(myId: string, username: string): Promise<FriendResult<Friend>> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, reason: "no-client" };
  try {
    const found = await withTimeout(supabase.from("public_stats").select(STATS_COLUMNS).ilike("username", username.trim()).maybeSingle());
    if (found.error) return { ok: false, reason: "error" };
    if (!found.data) return { ok: false, reason: "not-found" };
    const friend = rowToFriend(found.data as StatsRow);
    if (friend.userId === myId) return { ok: false, reason: "self" };
    const { error } = await withTimeout(supabase.from("follows").upsert({ follower_id: myId, followee_id: friend.userId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true }));
    if (error) return { ok: false, reason: "error" };
    return { ok: true, value: friend };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function unfollow(myId: string, friendId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const { error } = await withTimeout(supabase.from("follows").delete().eq("follower_id", myId).eq("followee_id", friendId));
    return !error;
  } catch {
    return false;
  }
}

/** This account's own switch. null when it can't be read (no row yet counts as off). */
export async function fetchMyVisibility(userId: string): Promise<boolean | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data, error } = await withTimeout(supabase.from("public_stats").select("visible_to_followers").eq("user_id", userId).maybeSingle());
    if (error) return null;
    return data?.visible_to_followers === true;
  } catch {
    return null;
  }
}

/** Turns "followers can see my solves" on or off. Creates the public_stats row if a first sync hasn't yet. */
export async function setMyVisibility(userId: string, username: string, visible: boolean): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  try {
    const updated = await withTimeout(supabase.from("public_stats").update({ visible_to_followers: visible }).eq("user_id", userId).select("user_id"));
    if (updated.error) return false;
    if (updated.data && updated.data.length > 0) return true;
    const { error } = await withTimeout(supabase.from("public_stats").insert({ user_id: userId, username, visible_to_followers: visible }));
    return !error;
  } catch {
    return false;
  }
}

// --- A friend's solves --------------------------------------------------------

interface LightSolveRow {
  id: string;
  session_id: string;
  time_ms: number;
  penalty: string;
  scramble: string;
  date: number;
  comment: string | null;
  splits: number[] | null;
  event: string | null;
  reconstruction: string | null;
  cross_ms: number | null;
  cube: Solve["cube"] | null;
}

/** Everything but the per-move and gyro streams (the bulk of a smart-cube row) — fetched per solve on open. */
const LIGHT_COLUMNS = "id, session_id, time_ms, penalty, scramble, date, comment, splits, event, reconstruction, cross_ms, cube";

function lightRowToSolve(r: LightSolveRow): Solve {
  return {
    id: r.id,
    sessionId: r.session_id,
    timeMs: r.time_ms,
    penalty: r.penalty as Solve["penalty"],
    scramble: r.scramble,
    date: r.date,
    ...(r.comment ? { comment: r.comment } : {}),
    ...(r.splits ? { splits: r.splits } : {}),
    ...(r.event ? { event: r.event as Solve["event"] } : {}),
    ...(r.reconstruction ? { reconstruction: r.reconstruction } : {}),
    ...(r.cross_ms !== null ? { crossMs: r.cross_ms } : {}),
    ...(r.cube ? { cube: r.cube } : {}),
  };
}

export interface FriendHistory {
  sessions: Session[];
  /** Oldest first. */
  solves: Solve[];
}

/**
 * A friend's sessions and solves (light columns), or null when unreadable — which is also what a friend
 * with the switch off looks like, since row-level security simply returns no rows.
 */
export async function fetchFriendHistory(friendId: string): Promise<FriendHistory | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const sessionRes = await withTimeout(supabase.from("sessions").select("id, name, event, created_at, order").eq("user_id", friendId));
    if (sessionRes.error) return null;
    const sessions: Session[] = (sessionRes.data ?? []).map((r) => ({
      id: r.id as string,
      name: r.name as string,
      event: r.event as Session["event"],
      createdAt: r.created_at as number,
      order: r.order as number,
    }));
    const solves: Solve[] = [];
    let lastId: string | null = null;
    // Pages continue after the last id (not an offset), and stay small enough to finish over a phone connection.
    for (;;) {
      let q = supabase.from("solves").select(LIGHT_COLUMNS).eq("user_id", friendId);
      if (lastId !== null) q = q.gt("id", lastId);
      const res = await withTimeout(q.order("id").limit(500), 30_000);
      if (res.error) return null;
      const rows = (res.data ?? []) as unknown as LightSolveRow[];
      for (const r of rows) solves.push(lightRowToSolve(r));
      if (rows.length < 500) break;
      lastId = rows[rows.length - 1].id;
    }
    solves.sort((a, b) => a.date - b.date || (a.id < b.id ? -1 : 1));
    return { sessions, solves };
  } catch {
    return null;
  }
}

export interface FriendSolveDetail {
  solve: Solve;
  moveTimestamps: number[] | null;
  gyroStream: GyroStreamData | null;
}

/** One friend solve in full — with the move timings and gyro stream the replay needs. */
export async function fetchFriendSolveDetail(friendId: string, solveId: string): Promise<FriendSolveDetail | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data, error } = await withTimeout(
      supabase.from("solves").select(`${LIGHT_COLUMNS}, move_timestamps, gyro_stream`).eq("user_id", friendId).eq("id", solveId).maybeSingle(),
      30_000,
    );
    if (error || !data) return null;
    const row = data as unknown as LightSolveRow & { move_timestamps: number[] | null; gyro_stream: unknown };
    const stamps = Array.isArray(row.move_timestamps) && row.move_timestamps.every((n) => typeof n === "number") ? row.move_timestamps : null;
    return { solve: lightRowToSolve(row), moveTimestamps: stamps, gyroStream: readGyroStream(row.gyro_stream) };
  } catch {
    return null;
  }
}
