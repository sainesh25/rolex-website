import { ENVIRONMENT_ORDER } from "./environments";
import type { EnvironmentId } from "./store";

export type InspectView =
  | "front"
  | "three-quarter"
  | "side"
  | "back"
  | "top"
  | "macro"
  | "movement"
  | "reset";

export const INSPECT_VIEW_IDS: readonly InspectView[] = [
  "front",
  "three-quarter",
  "side",
  "back",
  "top",
  "macro",
  "movement",
  "reset",
];

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

/** Camera presets for inspection mode (world units, watch floats at y≈+0.34). */
export const INSPECT_VIEWS: Record<InspectView, CameraPreset> = {
  front: { pos: [0, 0.2, 8.6], target: [0, 0, 0.2] },
  "three-quarter": { pos: [4.9, 1.7, 6.6], target: [0, 0.25, 0.1] },
  side: { pos: [8.2, 0.9, 2.2], target: [0, 0, 0] },
  back: { pos: [0.6, 0.6, -8.6], target: [0, 0, -0.4] },
  top: { pos: [0.2, 8.4, 2.6], target: [0, 0, 0] },
  macro: { pos: [1.1, 0.7, 5.1], target: [0.26, 0.16, 0.55] },
  movement: { pos: [-2.4, -1.4, -8.6], target: [0, 0.32, -1.15] },
  reset: { pos: [0, 0.2, 8.6], target: [0, 0, 0.2] },
};

export interface DeepLinkPatch {
  viewMode?: "story" | "inspect";
  environment?: EnvironmentId;
  exploded?: boolean;
  nightMode?: boolean;
  interiorFocus?: boolean;
}

export interface DeepLinkResult {
  patch: DeepLinkPatch;
  view: InspectView | null;
}

/**
 * Parse `?mode=inspect&view=movement&exploded=1&env=emerald&night=1`.
 * Pure so URL-state initialization can be unit tested without a DOM.
 */
export function parseDeepLink(search: string): DeepLinkResult {
  const params = new URLSearchParams(search);
  const patch: DeepLinkPatch = {};
  const mode = params.get("mode");
  const env = params.get("env");
  const view = params.get("view");

  if (mode === "inspect" || mode === "story") patch.viewMode = mode;
  if (env && (ENVIRONMENT_ORDER as string[]).includes(env)) {
    patch.environment = env as EnvironmentId;
  }
  if (params.get("exploded") === "1") patch.exploded = true;
  if (params.get("night") === "1") patch.nightMode = true;

  let resolvedView: InspectView | null = null;
  if (view && (INSPECT_VIEW_IDS as string[]).includes(view)) {
    resolvedView = view as InspectView;
  }
  if (resolvedView === "movement") {
    patch.interiorFocus = true;
    if (patch.exploded === undefined) patch.exploded = true;
  }

  return { patch, view: resolvedView };
}
