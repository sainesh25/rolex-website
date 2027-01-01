"use client";

import { useFrame } from "@react-three/fiber";
import type { WatchNodes } from "./RolexModel";

/**
 * Illustrative movement animation: the gear train turns, the oscillating weight
 * swings and the balance wheel beats at 4 Hz (28,800 vph). This is a stylised
 * representation of a Rolex calibre, not an engineering-accurate model.
 */
export function MechanicalMovement({ nodes }: { nodes: WatchNodes }) {
  useFrame((state) => {
    const t = state.clock.elapsedTime;

    nodes.gears.forEach((gear, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = 0.45 / (1 + i * 0.55);
      gear.rotation.z = t * speed * dir;
    });

    if (nodes.rotor) {
      // Oscillating weight: biased swing like a winding rotor under gravity.
      nodes.rotor.rotation.z = Math.sin(t * 0.62) * 1.45 + Math.sin(t * 0.31) * 0.35;
    }

    if (nodes.balanceWheel) {
      nodes.balanceWheel.rotation.z = Math.sin(t * Math.PI * 2 * 4) * 2.35;
    }
  });

  return null;
}
