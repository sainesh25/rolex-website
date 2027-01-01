"use client";

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useExperienceState } from "@/lib/store";

/** Progressive asset loading overlay for the GLB + procedural textures. */
export function LoaderOverlay() {
  const { progress } = useProgress();
  const loaded = useExperienceState((s) => s.loaded);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    const id = window.setTimeout(() => setDismissed(true), 700);
    return () => window.clearTimeout(id);
  }, [loaded]);

  if (dismissed) return null;

  const value = loaded ? 100 : Math.max(6, Math.round(progress));

  return (
    <div className={`loader${loaded ? " is-done" : ""}`} role="status" aria-live="polite">
      <div className="loader-inner">
        <p className="loader-mark">SUBMARINER</p>
        <p className="loader-caption">Calibrating studio lighting</p>
        <div className="loader-bar" aria-hidden="true">
          <span style={{ width: `${value}%` }} />
        </div>
        <p className="loader-value">{value}%</p>
      </div>
    </div>
  );
}
