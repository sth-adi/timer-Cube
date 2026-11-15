"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Loader2, Trophy, UserPlus, Users, Activity } from "lucide-react";
import { useAuthStore } from "@/lib/store/authStore";
import { useSessionStore } from "@/lib/store/sessionStore";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { displayUsername } from "@/lib/auth/username";
import {
  fetchFollowerCount,
  fetchFollowing,
  fetchFriendHistory,
  fetchMyVisibility,
  followByUsername,
  setMyVisibility,
  type Friend,
} from "@/lib/social/friends";
import { buildFeed, buildLeaderboard, summarize, threeByThreeSolves, type FeedEvent, type LeaderboardMetric } from "@/lib/social/friendStats";
import { formatRelativeTime } from "@/lib/utils/relativeTime";
import { formatTime } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import { useNow } from "@/hooks/useNow";
import { FriendProfile } from "./FriendProfile";

type Tab = "feed" | "friends" | "leaderboard";
const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "feed", label: "Feed", icon: Activity },
  { id: "friends", label: "Friends", icon: Users },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
];

const FOLLOW_ERRORS: Record<string, string> = {
  "not-found": "No account with that username has synced yet.",
  self: "That's you.",
  error: "Couldn't follow just now. Check your connection and try again.",
  "no-client": "Cloud sync isn't set up on this build.",
};

function eventText(e: FeedEvent): string {
  switch (e.kind) {
    case "pb-single":
      return `new single PB ${formatTime(e.ms)} (was ${formatTime(e.previousMs)})`;
    case "first-sub":
      return `first sub-${e.seconds}: ${formatTime(e.ms)}`;
    case "big-day":
      return `${e.count} solves in one day`;
  }
}

/** The Friends page: follow people by username, see what they have been up to, and open any of them in full. */
export function FriendsShell() {
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.ready);
  const sessions = useSessionStore((s) => s.sessions);
  const allSolves = useSessionStore((s) => s.allSolves);
  const now = useNow();

  const [tab, setTab] = useState<Tab>("feed");
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [followers, setFollowers] = useState(0);
  const [visible, setVisible] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedEvent[] | "loading">("loading");
  const [metric, setMetric] = useState<LeaderboardMetric>("single");

  const userId = user?.id ?? null;
  const username = user ? displayUsername(user) : "";

  const reload = useCallback(async () => {
    if (!userId) return;
    const [list, count, vis] = await Promise.all([fetchFollowing(userId), fetchFollowerCount(userId), fetchMyVisibility(userId)]);
    setFriends(list);
    setFollowers(count);
    setVisible(vis);
  }, [userId]);

  useEffect(() => {
    // Initial load of server data into state; the setters run after the awaits inside `reload`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  // The feed: every friend who is sharing, newest events first.
  useEffect(() => {
    if (!friends) return;
    let cancelled = false;
    void (async () => {
      const sharing = friends.filter((f) => f.visible);
      const lists = await Promise.all(
        sharing.map(async (f) => {
          const h = await fetchFriendHistory(f.userId);
          return h ? buildFeed(f.username, threeByThreeSolves(h), Date.now()) : [];
        }),
      );
      if (!cancelled) setFeed(lists.flat().sort((a, b) => b.at - a.at).slice(0, 60));
    })();
    return () => {
      cancelled = true;
    };
  }, [friends]);

  const mine = useMemo(() => summarize(threeByThreeSolves({ sessions, solves: allSolves }), now), [sessions, allSolves, now]);
  const board = useMemo(() => {
    const you: Friend | null = userId
      ? { userId, username: username || "you", visible: true, bestSingleMs: mine.stats.best, bestAo5Ms: mine.stats.bestAo5, bestAo12Ms: mine.stats.bestAo12, totalSolves: mine.total }
      : null;
    return buildLeaderboard(you, friends ?? [], metric);
  }, [userId, username, mine, friends, metric]);

  if (!isSupabaseConfigured()) return <p className="card rounded-xl p-5 text-sm text-muted">Friends need cloud sync, which isn&apos;t set up on this build.</p>;
  if (!ready) return null;
  if (!user) {
    return (
      <div className="card rounded-xl p-5">
        <p className="text-sm font-semibold">Sign in to use Friends</p>
        <p className="mt-1 text-xs text-muted">Open Settings → Account on the timer, sign in, then come back here.</p>
      </div>
    );
  }

  const friend = friends?.find((f) => f.userId === selected) ?? null;
  if (friend) {
    return (
      <FriendProfile
        me={user.id}
        friend={friend}
        onBack={() => setSelected(null)}
        onUnfollowed={() => {
          setSelected(null);
          void reload();
        }}
      />
    );
  }

  const onFollow = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || adding) return;
    setAdding(true);
    setAddError(null);
    const res = await followByUsername(user.id, name);
    setAdding(false);
    if (!res.ok) {
      setAddError(FOLLOW_ERRORS[res.reason]);
      return;
    }
    setName("");
    await reload();
    setSelected(res.value.userId);
  };

  const onToggleVisible = async () => {
    if (visible === null) return;
    const next = !visible;
    setVisible(next);
    const ok = await setMyVisibility(user.id, username, next);
    if (!ok) setVisible(!next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="card flex flex-col gap-2 rounded-xl p-4">
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-0.5" checked={visible === true} disabled={visible === null} onChange={onToggleVisible} />
          <span>
            <span className="text-sm font-semibold">Let followers see my solves</span>
            <span className="mt-0.5 block text-xs text-muted">
              Anyone who follows @{username} can then see your 3x3 solves, stats and reconstructions. Off by default; turn it off any time.{" "}
              {followers > 0 ? `${followers} ${followers === 1 ? "person follows" : "people follow"} you.` : "Nobody follows you yet."}
            </span>
          </span>
        </label>
      </div>

      <form onSubmit={onFollow} className="flex gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Follow someone by username"
          aria-label="Username to follow"
          autoCapitalize="none"
          autoCorrect="off"
          className="min-w-0 flex-1 rounded-md border border-border bg-bg-panel-2 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={adding || !name.trim()}
          className="hit flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg disabled:opacity-50"
        >
          {adding ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />} Follow
        </button>
      </form>
      {addError && (
        <p role="alert" className="px-1 text-xs text-danger">
          {addError}
        </p>
      )}

      <div role="tablist" aria-label="Friends sections" className="flex gap-1.5 px-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "hit-y flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              tab === id ? "bg-accent-soft text-accent" : "bg-bg-panel-2 text-muted hover:text-foreground",
            )}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {friends === null && (
        <p className="flex items-center gap-2 px-1 text-xs text-muted">
          <Loader2 size={13} className="animate-spin" /> Loading…
        </p>
      )}

      {friends !== null && friends.length === 0 && tab !== "leaderboard" && (
        <p className="card rounded-xl p-5 text-sm text-muted">You aren&apos;t following anyone yet. Type a username above to start.</p>
      )}

      {tab === "friends" && friends && friends.length > 0 && (
        <ul className="card divide-y divide-border rounded-xl">
          {friends.map((f) => (
            <li key={f.userId}>
              <button type="button" onClick={() => setSelected(f.userId)} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-bg-panel-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">@{f.username}</span>
                  <span className="tabular-timer text-[11px] text-muted-2">
                    {f.bestSingleMs !== null ? `best ${formatTime(f.bestSingleMs)} · ` : ""}
                    {f.totalSolves} solves
                  </span>
                </span>
                <span className="shrink-0 text-[11px] text-muted-2">{f.visible ? "sharing" : "not sharing"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === "feed" && friends && friends.length > 0 && (
        <>
          {feed === "loading" && (
            <p className="flex items-center gap-2 px-1 text-xs text-muted">
              <Loader2 size={13} className="animate-spin" /> Loading what your friends have been doing…
            </p>
          )}
          {feed !== "loading" && feed.length === 0 && (
            <p className="card rounded-xl p-5 text-sm text-muted">
              Nothing new in the last two weeks. Friends only appear here once they&apos;ve turned on sharing ({friends.filter((f) => f.visible).length} of {friends.length} have).
            </p>
          )}
          {feed !== "loading" && feed.length > 0 && (
            <ul className="card divide-y divide-border rounded-xl">
              {feed.map((e, i) => {
                const f = friends.find((x) => x.username === e.username);
                return (
                  <li key={`${e.kind}-${e.at}-${i}`}>
                    <button type="button" onClick={() => f && setSelected(f.userId)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-bg-panel-2">
                      <span className="text-sm">
                        <span className="font-semibold">@{e.username}</span> <span className="text-muted">{eventText(e)}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-2">{formatRelativeTime(e.at, now)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {tab === "leaderboard" && (
        <>
          <div className="flex flex-wrap gap-1.5 px-1">
            {(
              [
                ["single", "Best single"],
                ["ao5", "Best ao5"],
                ["ao12", "Best ao12"],
                ["solves", "Most solves"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={metric === id}
                onClick={() => setMetric(id)}
                className={cn("hit-y rounded-md px-2.5 py-1 text-[11px] font-medium", metric === id ? "bg-accent-soft text-accent" : "bg-bg-panel-2 text-muted hover:text-foreground")}
              >
                {label}
              </button>
            ))}
          </div>
          <ol className="card divide-y divide-border rounded-xl">
            {board.map((r, i) => (
              <li key={r.userId} className={cn("flex items-center justify-between gap-3 px-3 py-2.5 text-sm", r.isYou && "bg-accent-soft/40")}>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="w-5 shrink-0 text-right text-xs text-muted-2">{i + 1}</span>
                  <span className="truncate font-semibold">
                    @{r.username}
                    {r.isYou ? " (you)" : ""}
                  </span>
                </span>
                <span className="tabular-timer font-semibold">{metric === "solves" ? r.value : formatTime(r.value)}</span>
              </li>
            ))}
            {board.length === 0 && <li className="px-3 py-4 text-xs text-muted">No results yet.</li>}
          </ol>
        </>
      )}
    </div>
  );
}
