"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { HOTSPOTS, hotspotScreen, hotspotsVisible } from "@/lib/hotspots";
import { useExperienceState } from "@/lib/store";

export { HOTSPOTS, hotspotScreen, hotspotsVisible } from "@/lib/hotspots";
export type { Hotspot, HotspotProjection } from "@/lib/hotspots";

/**
 * Projects the annotation anchor points of the rotating watch group into screen
 * space every frame. The DOM labels are rendered by <HotspotOverlay />, which
 * reads the shared buffer from lib/hotspots without importing the renderer.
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
