import { describe, expect, it, vi } from "vitest";
import {
  createWatchdog,
  INITIAL_INIT_STATE,
  isFallbackActive,
  isLoaderVisible,
  reduceInit,
  shouldMountRenderer,
  type InitEvent,
  type InitSnapshot,
} from "@/lib/initMachine";

function run(events: InitEvent[], start: InitSnapshot = INITIAL_INIT_STATE): InitSnapshot {
  return events.reduce((state, event) => reduceInit(state, event), start);
}

describe("init state machine", () => {
  it("starts in INITIALIZING with the loader visible and no renderer mounted", () => {
    expect(INITIAL_INIT_STATE.phase).toBe("INITIALIZING");
    expect(isLoaderVisible(INITIAL_INIT_STATE.phase)).toBe(true);
    expect(shouldMountRenderer(INITIAL_INIT_STATE.phase)).toBe(false);
  });

  it("takes the full interactive path: capabilities → assets → renderer → first frame", () => {
    const state = run([
      { type: "CHECK_CAPABILITIES" },
      { type: "CAPABILITIES_RESULT", webgl: true },
      { type: "ASSETS_LOADING" },
      { type: "ASSETS_LOADED", source: "glb" },
    ]);
    expect(state.phase).toBe("INITIALIZING_RENDERER");
    expect(state.source).toBe("glb");
    expect(isLoaderVisible(state.phase)).toBe(true);

    const ready = reduceInit(state, { type: "FIRST_FRAME" });
    expect(ready.phase).toBe("INTERACTIVE_READY");
    expect(isLoaderVisible(ready.phase)).toBe(false);
    expect(isFallbackActive(ready.phase)).toBe(false);
  });

  it("goes straight to FALLBACK_READY when WebGL is unavailable (P0 regression)", () => {
    const state = run([
      { type: "CHECK_CAPABILITIES" },
      { type: "CAPABILITIES_RESULT", webgl: false, detail: "no context" },
    ]);
    expect(state.phase).toBe("FALLBACK_READY");
    expect(state.reason).toBe("no-webgl");
    expect(isFallbackActive(state.phase)).toBe(true);
    expect(isLoaderVisible(state.phase)).toBe(false);
    expect(shouldMountRenderer(state.phase)).toBe(false);
  });

  it("never lets a competing callback overwrite INTERACTIVE_READY", () => {
    const ready = run([
      { type: "CAPABILITIES_RESULT", webgl: true },
      { type: "FIRST_FRAME" },
    ]);
    expect(ready.phase).toBe("INTERACTIVE_READY");

    const late: InitEvent[] = [
      { type: "ERROR", detail: "late" },
      { type: "FALLBACK_READY", reason: "init-timeout" },
      { type: "WATCHDOG_TIMEOUT" },
      { type: "CAPABILITIES_RESULT", webgl: false },
      { type: "CHECK_CAPABILITIES" },
      { type: "START" },
    ];
    const after = run(late, ready);
    expect(after.phase).toBe("INTERACTIVE_READY");
    expect(after.reason).toBeNull();
  });

  it("never lets a late FIRST_FRAME overwrite FALLBACK_READY", () => {
    const fallback = reduceInit(INITIAL_INIT_STATE, {
      type: "FALLBACK_READY",
      reason: "init-timeout",
    });
    const after = run(
      [
        { type: "FIRST_FRAME" },
        { type: "ERROR", detail: "late" },
        { type: "WATCHDOG_TIMEOUT" },
      ],
      fallback,
    );
    expect(after.phase).toBe("FALLBACK_READY");
    expect(after.reason).toBe("init-timeout");
  });

  it("falls back via watchdog from any stuck loading phase", () => {
    const phases: InitEvent[][] = [
      [],
      [{ type: "CHECK_CAPABILITIES" }],
      [{ type: "CAPABILITIES_RESULT", webgl: true }],
      [
        { type: "CAPABILITIES_RESULT", webgl: true },
        { type: "ASSETS_LOADED", source: "glb" },
      ],
    ];
    for (const events of phases) {
      const stuck = run(events);
      expect(isLoaderVisible(stuck.phase)).toBe(true);
      const rescued = reduceInit(stuck, { type: "WATCHDOG_TIMEOUT" });
      expect(rescued.phase).toBe("FALLBACK_READY");
      expect(rescued.reason).toBe("init-timeout");
      expect(isLoaderVisible(rescued.phase)).toBe(false);
    }
  });

  it("falls back when the watchdog fires while in ERROR or RECOVERING", () => {
    const errored = reduceInit(INITIAL_INIT_STATE, { type: "ERROR", detail: "boom" });
    expect(errored.phase).toBe("ERROR");
    expect(isFallbackActive(errored.phase)).toBe(true);
    const fromError = reduceInit(errored, { type: "WATCHDOG_TIMEOUT" });
    expect(fromError.phase).toBe("FALLBACK_READY");
    expect(fromError.reason).toBe("init-error");

    const live = run([
      { type: "CAPABILITIES_RESULT", webgl: true },
      { type: "FIRST_FRAME" },
    ]);
    const lost = reduceInit(live, { type: "CONTEXT_LOST" });
    expect(lost.phase).toBe("RECOVERING");
    expect(isLoaderVisible(lost.phase)).toBe(true);
    const timedOut = reduceInit(lost, { type: "WATCHDOG_TIMEOUT" });
    expect(timedOut.phase).toBe("FALLBACK_READY");
    expect(timedOut.reason).toBe("context-lost");
  });

  it("recovers from context loss when restored", () => {
    const live = run([{ type: "CAPABILITIES_RESULT", webgl: true }, { type: "FIRST_FRAME" }]);
    const lost = reduceInit(live, { type: "CONTEXT_LOST", detail: "lost" });
    const restored = reduceInit(lost, { type: "CONTEXT_RESTORED" });
    expect(restored.phase).toBe("INTERACTIVE_READY");
    expect(restored.reason).toBeNull();
    expect(isLoaderVisible(restored.phase)).toBe(false);
  });

  it("RETRY leaves any terminal state with a fresh attempt and clears the reason", () => {
    const fallback = reduceInit(INITIAL_INIT_STATE, {
      type: "FALLBACK_READY",
      reason: "model-error",
      detail: "404",
    });
    const retried = reduceInit(fallback, { type: "RETRY" });
    expect(retried.phase).toBe("INITIALIZING");
    expect(retried.attempt).toBe(1);
    expect(retried.reason).toBeNull();
    expect(retried.detail).toBeNull();
    // A retried attempt can succeed.
    const ready = run(
      [{ type: "CAPABILITIES_RESULT", webgl: true }, { type: "FIRST_FRAME" }],
      retried,
    );
    expect(ready.phase).toBe("INTERACTIVE_READY");
    expect(ready.attempt).toBe(1);
  });

  it("model fallback keeps loading until assets are reported loaded", () => {
    const fallbackModel = run([
      { type: "CAPABILITIES_RESULT", webgl: true },
      { type: "MODEL_FALLBACK", detail: "glb failed" },
      { type: "ASSETS_LOADED", source: "procedural" },
    ]);
    expect(fallbackModel.phase).toBe("INITIALIZING_RENDERER");
    expect(fallbackModel.source).toBe("procedural");
  });

  it("context loss is ignored outside a live renderer", () => {
    const loading = reduceInit(INITIAL_INIT_STATE, { type: "CAPABILITIES_RESULT", webgl: true });
    expect(reduceInit(loading, { type: "CONTEXT_LOST" }).phase).toBe("LOADING_ASSETS");
    expect(
      reduceInit(reduceInit(loading, { type: "FIRST_FRAME" }), { type: "CONTEXT_LOST" }).phase,
    ).toBe("RECOVERING");
  });
});

describe("watchdog", () => {
  it("fires once after the timeout and can be cleared", () => {
    vi.useFakeTimers();
    try {
      const wd = createWatchdog();
      const onTimeout = vi.fn();
      wd.arm(14000, onTimeout);
      expect(wd.isArmed()).toBe(true);
      vi.advanceTimersByTime(13999);
      expect(onTimeout).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onTimeout).toHaveBeenCalledTimes(1);
      expect(wd.isArmed()).toBe(false);

      const second = vi.fn();
      wd.arm(5000, second);
      wd.clear();
      vi.advanceTimersByTime(10000);
      expect(second).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-arming replaces the previous timer", () => {
    vi.useFakeTimers();
    try {
      const wd = createWatchdog();
      const first = vi.fn();
      const second = vi.fn();
      wd.arm(1000, first);
      vi.advanceTimersByTime(600);
      wd.arm(1000, second);
      vi.advanceTimersByTime(600);
      expect(first).not.toHaveBeenCalled();
      expect(second).not.toHaveBeenCalled();
      vi.advanceTimersByTime(400);
      expect(second).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
