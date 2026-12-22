"use client";

import { useEffect } from "react";

/** Puts the step being solved (0 cross to 3 PLL) on the root element for the live background wash, and takes it off when nothing is running. */
export function useSolveStep(step: number | null): void {
  useEffect(() => {
    if (step === null) return undefined;
    const root = document.documentElement;
    root.dataset.solveStep = String(step);
    return () => {
      delete root.dataset.solveStep;
    };
  }, [step]);
}
