"use client";

import { useEffect, useState } from "react";
import { Bluetooth, ChevronDown, ChevronUp, Radio, Swords, Trophy, Wifi, WifiOff, Zap } from "lucide-react";
import { useRaceStore } from "@/lib/store/raceStore";
import { RaceArena, RaceResult } from "./RaceArena";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuthStore } from "@/lib/store/authStore";
import { fetchRaceLeaderboard, type RaceLeaderboard } from "@/lib/social/raceRating";
import { useSmartCubeStore } from "@/lib/store/smartCubeStore";
import { ScrambleNet } from "@/components/scramble/ScrambleNet";
import { cn } from "@/lib/utils/cn";

const webrtcSupported = typeof window !== "undefined" && "RTCPeerConnection" in window;
const quickConnectAvailable = isSupabaseConfigured();

function CodeBox({ label, value, hint }: { label: string; value: string; hint: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <textarea
        readOnly
        value={value}
        rows={3}
        className="w-full resize-none rounded-lg bg-bg-panel-2 p-2 font-mono text-[10px] leading-relaxed text-foreground outline-none"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <p className="text-[11px] text-muted-2">{hint}</p>
      </div>
    </div>
  );
}

/** Small "1204" pill next to a ready-status label — only rendered once a rating is known (i.e. that side is signed in), so an anonymous racer's row just has no badge rather than a misleading placeholder. */
function RatingBadge({ rating }: { rating: number }) {
  return <span className="rounded-md bg-bg-panel-2 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-2">{rating}</span>;
}

/**
 * Top race ratings across every signed-in racer — a plain rank list fetched
 * on demand (this data changes with every race in the whole app, so there's
 * no good moment to keep it live-subscribed; a fresh pull whenever the
 * panel opens is plenty for a casual leaderboard like this).
 */
function RaceLeaderboardPanel() {
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const [board, setBoard] = useState<RaceLeaderboard | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = () => {
    if (!open && !board) {
      setLoading(true);
      void fetchRaceLeaderboard(user?.id ?? null).then((result) => {
        setBoard(result);
        setLoading(false);
      });
    }
    setOpen((v) => !v);
  };

  return (
    <div className="mt-3 border-t border-border pt-3">
      <button type="button" onClick={toggle} className="flex w-full items-center justify-between text-[11px] font-medium text-muted">
        <span className="flex items-center gap-1.5">
          <Trophy size={12} className="text-warning" strokeWidth={1.75} /> Race leaderboard
        </span>
        {open ? <ChevronUp size={13} strokeWidth={1.75} /> : <ChevronDown size={13} strokeWidth={1.75} />}
      </button>
      {open && (
        <div className="mt-2">
          {loading && (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-2">
              Loading…
            </p>
          )}
          {!loading && board && board.top.length === 0 && (
            <p className="text-[11px] text-muted-2">No rated races yet, sign in and race someone to start the board.</p>
          )}
          {!loading && board && board.top.length > 0 && (
            <>
              {board.yourRank && (
                <p className="mb-1.5 text-[11px] text-muted-2">
                  You: #{board.yourRank} of {board.total}
                </p>
              )}
              <ol className="flex flex-col gap-1">
                {board.top.map((entry, i) => (
                  <li
                    key={entry.username}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2 py-1 text-xs",
                      entry.isYou ? "bg-accent-soft text-accent" : "text-foreground/90",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="w-4 shrink-0 text-muted-2">{i + 1}</span>
                      <span className="truncate">{entry.username}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[10px] text-muted-2">
                        {entry.wins}-{entry.losses}
                      </span>
                      <span className="tabular-nums font-semibold">{entry.rating}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Head-to-head racing over a direct WebRTC connection to another browser —
 * no account, no server we run, just a connection code you send your
 * opponent however you'd normally talk to them. See raceStore.ts for the
 * exact handshake.
 */
export function RaceMode() {
  const {
    mode,
    busy,
    error,
    localCode,
    roomCode,
    connected,
    scramble,
    myReady,
    opponentReady,
    startAtMs,
    raceState,
    myHasSmartCube,
    opponentHasSmartCube,
    matchmaking,
    myRating,
    opponentRating,
    ratingDelta,
    startJoining,
    submitOfferCode,
    submitAnswerCode,
    hostQuick,
    joinQuick,
    quickMatch,
    setReady,
    rematch,
    disconnect,
    reset,
    setMyHasSmartCube,
  } = useRaceStore();

  const [pasteValue, setPasteValue] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [manualJoin, setManualJoin] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState("");
  // `mode` is set once (hosting/joining) and never flips mid-session, so it
  // doubles as "am I the host" for the whole connected lifetime too.
  const isHost = mode === "hosting";

  useEffect(() => () => reset(), [reset]);

  // Local-only UI state has no home in the store (it's never sent anywhere) — clear it whenever the racer backs out to start fresh.
  const handleDisconnect = () => {
    disconnect();
    setPasteValue("");
    setJoinCodeInput("");
    setManualJoin(false);
  };

  useEffect(() => {
    if (raceState !== "countdown" || startAtMs === null) return;
    let raf: number;
    const tick = () => {
      const remaining = Math.ceil((startAtMs - Date.now()) / 1000);
      setCountdownLabel(remaining > 0 ? String(remaining) : "GO");
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [raceState, startAtMs]);

  const smartCubeConnected = useSmartCubeStore((s) => s.connected);

  // Tell the opponent whether a smart cube is driving this side, so they
  // know whether to expect a live cube visual from us or just a timer.
  useEffect(() => {
    if (connected) setMyHasSmartCube(smartCubeConnected);
  }, [connected, smartCubeConnected, setMyHasSmartCube]);

  if (!webrtcSupported) {
    return (
      <div className="card w-full max-w-xl rounded-xl p-3">
        <p className="text-xs text-muted-2">This browser doesn&apos;t support WebRTC, so live racing isn&apos;t available here.</p>
      </div>
    );
  }

  const bothReady = myReady && opponentReady;

  return (
    <div className={cn("flex w-full flex-col gap-3 pb-4", raceState === "running" || raceState === "finished" ? "max-w-4xl" : "max-w-xl")}>
      <div className="card rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Swords size={15} className="text-accent" strokeWidth={1.75} />
            Live race
          </h2>
          {mode !== "idle" && (
            <span className={cn("flex items-center gap-1 text-[11px] font-medium", connected ? "text-success" : "text-muted-2")}>
              {connected ? <Wifi size={12} strokeWidth={1.75} /> : <WifiOff size={12} strokeWidth={1.75} />}
              {connected ? "Connected" : "Not connected"}
            </span>
          )}
        </div>

        {mode === "idle" && (
          <>
            <p className="mb-3 text-xs leading-relaxed text-muted">
              Race someone directly, browser to browser, no account. Quick Match pairs you with anyone else looking
              for a race right now; hosting gets you a short code to share with someone specific.
            </p>
            {quickConnectAvailable && (
              <button
                type="button"
                onClick={() => void quickMatch()}
                className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2.5 text-sm font-semibold text-accent-fg"
              >
                <Zap size={15} strokeWidth={1.75} /> Quick Match
              </button>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void hostQuick()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-bg-panel-2 px-3 py-2 text-xs font-semibold text-foreground"
              >
                <Radio size={13} strokeWidth={1.75} /> Host a race
              </button>
              <button
                type="button"
                onClick={startJoining}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-bg-panel-2 px-3 py-2 text-xs font-semibold text-foreground"
              >
                Join a race
              </button>
            </div>
            <RaceLeaderboardPanel />
          </>
        )}

        {matchmaking && !connected && (
          <div className="flex flex-col items-center gap-2 py-6">
            <span className="block h-6 w-40 animate-pulse rounded-md bg-bg-panel-2" aria-label="Loading" role="status" />
            <p className="text-xs font-medium text-foreground">Finding an opponent…</p>
            <p className="max-w-[16rem] text-center text-[11px] text-muted-2">
              Matches you with anyone else looking for a quick race right now.
            </p>
          </div>
        )}

        {mode === "hosting" && !connected && !matchmaking && (
          <div className="flex flex-col gap-3">
            {busy && !roomCode && !localCode && (
              <p className="flex items-center gap-1.5 text-xs text-muted">
                Setting up your race…
              </p>
            )}
            {roomCode && (
              <div className="flex flex-col items-center gap-2 py-2">
                <p className="text-[11px] font-medium text-muted">Give them this code</p>
                <p className="text-4xl font-bold tracking-[0.3em] text-accent">{roomCode}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted-2">
                  Waiting for them to join…
                </p>
              </div>
            )}
            {!roomCode && localCode && (
              <>
                <CodeBox label="1. Send this code to your opponent" value={localCode} hint="They'll paste it into their own 'Join a race'." />
                <div className="flex flex-col gap-1">
                  <p className="text-[11px] font-medium text-muted">2. Paste the code they send back</p>
                  <textarea
                    value={pasteValue}
                    onChange={(e) => setPasteValue(e.target.value)}
                    rows={3}
                    placeholder="Their answer code…"
                    className="w-full resize-none rounded-lg bg-bg-panel-2 p-2 font-mono text-[10px] leading-relaxed outline-none focus:ring-1 focus:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => void submitAnswerCode(pasteValue)}
                    disabled={!pasteValue.trim() || busy}
                    className="self-start rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg disabled:opacity-40"
                  >
                    Connect
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {mode === "joining" && !connected && !matchmaking && quickConnectAvailable && !manualJoin && (
          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-medium text-muted">Enter their room code</p>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
                placeholder="ABCDE"
                className="flex-1 rounded-lg bg-bg-panel-2 px-3 py-2 text-center font-mono text-lg font-bold tracking-[0.3em] text-foreground outline-none focus:ring-1 focus:ring-accent"
              />
              <button
                type="button"
                onClick={() => void joinQuick(joinCodeInput)}
                disabled={joinCodeInput.length < 5 || busy}
                className="flex items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-40"
              >
                {busy ? "Joining" : "Join"}
              </button>
            </div>
            <button type="button" onClick={() => setManualJoin(true)} className="self-start text-[11px] text-muted-2 underline">
              Have a code to paste instead?
            </button>
          </div>
        )}

        {mode === "joining" && !connected && !matchmaking && (!quickConnectAvailable || manualJoin) && (
          <div className="flex flex-col gap-3">
            {!localCode ? (
              <>
                <p className="text-[11px] font-medium text-muted">Paste the code your opponent sent you</p>
                <textarea
                  value={pasteValue}
                  onChange={(e) => setPasteValue(e.target.value)}
                  rows={3}
                  placeholder="Their host code…"
                  className="w-full resize-none rounded-lg bg-bg-panel-2 p-2 font-mono text-[10px] leading-relaxed outline-none focus:ring-1 focus:ring-accent"
                />
                <button
                  type="button"
                  onClick={() => void submitOfferCode(pasteValue)}
                  disabled={!pasteValue.trim() || busy}
                  className="self-start rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg disabled:opacity-40"
                >
                  {busy ? "Working" : "Generate my code"}
                </button>
              </>
            ) : (
              <>
                <CodeBox label="Send this code back to them" value={localCode} hint="Once they paste it in, you'll connect automatically." />
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  Waiting for them to connect…
                </p>
              </>
            )}
          </div>
        )}

        {error && <p className="mt-2 text-[11px] text-danger">{error}</p>}

        {connected && (
          <div className="flex flex-col gap-3">
            {scramble && raceState === "lobby" && (
              <>
                <div className="mx-auto w-full max-w-[13rem]">
                  <ScrambleNet scramble={scramble} className="w-full" />
                </div>
                <p className="tabular-timer break-words text-center text-sm font-medium leading-relaxed text-foreground/90">{scramble}</p>
                <div className="flex items-center justify-center gap-3 text-[11px]">
                  <span className={cn("flex items-center gap-1", myReady ? "text-success" : "text-muted-2")}>
                    {myHasSmartCube && <Bluetooth size={11} strokeWidth={1.75} />} You {myReady ? "ready" : "not ready"}
                    {myRating !== null && <RatingBadge rating={myRating} />}
                  </span>
                  <span className={cn("flex items-center gap-1", opponentReady ? "text-success" : "text-muted-2")}>
                    {opponentHasSmartCube && <Bluetooth size={11} strokeWidth={1.75} />} Opponent {opponentReady ? "ready" : "not ready"}
                    {opponentRating !== null && <RatingBadge rating={opponentRating} />}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReady(!myReady)}
                  className={cn(
                    "self-center rounded-lg px-4 py-2 text-xs font-semibold",
                    myReady ? "bg-bg-panel-2 text-foreground" : "bg-accent text-accent-fg",
                  )}
                >
                  {myReady ? "Cancel ready" : "I'm ready"}
                </button>
                {bothReady && <p className="text-center text-[11px] text-muted-2">Starting…</p>}
              </>
            )}

            {raceState === "countdown" && (
              <p className="py-8 text-center text-6xl font-bold text-accent">{countdownLabel}</p>
            )}

            {raceState === "running" && scramble && <RaceArena scramble={scramble} hasCube={myHasSmartCube} />}

            {raceState === "finished" && scramble && (
              <RaceResult scramble={scramble} isHost={isHost} onRematch={() => void rematch()} myRating={myRating} ratingDelta={ratingDelta} />
            )}
          </div>
        )}

        {mode !== "idle" && (
          <button type="button" onClick={handleDisconnect} className="mt-3 text-[11px] text-muted-2 hover:text-danger">
            Disconnect
          </button>
        )}
      </div>
    </div>
  );
}
