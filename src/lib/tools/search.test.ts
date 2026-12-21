import { describe, expect, it } from "vitest";
import { OFFLINE_ROUTES } from "@/lib/offline/routes";
import { ALL_ENTRIES } from "./catalog";
import { searchEntries } from "./search";

describe("jump palette", () => {
  it("only links to real pages", () => {
    for (const e of ALL_ENTRIES) expect(OFFLINE_ROUTES).toContain(e.href);
  });

  it("has no duplicate pages", () => {
    expect(new Set(ALL_ENTRIES.map((e) => e.href)).size).toBe(ALL_ENTRIES.length);
  });

  it("starts with the core pages, then what you use most", () => {
    const list = searchEntries("", { "/luck": { count: 9, last: 1 }, "/xray": { count: 3, last: 1 } });
    expect(list[0].href).toBe("/");
    expect(list.map((e) => e.href).slice(-2)).toEqual(["/luck", "/xray"]);
  });

  it("matches every typed word, titles first", () => {
    expect(searchEntries("x ray", {})[0].href).toBe("/xray");
    expect(searchEntries("luck", {})[0].href).toBe("/luck");
    expect(searchEntries("zzzzqq", {})).toEqual([]);
  });
});
