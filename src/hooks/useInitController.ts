"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createWatchdog,
  INIT_TIMEOUT_MS,
  isFallbackActive,
  isLoadingPhase,
  RECOVERY_TIMEOUT_MS,
  shouldMountRenderer,
} from "@/lib/initMachine";
import { dispatchInit, getState, runtime, setState, useExperienceState } from "@/lib/store";
import { detectWebGLSupport } from "@/lib/webgl";

export interface InitController {
  retry: () => void;
  fallback: boolean;
  showRenderer: boolean;
}

/**
 * Owns the initialization state machine for the page:
 * capability detection → asset loading → renderer → first frame, with a bounded
 * watchdog and rejection/error listeners so the loader can never hang.
 */
export function useInitController(): InitController {
  const init = useExperienceState((s) => s.init);
  const [watchdog] = useState(createWatchdog);

  // 1. Capability check, once per attempt (initial mount and every retry).
  useEffect(() => {
    dispatchInit({ type: "CHECK_CAPABILITIES" });
    setTimeout(() => {
      // Defer one tick so the CHECKING_CAPABILITIES state is observable and the
      // loader paints before the synchronous WebGL probe runs.
      const support = detectWebGLSupport();
      setState({ webglSupported: support.supported });
      dispatchInit({
        type: "CAPABILITIES_RESULT",
        webgl: support.supported,
        detail: support.reason ?? support.renderer,
      });
      if (support.supported) {
        runtime.intro = 0;
        dispatchInit({ type: "ASSETS_LOADING" });
      }
    }, 0);
  }, [init.attempt]);

  // 2. Bounded watchdog: one timer per initialization attempt.
  useEffect(() => {
    const wd = watchdog;
    wd.arm(INIT_TIMEOUT_MS, () => {
      dispatchInit({ type: "WATCHDOG_TIMEOUT" });
    });
    return () => wd.clear();
  }, [init.attempt, watchdog]);

  // 3. Shorter recovery budget when the WebGL context is lost.
  useEffect(() => {
    const wd = watchdog;
    if (init.phase === "RECOVERING") {
      wd.arm(RECOVERY_TIMEOUT_MS, () => dispatchInit({ type: "WATCHDOG_TIMEOUT" }));
      return;
    }
    if (!isLoadingPhase(init.phase) && init.phase !== "ERROR") {
      wd.clear();
    }
  }, [init.phase, watchdog]);

  // 4. Rejected promises / runtime errors while loading end in ERROR → fallback.
  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (!isLoadingPhase(getState().init.phase)) return;
      const reason: unknown = event.reason;
      const detail = reason instanceof Error ? reason.message : String(reason);
      dispatchInit({ type: "ERROR", detail });
    };
    const onError = (event: ErrorEvent) => {
      if (!isLoadingPhase(getState().init.phase)) return;
      dispatchInit({ type: "ERROR", detail: event.message || "Script error" });
    };
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("error", onError);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError);
    };
  }, []);

  // 5. Entering the fallback always releases locks so the page scrolls.
  useEffect(() => {
    if (isFallbackActive(init.phase)) {
      document.body.classList.remove("inspect-active");
    }
  }, [init.phase]);

  const retry = useCallback(() => {
    watchdog.clear();
    setState({ loaded: false, loadProgress: 0, modelSource: null });
    dispatchInit({ type: "RETRY" });
  }, [watchdog]);

  // Release the watchdog on unmount.
  useEffect(() => () => watchdog.clear(), [watchdog]);

  return {
    retry,
    fallback: isFallbackActive(init.phase),
    showRenderer: shouldMountRenderer(init.phase),
  };
}
