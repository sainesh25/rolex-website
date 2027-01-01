import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { computeWatchAngles } from "@/hooks/useWatchTime";
import { applyExplode, storyExplode, type ExplodeTarget } from "@/lib/watch/explode";
import { INSPECT_VIEW_IDS, INSPECT_VIEWS, parseDeepLink } from "@/lib/navigation";
import { ENVIRONMENT_ORDER, ENVIRONMENT_LIST } from "@/lib/environments";
import { dispatchInit, getState, setState } from "@/lib/store";

const TWO_PI = Math.PI * 2;
const near = (a: number, b: number, eps = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe("watch hand calculations", () => {
  it("computes hour, minute and second angles for a known time", () => {
    // 03:30:00 → hour hand exactly between 3 and 4, minute hand at 6, seconds at 12.
    const a = computeWatchAngles(new Date(2026, 0, 15, 3, 30, 0, 0), true);
    near(a.hour, ((3 + 30 / 60) / 12) * TWO_PI);
    near(a.minute, (30 / 60) * TWO_PI);
    near(a.second, 0);
    expect(a.date).toBe(15);
    expect(a.hours24).toBe(3);
  });

  it("wraps the hour hand at 12 and 00", () => {
    const noon = computeWatchAngles(new Date(2026, 0, 15, 12, 0, 0, 0));
    near(noon.hour, 0);
    const midnight = computeWatchAngles(new Date(2026, 0, 15, 0, 0, 0, 0));
    near(midnight.hour, 0);
  });

  it("sweeps the seconds hand in 1/8-second mechanical beats", () => {
    const a = computeWatchAngles(new Date(2026, 0, 15, 10, 0, 12, 300), true);
    // floor(12.3 * 8) / 8 = 98 / 8 = 12.25
    near(a.second, (12.25 / 60) * TWO_PI);
    const quartz = computeWatchAngles(new Date(2026, 0, 15, 10, 0, 12, 300), false);
    near(quartz.second, (12 / 60) * TWO_PI);
  });

  it("advances the minute hand continuously with the seconds", () => {
    const a = computeWatchAngles(new Date(2026, 0, 15, 10, 30, 30, 0));
    near(a.minute, ((30 + 30 / 60) / 60) * TWO_PI);
  });

  it("shows the date and rolls over at midnight", () => {
    expect(computeWatchAngles(new Date(2026, 0, 31, 23, 59, 59)).date).toBe(31);
    expect(computeWatchAngles(new Date(2026, 1, 1, 0, 0, 0)).date).toBe(1);
  });
});

describe("exploded view interpolation", () => {
  it("is assembled before 30% and after 90% of the story", () => {
    expect(storyExplode(0)).toBe(0);
    expect(storyExplode(0.29)).toBe(0);
    expect(storyExplode(0.9)).toBe(0);
    expect(storyExplode(1)).toBe(0);
  });

  it("rises monotonically to fully exploded and returns monotonically", () => {
    let prev = 0;
    for (let p = 0.3; p <= 0.44; p += 0.01) {
      const v = storyExplode(p);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(1);
      prev = v;
    }
    expect(storyExplode(0.44)).toBe(1);
    expect(storyExplode(0.8)).toBe(1);

    prev = 1;
    for (let p = 0.8; p <= 0.9; p += 0.01) {
      const v = storyExplode(p);
      expect(v).toBeLessThanOrEqual(prev + 1e-12);
      prev = v;
    }
    expect(storyExplode(0.9)).toBe(0);
  });

  it("reassembles exactly to the base transform (no cumulative drift)", () => {
    const make = (name: string, offset: [number, number, number], base: [number, number, number]) => {
      const node = new THREE.Object3D();
      node.name = name;
      node.position.set(...base);
      return {
        node,
        base: node.position.clone(),
        offset: new THREE.Vector3(...offset),
        sequence: [0, 1] as [number, number],
      };
    };
    const targets: ExplodeTarget[] = [
      make("Bezel", [0, 0, 0.92], [0, 0, 0]),
      make("Dial", [0, 0, 0.22], [0, 0, 0.26]),
    ];

    applyExplode(targets, 1);
    expect(targets[0].node.position.toArray()).toEqual([0, 0, 0.92]);
    expect(targets[1].node.position.toArray()).toEqual([0, 0, 0.48]);

    // Rapid back-and-forth scrolling must always land on the immutable base.
    applyExplode(targets, 0.37);
    applyExplode(targets, 0.91);
    applyExplode(targets, 0.05);
    applyExplode(targets, 0);
    expect(targets[0].node.position.toArray()).toEqual([0, 0, 0]);
    expect(targets[1].node.position.toArray()).toEqual([0, 0, 0.26]);
  });
});

describe("deep links and camera presets", () => {
  it("initialises inspection state from the URL", () => {
    const { patch, view } = parseDeepLink("?mode=inspect&view=movement&env=emerald&night=1");
    expect(patch.viewMode).toBe("inspect");
    expect(patch.environment).toBe("emerald");
    expect(patch.nightMode).toBe(true);
    expect(patch.interiorFocus).toBe(true);
    expect(patch.exploded).toBe(true);
    expect(view).toBe("movement");
  });

  it("ignores unknown environments and views", () => {
    const { patch, view } = parseDeepLink("?mode=inspect&env=plaid&view=nope");
    expect(patch.environment).toBeUndefined();
    expect(view).toBeNull();
    expect(patch.viewMode).toBe("inspect");
  });

  it("has a preset for every inspection view and no camera inside the watch", () => {
    for (const id of INSPECT_VIEW_IDS) {
      const preset = INSPECT_VIEWS[id];
      expect(preset, id).toBeTruthy();
      const pos = new THREE.Vector3(...preset.pos);
      const target = new THREE.Vector3(...preset.target);
      const dist = pos.distanceTo(target);
      expect(dist, id).toBeGreaterThan(3.3); // OrbitControls minDistance clipping guard
      expect(dist, id).toBeLessThan(17);
    }
  });
});

describe("environments", () => {
  it("defines all six environments with complete presets", () => {
    expect(ENVIRONMENT_LIST).toHaveLength(6);
    expect(ENVIRONMENT_ORDER).toHaveLength(6);
    for (const env of ENVIRONMENT_LIST) {
      expect(env.label.length).toBeGreaterThan(0);
      expect(env.background).toMatch(/^#/);
      expect(env.key.intensity).toBeGreaterThan(0);
      expect(env.rim.intensity).toBeGreaterThan(0);
      expect(env.lightformers).toHaveLength(4);
    }
  });
});

describe("store transitions", () => {
  it("switches environment and inspection state through setState", () => {
    setState({ viewMode: "inspect", environment: "studio" });
    setState({ environment: "emerald" });
    expect(getState().environment).toBe("emerald");
    expect(getState().viewMode).toBe("inspect");
  });

  it("entering the fallback releases inspection mode back to the story", () => {
    setState({ viewMode: "inspect", exploded: true, interiorFocus: true });
    dispatchInit({ type: "FALLBACK_READY", reason: "no-webgl" });
    expect(getState().init.phase).toBe("FALLBACK_READY");
    expect(getState().viewMode).toBe("story");
    expect(getState().exploded).toBe(false);
    expect(getState().interiorFocus).toBe(false);
  });
});
