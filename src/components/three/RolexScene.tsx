"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useGPUPerformance, type GPUProfile } from "@/hooks/useGPUPerformance";
import { ENVIRONMENTS } from "@/lib/environments";
import { dispatchInit, getState, runtime, setState, useExperienceState } from "@/lib/store";
import { createPedestalMaterial } from "@/shaders/underwater";
import { StudioLighting } from "./StudioLighting";
import { UnderwaterScene } from "./UnderwaterScene";
import { PostProcessing } from "./PostProcessing";
import { CameraController } from "./CameraController";
import { ModelLoader } from "./ModelLoader";

const SCENE_ENV_BY_PHASE: Record<number, keyof typeof ENVIRONMENTS> = {
  0: "studio",
  1: "studio",
  2: "midnight",
  3: "emerald",
  4: "underwater",
  5: "studio",
  6: "studio",
};

/**
 * Root WebGL scene. WebGPU is detected and reported, but the material pipeline
 * (physical transmission, anisotropy, postprocessing) runs on WebGL2 for
 * consistent photoreal results across browsers.
 */
export function RolexScene() {
  const profile = useGPUPerformance();
  // Stop rendering while the tab is hidden (no wasted GPU work in the background).
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <Canvas
      className="rolex-canvas"
      frameloop={visible ? "always" : "never"}
      dpr={profile.dpr}
      shadows={profile.shadows ? "soft" : false}
      gl={{
        antialias: profile.tier !== "low",
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
      }}
      camera={{ fov: 30, near: 0.1, far: 160, position: [2.2, 5.4, 19.5] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.6;
        gl.setClearColor(0x0b0c0f, 1);
      }}
    >
      <SceneContent profile={profile} />
    </Canvas>
  );
}

/** Signals INTERACTIVE_READY once the model is loaded and a frame has rendered. */
function ReadinessBeacon() {
  const signalled = useRef(false);

  useFrame(() => {
    if (signalled.current) return;
    const phase = getState().init.phase;
    if (phase !== "INITIALIZING_RENDERER") return;
    signalled.current = true;
    // R3F invokes useFrame before rendering; the next animation frame runs after
    // this one has been presented, so the first usable 3D frame is on screen.
    requestAnimationFrame(() => {
      runtime.firstFrameAt = performance.now();
      dispatchInit({ type: "FIRST_FRAME" });
    });
  });

  return null;
}

/** Context loss / restoration → init state machine (RECOVERING → INTERACTIVE_READY). */
function WebGLHealth() {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (event: Event) => {
      event.preventDefault();
      dispatchInit({ type: "CONTEXT_LOST", detail: "WebGL context lost" });
    };
    const onRestored = () => {
      dispatchInit({ type: "CONTEXT_RESTORED" });
    };
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost, false);
      canvas.removeEventListener("webglcontextrestored", onRestored, false);
    };
  }, [gl]);

  return null;
}

function SceneContent({ profile }: { profile: GPUProfile }) {
  return (
    <>
      <WebGLHealth />
      <ReadinessBeacon />
      <SceneBackdrop />
      <StoryDirector />
      <IntroDriver />
      <PointerTracker />
      <StudioLighting profile={profile} />
      <ModelLoader tier={profile.tier} />
      <UnderwaterScene profile={profile} />
      <Pedestal profile={profile} />
      <CameraController />
      <PostProcessing profile={profile} />
    </>
  );
}

/** Background colour + fog follow the active environment with a smooth blend. */
function SceneBackdrop() {
  const { scene } = useThree();
  const environment = useExperienceState((s) => s.environment);
  const nightMode = useExperienceState((s) => s.nightMode);

  const bg = useMemo(() => new THREE.Color("#0b0c0f"), []);
  const fog = useMemo(() => new THREE.Fog("#0b0c0f", 16, 42), []);
  const target = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    scene.background = bg;
    scene.fog = fog;
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, bg, fog]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const k = 1 - Math.exp(-dt * 2.2);
    const preset = ENVIRONMENTS[environment];
    const dim = nightMode ? 0.55 : 1;

    target.set(preset.background).multiplyScalar(dim);
    bg.lerp(target, k);
    target.set(preset.fogColor).multiplyScalar(dim);
    fog.color.lerp(target, k);
    fog.near += (preset.fogNear - fog.near) * k;
    fog.far += (preset.fogFar - fog.far) * k;
  });

  return null;
}

/** Switches lighting environments automatically as the scroll story advances. */
function StoryDirector() {
  const viewMode = useExperienceState((s) => s.viewMode);
  const phase = useExperienceState((s) => s.storyPhase);
  const environment = useExperienceState((s) => s.environment);
  const interiorFocus = useExperienceState((s) => s.interiorFocus);

  useEffect(() => {
    if (viewMode !== "story") return;
    const next = SCENE_ENV_BY_PHASE[phase];
    if (next && next !== environment) setState({ environment: next });
    // Chapter 3 (50-65%) is the mechanical-movement feature: open the case back.
    const wantInterior = phase === 3;
    if (wantInterior !== interiorFocus) setState({ interiorFocus: wantInterior });
  }, [phase, viewMode, environment, interiorFocus]);

  return null;
}

/** Drives the cinematic hero reveal (dark studio → rim light → full product). */
function IntroDriver() {
  useFrame((_, rawDelta) => {
    if (runtime.reducedMotion) {
      runtime.intro = 1;
      return;
    }
    const dt = Math.min(rawDelta, 0.05);
    runtime.intro = Math.min(1, runtime.intro + dt / 2.8);
  });
  return null;
}

function PointerTracker() {
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      runtime.pointerX = (event.clientX / w) * 2 - 1;
      runtime.pointerY = (event.clientY / h) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return null;
}

/** Lacquered display pedestal revealed for the studio finale. */
function Pedestal({ profile }: { profile: GPUProfile }) {
  const material = useMemo(() => createPedestalMaterial(), []);
  const environment = useExperienceState((s) => s.environment);
  const meshRef = useRef<THREE.Mesh>(null);
  const reveal = useRef(0);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const target = ENVIRONMENTS[environment].pedestal;
    reveal.current += (target - reveal.current) * (1 - Math.exp(-dt * 2));
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uReveal.value = reveal.current * runtime.intro;
    if (meshRef.current) meshRef.current.visible = reveal.current > 0.01;
  });

  return (
    <>
      <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.55, 0]} renderOrder={-3}>
        <planeGeometry args={[14, 14]} />
        <primitive object={material} attach="material" />
      </mesh>
      {profile.tier === "high" && (
        <ContactShadows
          position={[0, -2.5, 0]}
          scale={11}
          blur={2.6}
          opacity={0.42}
          far={4.5}
          resolution={256}
          color="#000000"
        />
      )}
    </>
  );
}
