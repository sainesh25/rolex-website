"use client";

import { useEffect, useMemo, useState } from "react";
import { runtime, setState, type QualityTier } from "@/lib/store";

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

function detect(): GPUProfile {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const memory =
    typeof navigator !== "undefined"
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4)
      : 4;

  let gpu = "unknown";
  let webgl2 = false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    webgl2 = !!gl;
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "unknown");
      else gpu = String(gl.getParameter(gl.RENDERER) ?? "unknown");
    }
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2 = false;
  }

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
  const [profile, setProfile] = useState<GPUProfile>(() => ({
    tier: "high",
    dpr: [1, 2],
    mobile: false,
    webgpu: false,
    webgl2: true,
    gpu: "detecting",
    postprocessing: true,
    transmission: true,
    shadows: true,
    particleCount: 900,
  }));

  useEffect(() => {
    const detected = detect();
    setProfile(detected);
    setState({ quality: detected.tier, webglSupported: detected.webgl2 });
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
