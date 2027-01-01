"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  Noise,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, type BloomEffect, type DepthOfFieldEffect } from "postprocessing";
import { ENVIRONMENTS } from "@/lib/environments";
import { runtime, useExperienceState } from "@/lib/store";
import type { GPUProfile } from "@/hooks/useGPUPerformance";

/**
 * Selective post pipeline. Mobile / low-tier devices skip the composer entirely
 * (the scene renders directly to the canvas), mid tier keeps bloom + grain, and
 * the high tier adds depth of field + ambient occlusion.
 */
export function PostProcessing({ profile }: { profile: GPUProfile }) {
  const environment = useExperienceState((s) => s.environment);
  const nightMode = useExperienceState((s) => s.nightMode);
  const viewMode = useExperienceState((s) => s.viewMode);
  const bloomRef = useRef<BloomEffect>(null);
  const dofRef = useRef<DepthOfFieldEffect>(null);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const k = 1 - Math.exp(-dt * 3);
    const preset = ENVIRONMENTS[environment];
    const bloom = bloomRef.current;
    if (bloom) {
      const target = preset.bloom * (nightMode ? 1.3 : 1) * (0.6 + 0.4 * runtime.intro);
      bloom.intensity += (target - bloom.intensity) * k;
    }
    const dof = dofRef.current;
    if (dof) {
      // Depth of field is a macro-only accent. The postprocessing CoC material
      // takes WORLD units, so focus on the watch's actual view distance and keep
      // the rest of the range wide enough that the product stays razor sharp.
      const p = runtime.scrollProgress;
      const macro = p > 0.15 && p < 0.3 && viewMode === "story";
      const distance = state.camera.position.length();
      const coc = dof.cocMaterial;
      coc.focusDistance = distance;
      coc.focusRange = Math.max(1.6, distance * 0.55);
      const target = macro ? 4.0 : 0.0;
      dof.bokehScale += (target - dof.bokehScale) * k;
    }
  });

  if (!profile.postprocessing) return null;

  return (
    <EffectComposer multisampling={profile.tier === "high" ? 4 : 0} enableNormalPass={false}>
      <Bloom
        ref={bloomRef}
        mipmapBlur
        intensity={0.35}
        luminanceThreshold={0.78}
        luminanceSmoothing={0.2}
        radius={0.58}
      />
      {profile.tier === "high" ? (
        <DepthOfField ref={dofRef} focusDistance={8} focusRange={4} bokehScale={0} height={480} />
      ) : (
        <></>
      )}
      <Vignette offset={0.28} darkness={environment === "daylight" ? 0.28 : 0.52} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.03} />
    </EffectComposer>
  );
}
