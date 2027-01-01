"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { WatchMaterialSet } from "@/lib/watch/materials";
import { collectExplodeTargets } from "@/lib/watch/explode";
import { ENVIRONMENTS } from "@/lib/environments";
import { runtime, useExperienceState } from "@/lib/store";
import { WatchHands } from "./WatchHands";
import { MechanicalMovement } from "./MechanicalMovement";
import { ExplodedView } from "./ExplodedView";
import { WatchHotspots } from "./WatchHotspots";

export interface WatchNodes {
  root: THREE.Object3D;
  bezel: THREE.Object3D | null;
  crystal: THREE.Object3D | null;
  cyclops: THREE.Object3D | null;
  dial: THREE.Object3D | null;
  dateWheel: THREE.Object3D | null;
  hourHand: THREE.Object3D | null;
  minuteHand: THREE.Object3D | null;
  secondHand: THREE.Object3D | null;
  movement: THREE.Object3D | null;
  gears: THREE.Object3D[];
  rotor: THREE.Object3D | null;
  balanceWheel: THREE.Object3D | null;
  caseBack: THREE.Object3D | null;
  crown: THREE.Object3D | null;
  bracelet: THREE.Object3D | null;
}

function collectNodes(root: THREE.Object3D): WatchNodes {
  const find = (name: string) => root.getObjectByName(name) ?? null;
  const gears: THREE.Object3D[] = [];
  for (let i = 1; i <= 8; i++) {
    const g = find(`Gear${i}`);
    if (g) gears.push(g);
  }
  return {
    root,
    bezel: find("Bezel"),
    crystal: find("SapphireCrystal"),
    cyclops: find("CyclopsLens"),
    dial: find("Dial"),
    dateWheel: find("DateWheel"),
    hourHand: find("HourHand"),
    minuteHand: find("MinuteHand"),
    secondHand: find("SecondHand"),
    movement: find("MechanicalMovement"),
    gears,
    rotor: find("Rotor"),
    balanceWheel: find("BalanceWheel"),
    caseBack: find("CaseBack"),
    crown: find("WindingCrown"),
    bracelet: find("Bracelet"),
  };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

interface RolexModelProps {
  watchRoot: THREE.Object3D;
  materials: WatchMaterialSet;
}

/**
 * The 3D Submariner: binds every animated subsystem onto the loaded model
 * (hands, movement, explode, bezel, lume) and handles float / intro motion.
 */
export function RolexModel({ watchRoot, materials }: RolexModelProps) {
  const nodes = useMemo(() => collectNodes(watchRoot), [watchRoot]);
  const targets = useMemo(() => collectExplodeTargets(watchRoot), [watchRoot]);

  const environment = useExperienceState((s) => s.environment);
  const nightMode = useExperienceState((s) => s.nightMode);
  const interiorFocus = useExperienceState((s) => s.interiorFocus);
  const bezelTurns = useExperienceState((s) => s.bezelTurns);
  const autoRotate = useExperienceState((s) => s.autoRotate);
  const viewMode = useExperienceState((s) => s.viewMode);

  const group = useRef<THREE.Group>(null);
  const bezelAngle = useRef(0);
  const lumeLevel = useRef(0.1);
  const rotY = useRef(-0.55);
  const rotX = useRef(0);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 5);
    const preset = ENVIRONMENTS[environment];
    const reduced = runtime.reducedMotion;
    const intro = reduced ? 1 : easeOutCubic(runtime.intro);
    const p = runtime.scrollProgress;

    // ---- body motion: intro rotation + slow story rotation + float + parallax
    let targetRotY: number;
    let targetRotX: number;
    if (viewMode === "inspect") {
      targetRotY = autoRotate ? t * 0.16 : 0;
      targetRotX = 0;
      rotY.current = targetRotY; // orbit controls own the view; no lag
    } else {
      const storyRotY = -0.55 + 1.05 * smoothstep(clamp01(p / 0.5));
      targetRotY =
        storyRotY +
        (1 - intro) * 1.35 +
        runtime.pointerX * 0.16 * intro;
      targetRotX = -runtime.pointerY * 0.1 * intro + Math.sin(t * 0.45) * 0.035;
      rotY.current += (targetRotY - rotY.current) * k;
    }
    rotX.current += (targetRotX - rotX.current) * k;

    const g = group.current;
    if (g) {
      g.rotation.y = rotY.current;
      g.rotation.x = rotX.current;
      const floatY = reduced ? 0 : Math.sin(t * 0.55) * 0.07;
      const floatX = reduced ? 0 : Math.sin(t * 0.37 + 1.2) * 0.04;
      g.position.y += (preset.pedestal * 0.34 + floatY - g.position.y) * k;
      g.position.x += (floatX - g.position.x) * k;
      const scale = 0.86 + 0.14 * intro;
      g.scale.setScalar(g.scale.x + (scale - g.scale.x) * k);
    }

    // ---- rotating bezel (inspection mode) ----
    if (nodes.bezel) {
      const target = bezelTurns * Math.PI * 2;
      bezelAngle.current += (target - bezelAngle.current) * k;
      nodes.bezel.rotation.z = -bezelAngle.current;
    }

    // ---- luminous material response ----
    const lumeTarget =
      (preset.lume * 2.6 + 0.06) * (nightMode ? 1.8 : 1) * (0.35 + 0.65 * intro);
    lumeLevel.current += (lumeTarget - lumeLevel.current) * k;
    materials.lume.emissiveIntensity = lumeLevel.current;

    // ---- movement inspection: lift the solid case back away and dim the bracelet
    if (nodes.caseBack) nodes.caseBack.visible = !interiorFocus;
    if (nodes.bracelet) nodes.bracelet.visible = !interiorFocus;
  });

  return (
    <group ref={group}>
      <primitive object={watchRoot} />
      <WatchHotspots />
      <WatchHands nodes={nodes} />
      <MechanicalMovement nodes={nodes} />
      <ExplodedView targets={targets} />
    </group>
  );
}
