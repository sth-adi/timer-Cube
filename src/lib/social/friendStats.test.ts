import { describe, expect, it } from "vitest";
import { buildFeed, buildLeaderboard, compareRows, summarize, threeByThreeSolves, winner } from "./friendStats";
import type { Friend } from "./friends";
import type { Session, Solve } from "@/types";

const NOW = new Date(2026, 10, 15, 12, 0, 0).getTime();
const DAY = 86_400_000;

function solve(id: string, ms: number, daysAgo: number, extra: Partial<Solve> = {}): Solve {
  return { id, sessionId: "s1", timeMs: ms, penalty: "none", scramble: "R U", date: NOW - daysAgo * DAY, ...extra };
}

function friend(id: string, over: Partial<Friend> = {}): Friend {
  return { userId: id, username: id, visible: true, bestSingleMs: null, bestAo5Ms: null, bestAo12Ms: null, totalSolves: 0, ...over };
}

describe("threeByThreeSolves", () => {
  it("keeps ordinary solves from 3x3 sessions only", () => {
    const sessions: Session[] = [
      { id: "s1", name: "Main", event: "333", createdAt: 0, order: 0 },
      { id: "s2", name: "2x2", event: "222", createdAt: 0, order: 1 },
    ];
    const solves = [solve("a", 10000, 1), solve("b", 5000, 1, { sessionId: "s2" }), solve("c", 9000, 1, { event: "oh" })];
    expect(threeByThreeSolves({ sessions, solves }).map((s) => s.id)).toEqual(["a"]);
  });
});

describe("summarize", () => {
  it("counts today, the week and a day streak", () => {
    const solves = [solve("a", 12000, 3), solve("b", 11000, 2), solve("c", 10000, 1), solve("d", 9000, 0)];
    const s = summarize(solves, NOW);
    expect(s.total).toBe(4);
    expect(s.today).toBe(1);
    expect(s.last7Days).toBe(4);
    expect(s.streakDays).toBe(4);
    expect(s.stats.best).toBe(9000);
  });

  it("keeps a streak alive through yesterday, and ends it after a gap", () => {
    expect(summarize([solve("a", 1, 1), solve("b", 1, 2)], NOW).streakDays).toBe(2);
    expect(summarize([solve("a", 1, 3)], NOW).streakDays).toBe(0);
  });

  it("counts sub-X solves", () => {
    const s = summarize([solve("a", 9500, 0), solve("b", 14000, 0), solve("c", 70000, 0)], NOW);
    expect(s.subCounts.find((x) => x.seconds === 10)?.count).toBe(1);
    expect(s.subCounts.find((x) => x.seconds === 15)?.count).toBe(2);
  });
});

describe("buildFeed", () => {
  it("reports a recent single PB against what came before, not the first solve", () => {
    const solves = [solve("a", 12000, 30), solve("b", 11000, 5), solve("c", 13000, 4), solve("d", 10500, 1)];
    const feed = buildFeed("kai", solves, NOW);
    // 11000 is also the first sub-12, so it is told as that milestone, not as a plain PB.
    expect(feed.filter((e) => e.kind === "pb-single").map((e) => e.kind === "pb-single" && e.ms)).toEqual([10500]);
    expect(feed.some((e) => e.kind === "first-sub" && e.seconds === 12 && e.ms === 11000)).toBe(true);
  });

  it("never reports the first solve in the history as a PB", () => {
    expect(buildFeed("kai", [solve("a", 20000, 1)], NOW).some((e) => e.kind === "pb-single")).toBe(false);
  });

  it("ignores PBs older than the window but still judges later ones against them", () => {
    const solves = [solve("a", 9000, 60), solve("b", 9500, 1)];
    expect(buildFeed("kai", solves, NOW).some((e) => e.kind === "pb-single")).toBe(false);
  });

  it("reports the first sub-10 once", () => {
    const solves = [solve("a", 11000, 5), solve("b", 9800, 3), solve("c", 9700, 2)];
    const subs = buildFeed("kai", solves, NOW).filter((e) => e.kind === "first-sub" && e.seconds === 10);
    expect(subs).toHaveLength(1);
  });

  it("flags a big day", () => {
    const solves = Array.from({ length: 30 }, (_, i) => solve(`x${i}`, 12000 + i, 1));
    expect(buildFeed("kai", solves, NOW).some((e) => e.kind === "big-day" && e.count === 30)).toBe(true);
  });

  it("is newest first", () => {
    const solves = [solve("a", 12000, 9), solve("b", 11000, 6), solve("c", 10000, 2)];
    const at = buildFeed("kai", solves, NOW).map((e) => e.at);
    expect(at).toEqual([...at].sort((x, y) => y - x));
  });
});

describe("compareRows / winner", () => {
  it("lower time wins and higher count wins", () => {
    const you = summarize([solve("a", 10000, 0)], NOW);
    const them = summarize([solve("b", 11000, 0), solve("c", 12000, 1)], NOW);
    const rows = compareRows(you, them);
    expect(winner(rows.find((r) => r.label === "Best single")!)).toBe("you");
    expect(winner(rows.find((r) => r.label === "Total solves")!)).toBe("them");
  });

  it("a missing value loses, and two missing values are no result", () => {
    expect(winner({ label: "x", you: null, them: 5, better: "lower", kind: "time" })).toBe("them");
    expect(winner({ label: "x", you: null, them: null, better: "lower", kind: "time" })).toBeNull();
    expect(winner({ label: "x", you: 5, them: 5, better: "lower", kind: "time" })).toBe("tie");
  });
});

describe("buildLeaderboard", () => {
  it("ranks times fastest first, includes you, and drops accounts with no value", () => {
    const you = friend("me", { bestSingleMs: 9000 });
    const rows = buildLeaderboard(you, [friend("a", { bestSingleMs: 8000 }), friend("b", { bestSingleMs: 10000 }), friend("c")], "single");
    expect(rows.map((r) => r.username)).toEqual(["a", "me", "b"]);
    expect(rows.find((r) => r.username === "me")?.isYou).toBe(true);
  });

  it("ranks solve counts most first", () => {
    const rows = buildLeaderboard(null, [friend("a", { totalSolves: 10 }), friend("b", { totalSolves: 50 })], "solves");
    expect(rows.map((r) => r.username)).toEqual(["b", "a"]);
  });
});
