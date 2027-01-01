"use client";

import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { runtime, useExperienceState } from "@/lib/store";

// Ref handle type straight from the drei component, so no direct dependency on
// its transitive `three-stdlib` package is needed (pnpm does not hoist it).
type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;

interface CamKey {
  p: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/**
 * Camera choreography for the scroll story. Keyframes are sampled with
 * smoothstep easing so the camera never jumps when scrolling either way.
 */
const CAM_KEYS: CamKey[] = [
  { p: 0.0, pos: [0.0, 0.95, 10.6], target: [0, 0.1, 0], fov: 30 },
  { p: 0.15, pos: [2.9, 1.7, 8.7], target: [0, 0.15, 0], fov: 30 },
  { p: 0.235, pos: [1.05, 0.62, 4.55], target: [0.22, 0.12, 0.62], fov: 26 },
  { p: 0.3, pos: [2.1, 1.4, 7.6], target: [0, 0.1, 0.35], fov: 28 },
  { p: 0.4, pos: [3.5, 2.3, 8.9], target: [0, 0.1, 0.4], fov: 30 },
  { p: 0.5, pos: [2.6, 1.4, 9.6], target: [0, 0.05, 0.35], fov: 30 },
  { p: 0.545, pos: [8.2, -1.6, 1.6], target: [0, 0.0, -0.6], fov: 30 },
  { p: 0.6, pos: [-3.6, -2.0, -9.2], target: [0, 0.3, -1.15], fov: 30 },
  { p: 0.65, pos: [-1.6, 0.9, 9.6], target: [0, 0.1, 0], fov: 32 },
  { p: 0.8, pos: [1.9, 1.4, 9.1], target: [0, 0.1, 0], fov: 30 },
  { p: 0.9, pos: [0.5, 1.05, 9.7], target: [0, 0.2, 0], fov: 30 },
  { p: 1.0, pos: [0.0, 1.15, 8.7], target: [0, 0.35, 0], fov: 30 },
];

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function sampleCamera(p: number, outPos: THREE.Vector3, outTarget: THREE.Vector3): number {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1].p) i += 1;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[i + 1];
  const t = smoothstep(THREE.MathUtils.clamp((p - a.p) / Math.max(b.p - a.p, 1e-5), 0, 1));
  outPos.set(
    THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
    THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
    THREE.MathUtils.lerp(a.pos[2], b.pos[2], t),
  );
  outTarget.set(
    THREE.MathUtils.lerp(a.target[0], b.target[0], t),
    THREE.MathUtils.lerp(a.target[1], b.target[1], t),
    THREE.MathUtils.lerp(a.target[2], b.target[2], t),
  );
  return THREE.MathUtils.lerp(a.fov, b.fov, t);
}

export type InspectView = "front" | "back" | "side" | "movement" | "top" | "reset";

const INSPECT_VIEWS: Record<InspectView, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 0.2, 8.6], target: [0, 0, 0.2] },
  side: { pos: [8.2, 0.9, 2.2], target: [0, 0, 0] },
  back: { pos: [0.6, 0.6, -8.6], target: [0, 0, -0.4] },
  top: { pos: [0.2, 8.4, 2.6], target: [0, 0, 0] },
  movement: { pos: [-2.4, -1.4, -8.6], target: [0, 0.32, -1.15] },
  reset: { pos: [0, 0.2, 8.6], target: [0, 0, 0.2] },
};

let pendingView: InspectView | null = null;
const pendingNudge = { theta: 0, phi: 0, zoom: 0 };

/** Request a camera preset for the inspection mode (called from UI controls). */
export function requestInspectView(view: InspectView): void {
  pendingView = view;
}

/** Keyboard orbit nudge (radians / zoom scale) for accessible inspection. */
export function nudgeInspectCamera(theta: number, phi: number, zoom = 0): void {
  pendingNudge.theta += theta;
  pendingNudge.phi += phi;
  pendingNudge.zoom += zoom;
}

export function CameraController() {
  const { camera } = useThree();
  const viewMode = useExperienceState((s) => s.viewMode);
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const currentTarget = useMemo(() => new THREE.Vector3(0, 0.1, 0), []);
  const introStart = useMemo(() => new THREE.Vector3(2.2, 5.4, 19.5), []);
  const viewPos = useMemo(() => new THREE.Vector3(), []);
  const viewTarget = useMemo(() => new THREE.Vector3(), []);
  const transition = useRef(0);

  useEffect(() => {
    if (viewMode !== "inspect") return;
    transition.current = 1;
    // Deep links set a pending view before inspect mode mounts; keep it.
    if (!pendingView) requestInspectView("reset");
  }, [viewMode]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const persp = camera as THREE.PerspectiveCamera;

    if (viewMode === "inspect") {
      const controls = controlsRef.current;
      if (pendingView) {
        const v = INSPECT_VIEWS[pendingView];
        viewPos.set(...v.pos);
        viewTarget.set(...v.target);
        pendingView = null;
        transition.current = 0;
      }
      if (controls && transition.current < 1) {
        transition.current = Math.min(1, transition.current + dt / 0.85);
        const t = easeOutCubic(transition.current);
        camera.position.lerp(viewPos, t * 0.35 + 0.02);
        controls.target.lerp(viewTarget, t * 0.35 + 0.02);
        controls.update();
      }
      if (
        controls &&
        (pendingNudge.theta !== 0 || pendingNudge.phi !== 0 || pendingNudge.zoom !== 0)
      ) {
        const offset = camera.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta += pendingNudge.theta;
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi + pendingNudge.phi,
          0.16,
          Math.PI - 0.16,
        );
        spherical.radius = THREE.MathUtils.clamp(
          spherical.radius * (1 + pendingNudge.zoom),
          3.3,
          17,
        );
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);
        pendingNudge.theta = 0;
        pendingNudge.phi = 0;
        pendingNudge.zoom = 0;
        controls.update();
      }
      const fovTarget = 32;
      persp.fov += (fovTarget - persp.fov) * (1 - Math.exp(-dt * 4));
      persp.updateProjectionMatrix();
      return;
    }

    // ---- scroll story camera ----
    const p = runtime.scrollProgress;
    const fov = sampleCamera(p, desiredPos, desiredTarget);

    const reveal = runtime.reducedMotion ? 1 : easeOutCubic(runtime.intro);
    desiredPos.lerpVectors(introStart, desiredPos, reveal);

    // Cursor parallax (subtle, physically plausible).
    const parallax = 0.45 * reveal;
    desiredPos.x += runtime.pointerX * parallax;
    desiredPos.y += -runtime.pointerY * parallax * 0.6;

    const k = 1 - Math.exp(-dt * 4.2);
    camera.position.lerp(desiredPos, k);
    currentTarget.lerp(desiredTarget, k);
    camera.lookAt(currentTarget);

    persp.fov += (fov - persp.fov) * k;
    persp.updateProjectionMatrix();
  });

  if (viewMode !== "inspect") return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.7}
      zoomSpeed={0.85}
      minDistance={3.3}
      maxDistance={17}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI - 0.12}
      target={[0, 0, 0.2]}
    />
  );
}
