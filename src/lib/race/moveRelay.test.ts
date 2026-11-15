import { describe, expect, it } from "vitest";
import { applyRemoteMove, firstChangedIndex, type RelayedMove } from "./moveRelay";

const m = (token: string, t: number): RelayedMove => ({ token, timeStampMs: t });

/** What the sender does: after each change, send everything from the first difference on. */
function relay(sent: RelayedMove[], current: RelayedMove[]): { index: number; move: RelayedMove }[] {
  const out: { index: number; move: RelayedMove }[] = [];
  for (let i = firstChangedIndex(sent, current); i < current.length; i++) out.push({ index: i, move: current[i] });
  return out;
}

describe("firstChangedIndex", () => {
  it("is where the lists part ways, or the old length when only more were added", () => {
    expect(firstChangedIndex([m("R", 1)], [m("R", 1), m("U", 2)])).toBe(1);
    expect(firstChangedIndex([m("R", 1), m("U", 2)], [m("R", 1), m("U2", 3)])).toBe(1);
    expect(firstChangedIndex([], [])).toBe(0);
  });
});

describe("keeping the watcher in step", () => {
  it("a double turn that replaces the last move reaches the watcher as the double turn", () => {
    // R, then R again 100ms later: the store replaces R with R2 and the length does not change.
    const steps: RelayedMove[][] = [[m("R", 1000)], [m("R2", 1100)], [m("R2", 1100), m("U", 1500)]];
    let sent: RelayedMove[] = [];
    let watcher: RelayedMove[] = [];
    for (const current of steps) {
      for (const { index, move } of relay(sent, current)) watcher = applyRemoteMove(watcher, index, move.token, move.timeStampMs);
      sent = current;
    }
    expect(watcher.map((x) => x.token)).toEqual(["R2", "U"]);
  });

  it("the old append-only approach would have got this wrong", () => {
    let watcher: RelayedMove[] = [];
    watcher = applyRemoteMove(watcher, undefined, "R", 1000); // first R
    // R2 replaced R (same length), so nothing new was sent; U arrives next.
    watcher = applyRemoteMove(watcher, undefined, "U", 1500);
    expect(watcher.map((x) => x.token)).toEqual(["R", "U"]); // wrong: the cube did R2 U
  });

  it("a move for an earlier position drops what came after it", () => {
    const watcher = applyRemoteMove([m("R", 1), m("U", 2), m("F", 3)], 1, "U2", 4);
    expect(watcher.map((x) => x.token)).toEqual(["R", "U2"]);
  });
});

describe("hostile input", () => {
  const list = [m("R", 1)];
  it("ignores bad tokens, bad timestamps and out-of-range positions", () => {
    expect(applyRemoteMove(list, 1, "Q", 2)).toBe(list);
    expect(applyRemoteMove(list, 1, "R U", 2)).toBe(list);
    expect(applyRemoteMove(list, 1, "U", Number.NaN)).toBe(list);
    expect(applyRemoteMove(list, 5, "U", 2)).toBe(list);
    expect(applyRemoteMove(list, -1, "U", 2)).toBe(list);
    expect(applyRemoteMove(list, 0.5, "U", 2)).toBe(list);
    expect(applyRemoteMove(list, "1", "U", 2)).toBe(list);
  });
});
