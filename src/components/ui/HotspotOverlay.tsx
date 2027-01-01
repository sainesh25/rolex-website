"use client";

import { useEffect, useRef } from "react";
import {
  HOTSPOTS,
  hotspotScreen,
  hotspotsVisible,
} from "@/components/three/WatchHotspots";
import { useExperienceState } from "@/lib/store";

/** DOM annotation labels positioned from the projected 3D anchor points. */
export function HotspotOverlay() {
  const viewMode = useExperienceState((s) => s.viewMode);
  const phase = useExperienceState((s) => s.storyPhase);
  const exploded = useExperienceState((s) => s.exploded);
  const show = hotspotsVisible(viewMode, phase, exploded);
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      for (let i = 0; i < HOTSPOTS.length; i++) {
        const el = refs.current[i];
        const slot = hotspotScreen[i];
        if (!el) continue;
        el.style.transform = `translate3d(${slot.x.toFixed(1)}px, ${slot.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = show && slot.visible ? "1" : "0";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show]);

  return (
    <div className="hotspot-layer" aria-hidden="true">
      {HOTSPOTS.map((spot, index) => (
        <div
          key={spot.id}
          className="hotspot"
          ref={(el) => {
            refs.current[index] = el;
          }}
        >
          <span className="hotspot-dot" />
          <div className="hotspot-label">
            <strong>{spot.label}</strong>
            <em>{spot.detail}</em>
          </div>
        </div>
      ))}
    </div>
  );
}
