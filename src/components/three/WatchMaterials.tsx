"use client";

import { useEffect, useMemo } from "react";
import { createWatchMaterials, type WatchMaterialSet } from "@/lib/watch/materials";
import type { QualityTier } from "@/lib/store";

/** Creates and owns the procedural PBR material set (disposed on unmount). */
export function useWatchMaterials(tier: QualityTier): WatchMaterialSet {
  const set = useMemo(() => createWatchMaterials(tier), [tier]);
  useEffect(() => () => set.dispose(), [set]);
  return set;
}

export { bindMaterials } from "@/lib/watch/materials";
