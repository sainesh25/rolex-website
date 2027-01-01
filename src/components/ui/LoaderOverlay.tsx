"use client";

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { isLoaderVisible, type InitPhase } from "@/lib/initMachine";
import { useExperienceState } from "@/lib/store";

const CAPTIONS: Partial<Record<InitPhase, string>> = {
  INITIALIZING: "Preparing the experience",
  CHECKING_CAPABILITIES: "Checking graphics support",
  LOADING_ASSETS: "Loading the Submariner",
  INITIALIZING_RENDERER: "Calibrating studio lighting",
  RECOVERING: "Restoring the 3D view",
};

/**
 * Loading overlay driven by the init state machine. It is shown only for
 * loading/recovering phases and is removed from the DOM (not merely hidden) once
 * the experience reaches INTERACTIVE_READY, FALLBACK_READY or ERROR, so it can
 * never intercept pointer events or trap focus.
 */
export function LoaderOverlay() {
  const phase = useExperienceState((s) => s.init.phase);
  const { progress } = useProgress();
  const visible = isLoaderVisible(phase);
  const [mounted, setMounted] = useState(true);

  // Remount (via key) on retry brings the overlay back; here we only handle
  // the fade-out delay after the init state machine leaves the loading phases.
  useEffect(() => {
    if (visible) return;
    const id = window.setTimeout(() => setMounted(false), 650);
    return () => window.clearTimeout(id);
  }, [visible]);

  useEffect(() => {
    if (visible) return;
    // Belt and braces: never leave the overlay blocking interaction.
    document.body.classList.remove("loader-active");
  }, [visible]);

  useEffect(() => {
    document.body.classList.toggle("loader-active", visible);
    return () => document.body.classList.remove("loader-active");
  }, [visible]);

  if (!mounted) return null;

  let value = Math.max(4, Math.min(100, Math.round(progress)));
  if (phase === "INITIALIZING" || phase === "CHECKING_CAPABILITIES") value = Math.min(value, 8);
  if (phase === "INITIALIZING_RENDERER" || phase === "RECOVERING") value = 100;

  return (
    <div
      className={`loader${visible ? "" : " is-done"}`}
      role="status"
      aria-live="polite"
      aria-busy={visible}
      data-testid="loader"
      data-phase={phase}
      data-visible={visible ? "true" : "false"}
    >
      <div className="loader-inner">
        <p className="loader-mark">SUBMARINER</p>
        <p className="loader-caption">{CAPTIONS[phase] ?? "Loading"}</p>
        <div className="loader-bar" aria-hidden="true">
          <span style={{ width: `${value}%` }} />
        </div>
        <p className="loader-value">{value}%</p>
      </div>
    </div>
  );
}
