"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Settings, Timer as TimerIcon, Repeat, Wand2, ChevronDown, ChevronRight, Gamepad2, Users, Swords } from "lucide-react";
import { AppBootstrap } from "@/components/AppBootstrap";
import { SessionSwitcher } from "@/components/sessions/SessionSwitcher";
import { SolveList } from "@/components/sessions/SolveList";
import { StatsPanel } from "@/components/stats/StatsPanel";
import { InsightsPanel } from "@/components/stats/InsightsPanel";
import { PhaseSplitsCard } from "@/components/stats/PhaseSplitsCard";
import { CubeDnaCard } from "@/components/stats/CubeDnaCard";
import { BackupNudge } from "@/components/stats/BackupNudge";
import { CubeGarageCard } from "@/components/stats/CubeGarageCard";
import { TriggerHeatmapCard } from "@/components/stats/TriggerHeatmapCard";
import { ScrambleBar } from "@/components/scramble/ScrambleBar";
import { EventTagSelector } from "@/components/timer/EventTagSelector";
import { HintPanel } from "@/components/scramble/HintPanel";
import { TimerView } from "@/components/timer/TimerView";
import { SmartCubeTimer } from "@/components/timer/SmartCubeTimer";
import { TrainerHub } from "@/components/trainer/TrainerHub";
import { AnalyzerView } from "@/components/analysis/AnalyzerView";
import { OPEN_JUMP_EVENT } from "@/components/chrome/JumpPalette";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { PBToast } from "@/components/timer/PBToast";
import { AchievementToast } from "@/components/timer/AchievementToast";
import { BottomNav, type TabId } from "@/components/nav/BottomNav";
import { AppBackground } from "@/components/chrome/AppBackground";
import { SyncedSessionNotice } from "@/components/chrome/SyncedSessionNotice";
import { SaveErrorBanner } from "@/components/chrome/SaveErrorBanner";
import { ConnectionPill } from "@/components/chrome/ConnectionPill";
import { OnlinePresenceBadge } from "@/components/chrome/OnlinePresenceBadge";
import { ChallengeLinkBanner } from "@/components/scramble/ChallengeLinkBanner";
import { useSmartCubeStore } from "@/lib/store/smartCubeStore";
import { useAnalysisStore } from "@/lib/store/analysisStore";
import { useNavigationStore, type PendingTrainerNav } from "@/lib/store/navigationStore";
import { useSettingsStore, type TimerMode } from "@/lib/store/settingsStore";
import { isModalOpen } from "@/lib/store/modalBus";
import { getFxPhase } from "@/lib/fx/fxBus";
import "@/styles/turnstrip.css";
import { cn } from "@/lib/utils/cn";
import { usePresence, useTabMotion } from "@/components/motion";
import "@/styles/motion.css";

/**
 * The Timer tab's mode, remembered across launches in settingsStore. The
 * server can't know it, so hydration renders the keyboard timer (matching
 * the server's HTML) and the remembered mode takes over straight after —
 * reading the persisted store directly in render would make the two
 * disagree and React would throw the server's markup away.
 */
function useTimerMode(): TimerMode {
  return useSyncExternalStore(
    useSettingsStore.subscribe,
    () => (useSettingsStore.getState().timerMode === "smartcube" ? "smartcube" : "keyboard"),
    () => "keyboard",
  );
}

/** Left-to-right order of the in-page tabs, which decides which way a pane slides in. */
const PANE_ORDER = ["timer", "trainer", "analyze", "stats"] as const;
type PaneId = (typeof PANE_ORDER)[number];

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeInner />
    </Suspense>
  );
}

function HomeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Cross-page deep link: the solve list also lives on /solves, whose
  // "Analyze" click can't reach this component's own tab state directly (it
  // isn't mounted there yet) — it navigates here with `?jump=analyze`
  // instead, read straight into the initial tab below. A lazy initializer
  // runs once at mount, which is exactly when this component is freshly
  // mounted by that navigation, so it can't miss the request the way
  // subscribing to a store's requestSeq diff after the fact would.
  const [tab, setTab] = useState<TabId>(() => (searchParams.get("jump") === "analyze" ? "analyze" : "timer"));
  const [moreInsights, setMoreInsights] = useState(false);
  const timerMode = useTimerMode();
  // A finished smart-cube solve's recap is long; on a phone the scramble strip, event pills and mode toggle
  // above it would leave only a small pane to scroll it in, so they step aside until the recap is dismissed.
  const smartRecapOpen = useSmartCubeStore((s) => !s.armed && !s.recording && s.solvedAtMs !== null && s.startedAtMs !== null);
  // While a smart-cube solve runs, only the time and the cube stay: everything above them fades out but keeps its room.
  const smartLive = useSmartCubeStore((s) => s.recording) && timerMode === "smartcube" && tab === "timer";
  const setTimerMode = useSettingsStore((s) => s.setTimerMode);
  const [pendingTrainerNav, setPendingTrainerNav] = useState<PendingTrainerNav | null>(null);

  // Strips the one-shot `?jump=analyze` param once it's been consumed above,
  // so it doesn't linger in the URL or get re-read on a later render.
  useEffect(() => {
    if (searchParams.get("jump") === "analyze") router.replace("/", { scroll: false });
  }, [searchParams, router]);

  // "Analyze this solve" lives in the solve list, which has no way to change
  // tabs; it bumps a counter in the store instead and the shell follows. This
  // is a subscription to an external store rather than derived state, so it
  // belongs in a listener, not in the render path.
  useEffect(
    () =>
      useAnalysisStore.subscribe((state, prev) => {
        if (state.requestSeq !== prev.requestSeq) setTab("analyze");
      }),
    [],
  );

  // The daily practice plan card lives in the stats aside and asks to jump
  // to either the Trainer or Timer tab — see navigationStore for why this
  // goes through a store rather than a prop, same reasoning as the analyzer
  // subscription just above. A trainer-specific target also needs to reach
  // TrainerHub, which only mounts once `tab` becomes "trainer" and so can't
  // reliably catch the same store emission itself (it isn't mounted yet when
  // it fires) — passed down as a resolved, one-shot prop instead, and
  // TrainerHub tells us via onConsumedNav once it's acted on it so a later,
  // unrelated remount doesn't replay a stale request.
  useEffect(
    () =>
      useNavigationStore.subscribe((state, prev) => {
        if (state.requestSeq === prev.requestSeq || !state.target) return;
        if (state.target === "timer") {
          setTab("timer");
        } else {
          setTab("trainer");
          setPendingTrainerNav({ target: state.target, seq: state.requestSeq });
        }
      }),
    [],
  );

  const mainPaneActive = tab === "timer" || tab === "trainer" || tab === "analyze";

  // Short slide+fade when the visible screen changes. Timer <-> Stats swaps the main pane and the aside, which only
  // happens on phones (beside each other on desktop, where the main pane keeps showing the Timer), so that change
  // animates below the lg breakpoint only.
  const paneMotion = useTabMotion<PaneId>(tab === "solves" ? "timer" : tab, PANE_ORDER);
  const mobileOnlyMotion = (tab === "stats" && paneMotion.from === "timer") || (tab === "timer" && paneMotion.from === "stats");
  const asideMotion = useTabMotion<PaneId>(mainPaneActive ? "timer" : "stats", PANE_ORDER);
  const settingsSheet = usePresence(settingsOpen);

  // Global nav shortcuts: 1-5 jump straight to a tab, "?" toggles the
  // shortcuts reference in Settings — on top of the timer's own Space/Esc/
  // Delete handling (TimerView) and the 3D cube viewer's own arrow-key
  // rotation (CubeViewer), neither of which these keys touch. Ignored while
  // an attempt is in progress or another modal is open.
  useEffect(() => {
    const TAB_BY_DIGIT: Partial<Record<string, TabId>> = {
      "1": "timer",
      "2": "trainer",
      "3": "analyze",
      "4": "stats",
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const inField = !!target && (["INPUT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable);
      if (inField) return;
      // A live attempt owns the keyboard: navigating away would unmount the
      // timer (discarding a running solve) and "?" would open Settings over it.
      const phase = getFxPhase();
      if (phase === "holding" || phase === "ready" || phase === "inspecting" || phase === "running") return;
      // Another sheet is open: these keys are its business, not ours. Settings itself may still toggle shut with "?".
      if (isModalOpen() && !settingsOpen) return;

      if (e.key === "?") {
        e.preventDefault();
        setSettingsOpen((v) => !v);
        return;
      }
      if (settingsOpen) return;
      if (e.key === "5") {
        e.preventDefault();
        router.push("/solves");
        return;
      }
      if (e.key === "6") {
        e.preventDefault();
        router.push("/play");
        return;
      }
      const nextTab = TAB_BY_DIGIT[e.key];
      if (nextTab) {
        e.preventDefault();
        setTab(nextTab);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, router]);

  return (
    <>
      <AppBootstrap />
      <AppBackground />
      <div className="solve-wash" aria-hidden="true" />
      <PBToast />
      <AchievementToast />
      <div className="relative flex h-dvh flex-col overflow-hidden">
        <header className="solve-quiet flex shrink-0 items-center justify-between px-3 py-2" data-quiet={smartLive} inert={smartLive}>
          <SessionSwitcher />

          <div className="fx-pill hidden items-center gap-1 rounded-md bg-bg-panel-2 p-1 lg:flex">
            <button
              type="button"
              onClick={() => setTab("timer")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab !== "trainer" && tab !== "analyze" ? "bg-bg-elevated text-foreground shadow-sm" : "text-muted hover:text-foreground",
              )}
            >
              <TimerIcon size={13} /> Timer
            </button>
            <button
              type="button"
              onClick={() => setTab("trainer")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "trainer" ? "bg-bg-elevated text-foreground shadow-sm" : "text-muted hover:text-foreground",
              )}
            >
              <Repeat size={13} /> Trainer
            </button>
            <button
              type="button"
              onClick={() => setTab("analyze")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                tab === "analyze" ? "bg-bg-elevated text-foreground shadow-sm" : "text-muted hover:text-foreground",
              )}
            >
              <Wand2 size={13} /> Analyze
            </button>
            <Link href="/play" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground">
              <Gamepad2 size={13} /> Play
            </Link>
            <Link href="/friends" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground">
              <Users size={13} /> Friends
            </Link>
            <Link href="/race" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground">
              <Swords size={13} /> Race
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionPill />
            <OnlinePresenceBadge />
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_JUMP_EVENT))}
              aria-label="Jump to a page or tool (Ctrl K)"
              title="Jump to a page or tool (Ctrl K)"
              className="tap-target rounded-lg text-muted hover:text-foreground hover:bg-bg-panel-2 transition-colors"
              data-testid="jump-open"
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              className="tap-target rounded-lg text-muted hover:text-foreground hover:bg-bg-panel-2 transition-colors"
            >
              <Settings size={19} />
            </button>
          </div>
        </header>

        <ChallengeLinkBanner onRace={() => setTab("timer")} />
        <SyncedSessionNotice />
        <SaveErrorBanner />

        <div data-quiet={smartLive} inert={smartLive} className={cn("solve-quiet shrink-0", tab === "timer" ? "block" : "hidden", "lg:block", timerMode === "smartcube" && smartRecapOpen && "max-lg:hidden")}>
          <ScrambleBar className="mt-1" />
          <EventTagSelector />
          <div className="mt-0.5 flex justify-center gap-1">
            {(["keyboard", "smartcube"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTimerMode(m)}
                aria-pressed={timerMode === m}
                className={cn(
                  "inline-flex items-center pointer-coarse:min-h-10 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  timerMode === m ? "bg-accent-soft text-accent" : "text-muted-2 hover:text-muted",
                )}
              >
                {m === "keyboard" ? "Keyboard" : "Smart cube"}
              </button>
            ))}
          </div>
        </div>

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 px-3 sm:px-4 lg:grid-cols-[1fr_360px] lg:pb-4">
          <div
            data-mo-pane={paneMotion.motion}
            data-mo-mobile-only={mobileOnlyMotion ? "" : undefined}
            className={cn(
              // No justify-center here: combined with overflow-y-auto, centering
              // pushes overflow content into negative (unreachable) scroll space
              // once it's taller than the viewport — see TrainerHub's Library
              // sub-view. Components that want vertical centering while short
              // (TimerView) already do it themselves via their own flex-1.
              "relative min-h-0 flex-col items-center gap-3 overflow-y-auto lg:gap-4 pb-[calc(var(--nav-height)+var(--safe-bottom)+1rem)] lg:pb-0",
              mainPaneActive ? "flex" : "hidden",
              "lg:flex",
            )}
          >
            {tab === "trainer" ? (
              <TrainerHub pendingNav={pendingTrainerNav} onConsumedNav={() => setPendingTrainerNav(null)} />
            ) : tab === "analyze" ? (
              <AnalyzerView />
            ) : timerMode === "smartcube" ? (
              <SmartCubeTimer />
            ) : (
              <>
                <TimerView />
                <HintPanel />
              </>
            )}
          </div>

          <aside
            data-mo-pane={asideMotion.motion}
            data-mo-mobile-only=""
            className={cn(
              "relative min-h-0 flex-col gap-3 overflow-y-auto pb-[calc(var(--nav-height)+var(--safe-bottom)+1rem)] lg:pb-2",
              !mainPaneActive ? "flex" : "hidden",
              "lg:flex",
            )}
          >
            <div className="flex flex-col gap-2 lg:gap-3">
              <BackupNudge />
              <StatsPanel />
              <Link
                href="/cases"
                className="flex items-center justify-between border-t border-border px-1 py-3 text-xs font-medium text-foreground"
              >
                <span>
                  Case history <span className="font-normal text-muted-2">· every OLL, PLL & F2L case you&apos;ve had</span>
                </span>
                <ChevronRight size={14} className="text-muted-2" />
              </Link>
              <div className="border-t border-border pt-3">
                <div className="mb-1 flex items-center justify-between px-1">
                  <span className="text-xs font-medium text-muted">
                    Recent solves
                  </span>
                  <Link
                    href="/solves"
                    className="hit-y flex items-center gap-0.5 text-[11px] font-medium text-accent hover:brightness-110"
                  >
                    View all <ChevronRight size={12} />
                  </Link>
                </div>
                <SolveList limit={5} hideHeader />
              </div>
              <PhaseSplitsCard />
              <CubeGarageCard />
              {/* The essentials above stay in view; the deeper cards wait behind one tap. */}
              <button
                type="button"
                onClick={() => setMoreInsights((v) => !v)}
                aria-expanded={moreInsights}
                className="flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-medium text-muted hover:text-foreground hover:bg-bg-panel-2 transition-colors"
              >
                {moreInsights ? "Fewer insights" : "More insights"}
                <ChevronDown size={13} className={cn("transition-transform", moreInsights && "rotate-180")} />
              </button>
              {moreInsights && (
                <>
                  <CubeDnaCard />
                  <TriggerHeatmapCard />
                  <InsightsPanel />
                </>
              )}
            </div>
          </aside>
        </main>
      </div>

      <BottomNav active={tab} onChange={setTab} />

      {settingsSheet.present && <SettingsPanel closing={!settingsOpen} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
