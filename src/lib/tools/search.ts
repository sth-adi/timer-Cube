import type { ToolUsage } from "@/lib/usage/toolUsage";
import { ALL_ENTRIES, CORE_PAGES, type ToolEntry } from "./catalog";

/** How well `query` matches an entry: higher is better, 0 is no match. Every word must hit the title, group or blurb. */
function score(e: ToolEntry, words: string[]): number {
  const title = e.title.toLowerCase();
  const rest = `${e.group} ${e.blurb}`.toLowerCase();
  let total = 0;
  for (const w of words) {
    if (title.startsWith(w)) total += 6;
    else if (title.split(/\s+/).some((t) => t.startsWith(w))) total += 4;
    else if (title.includes(w)) total += 3;
    else if (rest.includes(w)) total += 1;
    else return 0;
  }
  return total;
}

/**
 * What the jump palette lists. Empty query: the core pages, then the tools you open most.
 * Otherwise every entry matching all the typed words, best match first, ties broken by use.
 */
export function searchEntries(query: string, usage: ToolUsage, limit = 40): ToolEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const uses = (e: ToolEntry) => usage[e.href]?.count ?? 0;
  if (words.length === 0) {
    const frequent = ALL_ENTRIES.filter((e) => !CORE_PAGES.includes(e) && uses(e) > 0)
      .sort((a, b) => uses(b) - uses(a))
      .slice(0, 6);
    return [...CORE_PAGES, ...frequent];
  }
  return ALL_ENTRIES.map((e) => ({ e, s: score(e, words) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || uses(b.e) - uses(a.e))
    .slice(0, limit)
    .map((x) => x.e);
}
