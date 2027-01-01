"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useExperienceState } from "@/lib/store";

interface Hotspot {
  id: string;
  label: string;
  detail: string;
  position: [number, number, number];
}

/** Annotations shown during the exploded / movement chapters and in inspection. */
export const HOTSPOTS: Hotspot[] = [
  {
    id: "crystal",
    label: "Sapphire crystal",
    detail: "Cyclops lens over the date aperture",
    position: [0.0, 0.35, 1.92],
  },
  {
    id: "bezel",
    label: "Cerachrom bezel",
    detail: "60-minute diver's scale, platinum-coated numerals",
    position: [1.75, 0.6, 1.45],
  },
  {
    id: "hands",
    label: "Mercedes hands",
    detail: "Hour, minute and sweeping seconds, Chromalight filled",
    position: [-1.2, 0.9, 1.02],
  },
  {
    id: "dial",
    label: "Lacquer dial",
    detail: "Applied hour markers in 18 ct gold settings",
    position: [-1.5, -0.9, 0.78],
  },
  {
    id: "case",
    label: "Oyster case",
    detail: "41 mm Oystersteel, screw-down case back, 300 m",
    position: [-2.5, 0.2, -0.35],
  },
  {
    id: "movement",
    label: "Perpetual calibre",
    detail: "Illustrative movement with oscillating weight",
    position: [1.2, -0.75, -1.7],
  },
  {
    id: "bracelet",
    label: "Oyster bracelet",
    detail: "Three-link, polished centre links, folding clasp",
    position: [0.0, 2.35, -0.9],
  },
];

export interface HotspotProjection {
  x: number;
  y: number;
  visible: boolean;
}

/** Screen-space projections written by the 3D scene and read by <HotspotOverlay />. */
export const hotspotScreen: HotspotProjection[] = HOTSPOTS.map(() => ({
  x: 0,
  y: 0,
  visible: false,
}));

export function hotspotsVisible(
  viewMode: string,
  phase: number,
  exploded: boolean,
): boolean {
  return (
    (viewMode === "story" && (phase === 2 || phase === 3)) ||
    (viewMode === "inspect" && exploded)
  );
}

/**
 * Projects the annotation anchor points of the rotating watch group into screen
 * space every frame. The DOM labels are rendered by <HotspotOverlay />.
 */
export function WatchHotspots() {
  const { camera, size } = useThree();
  const viewMode = useExperienceState((s) => s.viewMode);
  const phase = useExperienceState((s) => s.storyPhase);
  const exploded = useExperienceState((s) => s.exploded);
  const show = hotspotsVisible(viewMode, phase, exploded);
  const groupRef = useRef<THREE.Group>(null);
  const vec = useRef(new THREE.Vector3());

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    if (!show) {
      for (const slot of hotspotScreen) slot.visible = false;
      return;
    }
    group.updateWorldMatrix(true, false);
    for (let i = 0; i < HOTSPOTS.length; i++) {
      const slot = hotspotScreen[i];
      vec.current.set(...HOTSPOTS[i].position).applyMatrix4(group.matrixWorld).project(camera);
      slot.visible = vec.current.z < 1;
      slot.x = (vec.current.x * 0.5 + 0.5) * size.width;
      slot.y = (-vec.current.y * 0.5 + 0.5) * size.height;
    }
  });

  return <group ref={groupRef} />;
}
