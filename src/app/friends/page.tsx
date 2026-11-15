"use client";

import Link from "next/link";
import { Timer as TimerIcon } from "lucide-react";
import { AppBootstrap } from "@/components/AppBootstrap";
import { AppBackground } from "@/components/chrome/AppBackground";
import { FriendsShell } from "@/components/friends/FriendsShell";

/** Follow other cubers, and see their stats, solves, reconstructions and activity (see lib/social/friends.ts). */
export default function FriendsPage() {
  return (
    <>
      <AppBootstrap />
      <AppBackground />
      <div className="flex flex-col items-center gap-4 px-4 py-6">
        <Link href="/" className="hit-y flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <TimerIcon size={16} strokeWidth={1.75} className="text-accent" />
          Cube
        </Link>
        <div className="flex w-full max-w-2xl flex-col gap-3 pb-8">
          <h1 className="px-1 text-balance text-xl font-semibold leading-tight tracking-[-0.02em] text-foreground">Friends</h1>
          <FriendsShell />
        </div>
      </div>
    </>
  );
}
