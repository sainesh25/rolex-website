"use client";

import { useEffect, useMemo, useState } from "react";
import { runtime, setState, type QualityTier } from "@/lib/store";
import { detectWebGLSupport } from "@/lib/webgl";

export interface GPUProfile {
  tier: QualityTier;
  dpr: [number, number];
  mobile: boolean;
  webgpu: boolean;
  webgl2: boolean;
  gpu: string;
  postprocessing: boolean;
  transmission: boolean;
  shadows: boolean;
  particleCount: number;
}

export function detectGPUProfile(): GPUProfile {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const memory =
    typeof navigator !== "undefined"
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4)
      : 4;

  const support = detectWebGLSupport();
  const gpu = support.renderer;
  const webgl2 = support.webgl2;
  const webgpu = typeof navigator !== "undefined" && "gpu" in navigator;
  const weakGpu = /Mali|Adreno [1-5]|PowerVR|Intel HD Graphics [2-5]|SwiftShader|Software/i.test(gpu);

  let tier: QualityTier = "high";
  if (mobile || weakGpu || memory <= 2 || cores <= 2) tier = "low";
  else if (memory <= 4 || cores <= 4) tier = "medium";
  if (!webgl2) tier = "low";

  return {
    tier,
    dpr: tier === "high" ? [1, 2] : tier === "medium" ? [1, 1.5] : [1, 1],
    mobile,
    webgpu,
    webgl2,
    gpu,
    postprocessing: tier !== "low",
    transmission: tier !== "low",
    shadows: tier !== "low",
    particleCount: tier === "high" ? 900 : tier === "medium" ? 420 : 180,
  };
}

/** GPU capability detection + adaptive quality tier. */
export function useGPUPerformance(): GPUProfile {
  // Lazy initializer: detection runs once on the client (RolexScene is a
  // client-only dynamic import), so no setState-in-effect is needed.
  const [profile, setProfile] = useState<GPUProfile>(detectGPUProfile);

  useEffect(() => {
    setState({ quality: detectGPUProfile().tier });
    runtime.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Downgrade quality if the device sustains a low frame rate.
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = () => {
      frames += 1;
      const now = performance.now();
      if (now - last >= 2000) {
        const fps = (frames * 1000) / (now - last);
        runtime.fps = fps;
        frames = 0;
        last = now;
        setProfile((prev) => {
          if (fps < 26 && prev.tier === "high") {
            runtime.reducedMotion = runtime.reducedMotion;
            return { ...prev, tier: "medium", dpr: [1, 1.5], particleCount: 420 };
          }
          if (fps < 20 && prev.tier === "medium") {
            return { ...prev, tier: "low", dpr: [1, 1], postprocessing: false, particleCount: 180 };
          }
          return prev;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return useMemo(() => profile, [profile]);
}
