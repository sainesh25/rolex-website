/**
 * Initialization state machine for the 3D experience.
 *
 * Guarantee: the experience can never remain stuck on the loading screen.
 * Every loading phase is escapable via a watchdog that lands in FALLBACK_READY,
 * and FALLBACK_READY / INTERACTIVE_READY are terminal until an explicit RETRY.
 */

export type InitPhase =
  | "INITIALIZING"
  | "CHECKING_CAPABILITIES"
  | "LOADING_ASSETS"
  | "INITIALIZING_RENDERER"
  | "INTERACTIVE_READY"
  | "FALLBACK_READY"
  | "RECOVERING"
  | "ERROR";

export type FallbackReason =
  | "no-webgl"
  | "init-timeout"
  | "model-error"
  | "context-lost"
  | "init-error"
  | null;

export type InitSource = "glb" | "procedural" | null;

export interface InitSnapshot {
  phase: InitPhase;
  reason: FallbackReason;
  detail: string | null;
  source: InitSource;
  /** Incremented by RETRY so the renderer can be re-mounted. */
  attempt: number;
}

export type InitEvent =
  | { type: "START" }
  | { type: "CHECK_CAPABILITIES" }
  | { type: "CAPABILITIES_RESULT"; webgl: boolean; detail?: string }
  | { type: "ASSETS_LOADING" }
  | { type: "MODEL_FALLBACK"; detail?: string }
  | { type: "ASSETS_LOADED"; source: InitSource }
  | { type: "FIRST_FRAME" }
  | { type: "FALLBACK_READY"; reason: FallbackReason; detail?: string }
  | { type: "WATCHDOG_TIMEOUT" }
  | { type: "CONTEXT_LOST"; detail?: string }
  | { type: "CONTEXT_RESTORED" }
  | { type: "ERROR"; detail?: string }
  | { type: "RETRY" };

export const INITIAL_INIT_STATE: InitSnapshot = {
  phase: "INITIALIZING",
  reason: null,
  detail: null,
  source: null,
  attempt: 0,
};

const LOADING_PHASES: readonly InitPhase[] = [
  "INITIALIZING",
  "CHECKING_CAPABILITIES",
  "LOADING_ASSETS",
  "INITIALIZING_RENDERER",
];

/** Terminal phases of the initial load. Only RETRY (or context loss) may leave them. */
export function isTerminalPhase(phase: InitPhase): boolean {
  return phase === "INTERACTIVE_READY" || phase === "FALLBACK_READY";
}

/** Phases during which the loading overlay is shown. ERROR/FALLBACK show usable content instead. */
export function isLoaderVisible(phase: InitPhase): boolean {
  return LOADING_PHASES.includes(phase) || phase === "RECOVERING";
}

/** True while the loading overlay may still be legitimately waiting. */
export function isLoadingPhase(phase: InitPhase): boolean {
  return LOADING_PHASES.includes(phase);
}

/** True while the WebGL renderer should be mounted. */
export function shouldMountRenderer(phase: InitPhase): boolean {
  return (
    phase === "LOADING_ASSETS" ||
    phase === "INITIALIZING_RENDERER" ||
    phase === "INTERACTIVE_READY" ||
    phase === "RECOVERING"
  );
}

/** True when the static fallback presentation is the active experience. */
export function isFallbackActive(phase: InitPhase): boolean {
  return phase === "FALLBACK_READY" || phase === "ERROR";
}

export const FALLBACK_MESSAGES: Record<Exclude<FallbackReason, null>, string> = {
  "no-webgl":
    "This browser or device does not provide WebGL, which is required for the interactive 3D watch.",
  "init-timeout":
    "The interactive 3D scene took too long to start, so the static presentation is shown instead.",
  "model-error":
    "The 3D model could not be loaded, so the static presentation is shown instead.",
  "context-lost":
    "The 3D graphics context was lost and could not be restored.",
  "init-error":
    "The interactive 3D experience could not be initialised.",
};

/** Pure transition function. Unknown / late events never overwrite terminal states. */
export function reduceInit(state: InitSnapshot, event: InitEvent): InitSnapshot {
  const { phase } = state;

  switch (event.type) {
    case "RETRY":
      return {
        phase: "INITIALIZING",
        reason: null,
        detail: null,
        source: null,
        attempt: state.attempt + 1,
      };

    case "CONTEXT_LOST":
      // Allowed from the live interactive state; a lost context is a new fault.
      if (phase !== "INTERACTIVE_READY" && phase !== "INITIALIZING_RENDERER") return state;
      return { ...state, phase: "RECOVERING", detail: event.detail ?? null };

    case "CONTEXT_RESTORED":
      if (phase !== "RECOVERING") return state;
      return { ...state, phase: "INTERACTIVE_READY", reason: null, detail: null };

    case "START":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      return { ...state, phase: "INITIALIZING", reason: null, detail: null };

    case "CHECK_CAPABILITIES":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      return { ...state, phase: "CHECKING_CAPABILITIES" };

    case "CAPABILITIES_RESULT":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      if (!event.webgl) {
        return {
          ...state,
          phase: "FALLBACK_READY",
          reason: "no-webgl",
          detail: event.detail ?? null,
        };
      }
      return { ...state, phase: "LOADING_ASSETS", detail: event.detail ?? null };

    case "ASSETS_LOADING":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      return { ...state, phase: "LOADING_ASSETS" };

    case "MODEL_FALLBACK":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      return { ...state, phase: "LOADING_ASSETS", detail: event.detail ?? null };

    case "ASSETS_LOADED":
      if (isTerminalPhase(phase) || phase === "RECOVERING") return state;
      return { ...state, phase: "INITIALIZING_RENDERER", source: event.source };

    case "FIRST_FRAME":
      // A usable 3D frame wins over any pending loading state or recovery.
      if (phase === "FALLBACK_READY" || phase === "ERROR") return state;
      if (phase === "INTERACTIVE_READY") return state;
      return { ...state, phase: "INTERACTIVE_READY", reason: null, detail: null };

    case "FALLBACK_READY":
      if (isTerminalPhase(phase)) return state;
      return {
        ...state,
        phase: "FALLBACK_READY",
        reason: event.reason,
        detail: event.detail ?? state.detail,
      };

    case "WATCHDOG_TIMEOUT":
      // Never trapped: any loading / recovering / error state falls back.
      if (phase === "INTERACTIVE_READY" || phase === "FALLBACK_READY") return state;
      if (phase === "RECOVERING") {
        return {
          ...state,
          phase: "FALLBACK_READY",
          reason: "context-lost",
          detail: state.detail,
        };
      }
      if (phase === "ERROR") {
        return {
          ...state,
          phase: "FALLBACK_READY",
          reason: "init-error",
          detail: state.detail,
        };
      }
      return {
        ...state,
        phase: "FALLBACK_READY",
        reason: "init-timeout",
        detail: state.detail,
      };

    case "ERROR":
      if (isTerminalPhase(phase)) return state;
      return { ...state, phase: "ERROR", detail: event.detail ?? state.detail };

    default:
      return state;
  }
}

/** Watchdog time budgets (ms). */
export const INIT_TIMEOUT_MS = 14000;
export const RECOVERY_TIMEOUT_MS = 6000;

export interface Watchdog {
  arm: (ms: number, onTimeout: () => void) => void;
  clear: () => void;
  isArmed: () => boolean;
}

/** Bounded watchdog with injectable timer hooks for deterministic tests. */
export function createWatchdog(
  setTimeoutFn: (fn: () => void, ms: number) => unknown = (fn, ms) => setTimeout(fn, ms),
  clearTimeoutFn: (handle: unknown) => void = (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
): Watchdog {
  let handle: unknown = null;
  return {
    arm(ms, onTimeout) {
      if (handle !== null) clearTimeoutFn(handle);
      handle = setTimeoutFn(() => {
        handle = null;
        onTimeout();
      }, ms);
    },
    clear() {
      if (handle !== null) clearTimeoutFn(handle);
      handle = null;
    },
    isArmed() {
      return handle !== null;
    },
  };
}
