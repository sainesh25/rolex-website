import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HOTSPOTS, hotspotScreen, hotspotsVisible } from "@/lib/hotspots";

describe("hotspot annotations", () => {
  it("defines unique, finite anchors", () => {
    expect(HOTSPOTS.length).toBe(7);
    expect(new Set(HOTSPOTS.map((h) => h.id)).size).toBe(HOTSPOTS.length);
    for (const h of HOTSPOTS) {
      expect(h.label.length).toBeGreaterThan(0);
      for (const v of h.position) expect(Number.isFinite(v)).toBe(true);
    }
    expect(hotspotScreen).toHaveLength(HOTSPOTS.length);
  });

  it("shows annotations only in the exploded/movement chapters and exploded inspection", () => {
    expect(hotspotsVisible("story", 2, false)).toBe(true);
    expect(hotspotsVisible("story", 3, false)).toBe(true);
    expect(hotspotsVisible("story", 0, true)).toBe(false);
    expect(hotspotsVisible("story", 4, true)).toBe(false);
    expect(hotspotsVisible("inspect", 0, true)).toBe(true);
    expect(hotspotsVisible("inspect", 0, false)).toBe(false);
  });

  it("stays free of renderer imports so the DOM overlay never pulls in three.js (regression)", () => {
    const src = readFileSync("src/lib/hotspots.ts", "utf8");
    expect(src).not.toMatch(/from\s+["']three["']/);
    expect(src).not.toMatch(/@react-three\//);
  });
});
