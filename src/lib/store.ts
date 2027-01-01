import { useSyncExternalStore } from "react";

export type EnvironmentId =
  | "studio"
  | "midnight"
  | "emerald"
  | "underwater"
  | "daylight"
  | "lume";

export type ViewMode = "story" | "inspect";
export type QualityTier = "high" | "medium" | "low";

export interface ExperienceState {
  viewMode: ViewMode;
  environment: EnvironmentId;
  exploded: boolean;
  nightMode: boolean;
  timeOffsetMinutes: number;
  bezelTurns: number;
  autoRotate: boolean;
  timeSetting: boolean;
  quality: QualityTier;
  loadProgress: number;
  loaded: boolean;
  modelSource: "glb" | "procedural" | null;
  activeHotspot: string | null;
  storyPhase: number;
  webglSupported: boolean;
  /** Movement inspection: case back is lifted away and interior lighting turns on. */
  interiorFocus: boolean;
}

const initialState: ExperienceState = {
  viewMode: "story",
  environment: "studio",
  exploded: false,
  nightMode: false,
  timeOffsetMinutes: 0,
  bezelTurns: 0,
  autoRotate: false,
  timeSetting: false,
  quality: "high",
  loadProgress: 0,
  loaded: false,
  modelSource: null,
  activeHotspot: null,
  storyPhase: 0,
  webglSupported: true,
  interiorFocus: false,
};

let state: ExperienceState = { ...initialState };
const listeners = new Set<() => void>();

export function getState(): ExperienceState {
  return state;
}

export function setState(patch: Partial<ExperienceState>): void {
  let changed = false;
  const next = { ...state };
  for (const key of Object.keys(patch) as (keyof ExperienceState)[]) {
    const value = patch[key];
    if (value !== undefined && next[key] !== value) {
      // @ts-expect-error - indexed assignment across the union of value types
      next[key] = value;
      changed = true;
    }
  }
  if (!changed) return;
  state = next;
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useExperienceState(): ExperienceState;
export function useExperienceState<T>(selector: (state: ExperienceState) => T): T;
export function useExperienceState<T>(selector?: (state: ExperienceState) => T): ExperienceState | T {
  return useSyncExternalStore(
    subscribe,
    () => (selector ? selector(getState()) : getState()),
    () => (selector ? selector(initialState) : initialState),
  );
}

/**
 * Per-frame values that must never trigger React re-renders (scroll position,
 * pointer parallax, intro reveal, measured FPS).
 */
export const runtime = {
  scrollProgress: 0,
  pointerX: 0,
  pointerY: 0,
  intro: 0,
  reducedMotion: false,
  fps: 60,
  elapsed: 0,
  inspectExplode: 0,
  inspectNight: 0,
  envBlend: 1,
};

export const STORY_PHASES = [
  { id: "intro", label: "Product introduction", range: [0, 0.15] },
  { id: "macro", label: "Macro inspection", range: [0.15, 0.3] },
  { id: "exploded", label: "Exploded view", range: [0.3, 0.5] },
  { id: "movement", label: "Mechanical movement", range: [0.5, 0.65] },
  { id: "underwater", label: "Underwater exploration", range: [0.65, 0.8] },
  { id: "reassembly", label: "Reassembly", range: [0.8, 0.9] },
  { id: "finale", label: "Final reveal", range: [0.9, 1.0] },
] as const;

export function phaseForProgress(p: number): number {
  for (let i = 0; i < STORY_PHASES.length; i++) {
    const [, end] = STORY_PHASES[i].range;
    if (p < end) return i;
  }
  return STORY_PHASES.length - 1;
}
