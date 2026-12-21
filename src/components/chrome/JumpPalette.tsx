"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { useModalLayer } from "@/hooks/useModalLayer";
import { getFxPhase } from "@/lib/fx/fxBus";
import { searchEntries } from "@/lib/tools/search";
import { parseUsage, readUsageRaw } from "@/lib/usage/toolUsage";
import { cn } from "@/lib/utils/cn";

export const OPEN_JUMP_EVENT = "cube:jump";

/** Opening it mid-solve would navigate away from a running clock, so it stays shut then. */
function solveInProgress(): boolean {
  const p = getFxPhase();
  return p === "holding" || p === "ready" || p === "inspecting" || p === "running";
}

/** Ctrl/⌘+K or the header's search button: type a few letters, jump to any page or tool. */
export function JumpPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => {
      if (!solveInProgress()) setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_JUMP_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_JUMP_EVENT, show);
    };
  }, [open]);
  if (!open) return null;
  return <PaletteDialog onClose={() => setOpen(false)} />;
}

function PaletteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useModalLayer(panelRef, onClose);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  const [usage] = useState(() => parseUsage(readUsageRaw()));
  const results = useMemo(() => searchEntries(query, usage), [query, usage]);
  const at = Math.min(cursor, Math.max(0, results.length - 1));

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-3 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()} data-testid="jump-palette">
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Jump to a page or tool" tabIndex={-1} className="card flex max-h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-xl outline-none">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search size={15} className="shrink-0 text-muted-2" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursor(Math.min(results.length - 1, at + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursor(Math.max(0, at - 1));
              } else if (e.key === "Enter" && results[at]) {
                e.preventDefault();
                go(results[at].href);
              }
            }}
            placeholder="Jump to a page or tool"
            aria-label="Search pages and tools"
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-2"
          />
          <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-2 sm:block">Esc</kbd>
        </div>
        <ul className="flex-1 overflow-y-auto py-1" role="listbox" aria-label="Results">
          {results.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Nothing matches that.</li>}
          {results.map((r, i) => (
            <li key={r.href} role="option" aria-selected={i === at}>
              <button
                type="button"
                onClick={() => go(r.href)}
                onMouseMove={() => setCursor(i)}
                className={cn("flex w-full items-center gap-3 px-4 py-2 text-left", i === at ? "bg-accent-soft" : "hover:bg-bg-panel-2/60")}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">{r.title}</span>
                  <span className="truncate text-[11px] text-muted-2">{r.blurb}</span>
                </span>
                <span className="shrink-0 text-[11px] text-muted-2">{r.group}</span>
                {i === at && <CornerDownLeft size={12} className="shrink-0 text-muted-2" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
