"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { phaseForProgress, runtime, setState } from "@/lib/store";

/**
 * Binds GSAP ScrollTrigger to the story container and writes the scrub
 * progress into the shared runtime store (never React state, so scrolling
 * never re-renders the scene). Works identically in both scroll directions.
 */
export function useScrollAnimation(
  containerRef: RefObject<HTMLElement | null>,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    if (!el) return;

    gsap.registerPlugin(ScrollTrigger);

    // Declared before ScrollTrigger.create: the callback can fire synchronously
    // during creation, which would otherwise hit the temporal dead zone.
    let lastPhase = phaseForProgress(runtime.scrollProgress);

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = Math.min(1, Math.max(0, self.progress));
        runtime.scrollProgress = p;
        const phase = phaseForProgress(p);
        if (phase !== lastPhase) {
          lastPhase = phase;
          setState({ storyPhase: phase });
        }
      },
      onRefresh: (self) => {
        runtime.scrollProgress = Math.min(1, Math.max(0, self.progress));
      },
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("resize", refresh);
    const t = window.setTimeout(refresh, 400);

    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", refresh);
      trigger.kill();
    };
  }, [containerRef, enabled]);
}
