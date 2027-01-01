"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  buildParticles,
  createCausticsMaterial,
  createGodRayMaterial,
  createParticleMaterial,
} from "@/shaders/underwater";
import { ENVIRONMENTS } from "@/lib/environments";
import { useExperienceState } from "@/lib/store";
import type { GPUProfile } from "@/hooks/useGPUPerformance";

/**
 * Underwater chapter: procedural caustics, volumetric light shafts and drifting
 * marine snow. Everything fades out again when the environment changes, so the
 * scene stays cheap outside the underwater chapter.
 */
export function UnderwaterScene({ profile }: { profile: GPUProfile }) {
  const environment = useExperienceState((s) => s.environment);
  const underwater = ENVIRONMENTS[environment].underwater;

  const causticsFront = useMemo(() => createCausticsMaterial(), []);
  const causticsBack = useMemo(() => createCausticsMaterial(), []);
  const godRays = useMemo(() => createGodRayMaterial(), []);
  const particles = useMemo(() => createParticleMaterial(), []);
  const particleGeo = useMemo(() => buildParticles(profile.particleCount), [profile.particleCount]);

  const mix = useRef(0);

  // Release GPU resources when the scene unmounts.
  useEffect(() => {
    return () => {
      causticsFront.dispose();
      causticsBack.dispose();
      godRays.dispose();
      particles.dispose();
      particleGeo.dispose();
    };
  }, [causticsFront, causticsBack, godRays, particles, particleGeo]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    mix.current += (underwater - mix.current) * (1 - Math.exp(-dt * 1.8));
    const m = mix.current;

    causticsFront.uniforms.uTime.value = t;
    causticsFront.uniforms.uIntensity.value = m * 0.55;
    causticsBack.uniforms.uTime.value = t * 0.8 + 4;
    causticsBack.uniforms.uIntensity.value = m * 0.9;
    godRays.uniforms.uTime.value = t;
    godRays.uniforms.uIntensity.value = m * 0.85;
    particles.uniforms.uTime.value = t;
    particles.uniforms.uOpacity.value = m * 0.9;
    particles.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
  });

  const visible = underwater > 0;

  return (
    <group>
      {/* God rays behind the watch (depthTest off so they read as atmosphere). */}
      <mesh position={[0, 1.2, -9]} renderOrder={-2} visible={visible}>
        <planeGeometry args={[34, 26]} />
        <primitive object={godRays} attach="material" />
      </mesh>

      {/* Caustic light card in front of the watch. */}
      <mesh position={[0, 0.2, 2.4]} renderOrder={6} visible={visible}>
        <planeGeometry args={[9, 9]} />
        <primitive object={causticsFront} attach="material" />
      </mesh>

      {/* Large caustic pool behind the watch. */}
      <mesh position={[0, -0.6, -4.2]} renderOrder={-1} visible={visible}>
        <planeGeometry args={[18, 18]} />
        <primitive object={causticsBack} attach="material" />
      </mesh>

      <points frustumCulled={false} visible={visible}>
        <primitive object={particleGeo} attach="geometry" />
        <primitive object={particles} attach="material" />
      </points>
    </group>
  );
}
