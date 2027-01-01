"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { ENVIRONMENTS } from "@/lib/environments";
import { runtime, useExperienceState } from "@/lib/store";
import type { GPUProfile } from "@/hooks/useGPUPerformance";

/**
 * Procedural studio lighting: direct light rig + a locally generated HDRI-style
 * environment built from Lightformers (no external HDR downloads).
 */
export function StudioLighting({ profile }: { profile: GPUProfile }) {
  const environment = useExperienceState((s) => s.environment);
  const nightMode = useExperienceState((s) => s.nightMode);
  const interiorFocus = useExperienceState((s) => s.interiorFocus);
  const preset = ENVIRONMENTS[environment];

  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.SpotLight>(null);
  const fillRef = useRef<THREE.PointLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  // Movement inspection rig: illuminates the calibre from the case-back side.
  const interiorKeyRef = useRef<THREE.DirectionalLight>(null);
  const interiorSideRef = useRef<THREE.PointLight>(null);
  const interiorWarmRef = useRef<THREE.PointLight>(null);
  const interiorLevel = useRef(0);
  const { scene, gl } = useThree();

  // Start from the preset that is active on mount so there is no flash.
  useEffect(() => {
    if (keyRef.current) keyRef.current.intensity = 0;
    if (rimRef.current) rimRef.current.intensity = 0;
  }, [environment]);

  const tmp = useMemo(
    () => ({
      c1: new THREE.Color(),
      c2: new THREE.Color(),
      c3: new THREE.Color(),
      c4: new THREE.Color(),
    }),
    [],
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const k = 1 - Math.exp(-dt * 2.4); // exponential smoothing
    const reveal = runtime.reducedMotion ? 1 : runtime.intro;
    const dim = nightMode ? 0.35 : 1;

    // Key light: sweeps in during the intro reveal.
    const key = keyRef.current;
    if (key) {
      tmp.c1.set(preset.key.color);
      key.color.lerp(tmp.c1, k);
      key.intensity += (preset.key.intensity * reveal * dim - key.intensity) * k;
      const sweep = (1 - reveal) * -6;
      key.position.set(preset.key.position[0] + sweep, preset.key.position[1], preset.key.position[2]);
    }

    // Rim light: the moving silhouette reveal during the hero animation.
    const rim = rimRef.current;
    if (rim) {
      tmp.c2.set(preset.rim.color);
      rim.color.lerp(tmp.c2, k);
      rim.intensity += (preset.rim.intensity * (0.35 + 0.65 * reveal) * dim - rim.intensity) * k;
      rim.position.set(preset.rim.position[0] - (1 - reveal) * 9, preset.rim.position[1], preset.rim.position[2]);
    }

    const fill = fillRef.current;
    if (fill) {
      tmp.c3.set(preset.fill.color);
      fill.color.lerp(tmp.c3, k);
      fill.intensity += (preset.fill.intensity * reveal * dim - fill.intensity) * k;
    }

    const ambient = ambientRef.current;
    if (ambient) {
      tmp.c4.set(preset.ambient.color);
      ambient.color.lerp(tmp.c4, k);
      ambient.intensity += (preset.ambient.intensity * (0.25 + 0.75 * reveal) * dim - ambient.intensity) * k;
    }

    const spot = spotRef.current;
    if (spot) {
      const target = preset.key.intensity * 0.55 * preset.pedestal * reveal;
      spot.intensity += (target - spot.intensity) * k;
    }

    const envTarget = preset.envIntensity * dim * (0.4 + 0.6 * reveal);
    scene.environmentIntensity =
      (scene.environmentIntensity ?? 1) + (envTarget - (scene.environmentIntensity ?? 1)) * k;

    const exposureTarget = preset.exposure * (0.55 + 0.45 * reveal);
    gl.toneMappingExposure += (exposureTarget - gl.toneMappingExposure) * k;

    // Interior rig fades in when the movement is being inspected.
    interiorLevel.current += ((interiorFocus ? 1 : 0) - interiorLevel.current) * (1 - Math.exp(-dt * 3));
    const iv = interiorLevel.current * (nightMode ? 0.75 : 1);
    if (interiorKeyRef.current) interiorKeyRef.current.intensity = 1.3 * iv;
    if (interiorSideRef.current) interiorSideRef.current.intensity = 2.6 * iv;
    if (interiorWarmRef.current) interiorWarmRef.current.intensity = 2.0 * iv;
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={preset.ambient.intensity * 0.3} />
      <directionalLight
        ref={keyRef}
        position={preset.key.position}
        intensity={0}
        castShadow={profile.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <spotLight
        ref={rimRef}
        position={preset.rim.position}
        angle={0.85}
        penumbra={1}
        intensity={0}
        distance={40}
        decay={1.4}
      />
      <pointLight ref={fillRef} position={preset.fill.position} intensity={0} distance={30} decay={1.6} />

      {/* Movement inspection rig (case-back side, -Z). */}
      <directionalLight ref={interiorKeyRef} position={[3.4, 4.6, -9.5]} intensity={0} />
      <pointLight
        ref={interiorSideRef}
        position={[-4.6, 2.4, -4.2]}
        color="#bcd4ff"
        intensity={0}
        distance={26}
        decay={1.5}
      />
      <pointLight
        ref={interiorWarmRef}
        position={[4.0, -3.0, -3.9]}
        color="#ffe6c2"
        intensity={0}
        distance={26}
        decay={1.5}
      />

      <spotLight
        ref={spotRef}
        position={[0, 8.5, 4]}
        angle={0.55}
        penumbra={0.9}
        intensity={0}
        distance={30}
        decay={1.5}
        castShadow={profile.shadows}
      />

      <Environment key={`${environment}-${nightMode ? "n" : "d"}`} resolution={profile.tier === "low" ? 128 : 256} frames={1}>
        <color attach="background" args={["#000000"]} />
        <Lightformer
          form="rect"
          intensity={2.4}
          color={preset.lightformers[0]}
          scale={[12, 7, 1]}
          position={[0, 10, 1.5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color={preset.lightformers[1]}
          scale={[3.2, 14, 1]}
          position={[-11, 2.5, 3]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color={preset.lightformers[2]}
          scale={[3.2, 14, 1]}
          position={[11, 1, -2.5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={3.2}
          color={preset.lightformers[3]}
          scale={[7, 7, 1]}
          position={[-6, 3.5, -11]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.7}
          color={preset.lightformers[0]}
          scale={[9, 9, 1]}
          position={[0, -2, 12]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={2.1}
          color={preset.lightformers[0]}
          scale={[4, 4, 1]}
          position={[5, 5.5, 8]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={1.2}
          color={preset.lightformers[1]}
          scale={[5, 5, 1]}
          position={[-6.5, -4, 7]}
          target={[0, 0, 0]}
        />
        {/* Rear softbox: gives the movement and case back real reflections. */}
        <Lightformer
          form="rect"
          intensity={1.15}
          color={preset.lightformers[1]}
          scale={[13, 8, 1]}
          position={[0, 1.5, -12]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={1.35}
          color={preset.lightformers[0]}
          scale={[4, 4, 1]}
          position={[6, -4, -8]}
          target={[0, 0, 0]}
        />
      </Environment>
    </>
  );
}
