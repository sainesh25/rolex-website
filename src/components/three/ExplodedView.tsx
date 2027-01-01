"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { applyExplode, storyExplode, type ExplodeTarget } from "@/lib/watch/explode";
import { runtime, useExperienceState } from "@/lib/store";

export { storyExplode };

/**
 * Separates and reassembles the watch components. In the scroll story the amount
 * is a pure function of scroll progress (so reverse scrolling is frame-exact);
 * in inspection mode it eases toward the exploded toggle.
 */
export function ExplodedView({ targets }: { targets: ExplodeTarget[] }) {
  const viewMode = useExperienceState((s) => s.viewMode);
  const exploded = useExperienceState((s) => s.exploded);
  const current = useRef(0);

  useFrame((_, rawDelta) => {
    if (viewMode === "story") {
      current.current = storyExplode(runtime.scrollProgress);
    } else {
      const dt = Math.min(rawDelta, 0.05);
      const target = exploded ? 1 : 0;
      current.current += (target - current.current) * (1 - Math.exp(-dt * 5.5));
      if (Math.abs(target - current.current) < 0.0015) current.current = target;
    }
    runtime.inspectExplode = current.current;
    applyExplode(targets, current.current);
  });

  return null;
}
