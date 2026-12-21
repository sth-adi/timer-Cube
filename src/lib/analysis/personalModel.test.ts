import { describe, expect, it } from "vitest";
import { newCube } from "@/lib/cube-engine/engine";
import type { CFOPSolution } from "@/lib/solvers/cfop";
import type { Solve } from "@/types";
import SOLUTIONS from "./__fixtures__/personalModelSolutions.json";
import { predictSolve, trainPersonalModel } from "./personalModel";

const SCRAMBLES = [
  "D2 F' U2 L2 F U2 R2 B' L2 F' R' D B U R2 B L' U' F2 R",
  "R2 U' B2 D' L2 D2 R2 U' F2 U L' B' R D F' U2 B R U2 F'",
  "F U2 L2 B2 U' R2 D L2 D' F2 R' B' L D' R U2 F R2 B' D",
  "B' U2 R2 F2 D' L2 U' B2 R2 D' F' U' R B2 L' D2 F R' U2 B",
  "L2 D' R2 F2 U B2 D2 R2 U' R' F D U' B' R D L' B2 F'",
  "U2 F2 R' D2 L' U2 B2 D2 R F2 U B' L2 D F' R B' U2 F",
  "R' U' F2 D2 R2 B2 U' L2 D' F2 B' R' D' L B' F U2 R' D2",
  "D F2 U' R2 B2 D' F2 U2 L2 D B' R' F' U' L D' R2 B U",
  "F' L2 D2 B2 R2 U' L2 B2 D' R2 B' L' D' U2 R F2 L B' R",
  "U' B2 D2 F2 L2 U' R2 D L2 U2 F' D' B' L U' R' D' L' B2",
];

/** A solve whose turns come at a known rhythm: pause before each stretch, steady gap inside it. */
/** CFOP solutions of the scrambles above, saved from the real solver so this test needn't run it (about a minute). */
const solved = (sc: string) => (SOLUTIONS as Record<string, unknown>)[sc] as CFOPSolution;

function synthetic(scramble: string, i: number, pause = 420, gap = 140): Solve {
  const sol = solved(scramble);
  const parts = [sol.cross, ...[0, 1, 2, 3].map((k) => sol.f2l[k]?.moves ?? []), sol.oll, sol.pll];
  const moves: string[] = [];
  const times: number[] = [];
  let t = 0;
  for (const part of parts) {
    part.forEach((m, j) => {
      t += j === 0 ? pause : gap;
      moves.push(m);
      times.push(t);
    });
  }
  return { id: `s${i}`, scramble, timeMs: t, penalty: null, date: i, reconstruction: moves.join(" "), moveTimestamps: times } as unknown as Solve;
}

describe("personal solver model", () => {
  const solves = SCRAMBLES.slice(0, 9).map((s, i) => synthetic(s, i));

  it("needs enough solves before it will predict", () => {
    expect(trainPersonalModel(solves.slice(0, 3))).toBeNull();
    expect(trainPersonalModel(solves)).not.toBeNull();
  });

  it("learns the rhythm it was shown and replays a solve that really solves the scramble", () => {
    const model = trainPersonalModel(solves)!;
    expect(Math.abs(model.typical[5].gapMs - 140)).toBeLessThan(25);
    const p = predictSolve(model, SCRAMBLES[9], solved(SCRAMBLES[9]))!;
    expect(p).not.toBeNull();
    const c = newCube();
    c.move(SCRAMBLES[9]);
    c.move(p.ghost.moves.join(" "));
    expect(c.isSolved()).toBe(true);
    for (let i = 1; i < p.ghost.timesMs.length; i++) expect(p.ghost.timesMs[i]).toBeGreaterThan(p.ghost.timesMs[i - 1]);
    expect(p.splitsMs).toHaveLength(7);
    expect(p.totalMs).toBe(p.ghost.timesMs[p.ghost.timesMs.length - 1]);
    const expected = solves[0].timeMs;
    expect(p.totalMs).toBeGreaterThan(expected * 0.5);
    expect(p.totalMs).toBeLessThan(expected * 1.6);
  });

  it("a good day is never slower than a typical one", () => {
    const mixed = [...solves, ...SCRAMBLES.slice(0, 5).map((s, i) => synthetic(s, 20 + i, 300, 100))];
    const model = trainPersonalModel(mixed)!;
    const typical = predictSolve(model, SCRAMBLES[9], solved(SCRAMBLES[9]), "typical")!;
    const good = predictSolve(model, SCRAMBLES[9], solved(SCRAMBLES[9]), "good")!;
    expect(good.totalMs).toBeLessThanOrEqual(typical.totalMs);
  });
});
