"use client";

import Link from "next/link";
import { Timer as TimerIcon } from "lucide-react";
import { AppBootstrap } from "@/components/AppBootstrap";
import { AppBackground } from "@/components/chrome/AppBackground";
import { RaceHub } from "@/components/trainer/RaceHub";

/**
 * Racing, as its own section: 1v1 over a direct connection or a room for more. Each racer scrambles
 * (turn by turn on a smart cube), inspects and starts on their own, and can watch the other's cube
 * live in 3D; a full recap with splits follows. See components/race/.
 */
export default function RacePage() {
  return (
    <>
      <AppBootstrap />
      <AppBackground />
      <div className="flex flex-col items-center gap-4 px-4 py-6">
        <Link href="/" className="hit-y flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <TimerIcon size={16} strokeWidth={1.75} className="text-accent" />
          Cube
        </Link>
        <h1 className="text-balance text-xl font-semibold leading-tight tracking-[-0.02em] text-foreground">Race</h1>
        <RaceHub />
      </div>
    </>
  );
}
