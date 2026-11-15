import { describe, expect, it } from "vitest";
import { RACE_DNF_MS, asPenalty, asRacePhase, effectiveRaceMs, isRaceDnf, raceTimeLabel, raceVerdict } from "./racePenalty";

const fmt = (ms: number) => (ms / 1000).toFixed(2);

describe("effectiveRaceMs", () => {
  it("adds two seconds for +2, and turns a DNF into a time nothing beats", () => {
    expect(effectiveRaceMs(10000, "none")).toBe(10000);
    expect(effectiveRaceMs(10000, "plus2")).toBe(12000);
    expect(isRaceDnf(effectiveRaceMs(10000, "dnf"))).toBe(true);
    expect(isRaceDnf(effectiveRaceMs(10000, "plus2"))).toBe(false);
  });
});

describe("raceVerdict", () => {
  it("a +2 can lose a close race", () => {
    // 9.0 raw with a +2 (11.0) against a clean 10.5
    expect(raceVerdict(effectiveRaceMs(9000, "plus2"), 10500)).toEqual({ result: "lost", byMs: 500 });
  });

  it("a DNF loses to any finish, with no margin", () => {
    expect(raceVerdict(RACE_DNF_MS, 40000)).toEqual({ result: "lost", byMs: null });
    expect(raceVerdict(40000, RACE_DNF_MS)).toEqual({ result: "won", byMs: null });
  });

  it("two DNFs tie, and equal times tie", () => {
    expect(raceVerdict(RACE_DNF_MS, RACE_DNF_MS).result).toBe("tied");
    expect(raceVerdict(9000, 9000)).toEqual({ result: "tied", byMs: 0 });
  });
});

describe("raceTimeLabel", () => {
  it("marks a +2 and spells out a DNF", () => {
    expect(raceTimeLabel(12000, "plus2", fmt)).toBe("12.00+");
    expect(raceTimeLabel(RACE_DNF_MS, "dnf", fmt)).toBe("DNF");
    expect(raceTimeLabel(9000, "none", fmt)).toBe("9.00");
  });
});

describe("peer input", () => {
  it("only known phases and penalties get through", () => {
    expect(asRacePhase("inspecting")).toBe("inspecting");
    expect(asRacePhase("hacking")).toBeNull();
    expect(asRacePhase(3)).toBeNull();
    expect(asPenalty("plus2")).toBe("plus2");
    expect(asPenalty("whatever")).toBe("none");
  });
});
