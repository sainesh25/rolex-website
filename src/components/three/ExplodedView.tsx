"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { applyExplode, type ExplodeTarget } from "@/lib/watch/explode";
import { runtime, useExperienceState } from "@/lib/store";

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Exploded-view amount for a scroll position (assemble → explode → reassemble). */
export function storyExplode(p: number): number {
  if (p < 0.3) return 0;
  if (p < 0.44) return smoothstep((p - 0.3) / 0.14);
  if (p < 0.8) return 1;
  if (p < 0.9) return 1 - smoothstep((p - 0.8) / 0.1);
  return 0;
}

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
