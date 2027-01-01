import * as THREE from "three";
import { NODE } from "./modelBuilder";

export interface ExplodeChannel {
  name: string;
  offset: [number, number, number];
  rotation?: [number, number, number];
  /** Distance along the offset vector, or a fraction for sub-sequences. */
  sequence?: [number, number];
}

/**
 * Exploded-view layout: components separate along the watch axis (Z) with the
 * bracelet and crown swinging clear so every layer can be inspected.
 */
export const EXPLODE_CHANNELS: ExplodeChannel[] = [
  { name: NODE.cyclops, offset: [0, 0, 1.85], sequence: [0.0, 0.6] },
  { name: NODE.crystal, offset: [0, 0, 1.38], sequence: [0.05, 0.7] },
  { name: NODE.bezel, offset: [0, 0, 0.92], sequence: [0.1, 0.8] },
  { name: NODE.hands, offset: [0, 0, 0.5], sequence: [0.15, 0.85] },
  { name: NODE.dial, offset: [0, 0, 0.22], sequence: [0.2, 0.9] },
  { name: NODE.movement, offset: [0, 0, -0.95], sequence: [0.05, 0.75] },
  // Oscillating weight floats clear of the bridges so the movement can be read.
  { name: "Rotor", offset: [0, 0, -0.3], sequence: [0.05, 0.7] },
  { name: NODE.caseBack, offset: [0, 0, -1.6], sequence: [0.0, 0.65] },
  { name: NODE.crown, offset: [0.95, 0, 0], sequence: [0.2, 0.9] },
  { name: NODE.crownGuards, offset: [0.42, 0, 0], sequence: [0.25, 0.95] },
  { name: NODE.leftLinks, offset: [0, 0.85, -0.45], sequence: [0.1, 0.8] },
  { name: NODE.rightLinks, offset: [0, -0.85, -0.45], sequence: [0.1, 0.8] },
  { name: NODE.clasp, offset: [0, 0, -0.85], sequence: [0.15, 0.85] },
];

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Exploded-view amount for a scroll position (assemble → explode → reassemble). */
export function storyExplode(p: number): number {
  if (p < 0.3) return 0;
  if (p < 0.44) return smoothstep((p - 0.3) / 0.14);
  if (p < 0.8) return 1;
  if (p < 0.9) return 1 - smoothstep((p - 0.8) / 0.1);
  return 0;
}

export interface ExplodeTarget {
  node: THREE.Object3D;
  base: THREE.Vector3;
  offset: THREE.Vector3;
  sequence: [number, number];
}

export function collectExplodeTargets(root: THREE.Object3D): ExplodeTarget[] {
  const targets: ExplodeTarget[] = [];
  for (const channel of EXPLODE_CHANNELS) {
    const node = root.getObjectByName(channel.name);
    if (!node) continue;
    targets.push({
      node,
      base: node.position.clone(),
      offset: new THREE.Vector3(...channel.offset),
      sequence: channel.sequence ?? [0, 1],
    });
  }
  return targets;
}

/** Apply an exploded-view amount (0 = assembled, 1 = fully separated). */
export function applyExplode(targets: ExplodeTarget[], amount: number): void {
  for (const t of targets) {
    const [a, b] = t.sequence;
    const local = THREE.MathUtils.clamp((amount - a) / Math.max(b - a, 1e-4), 0, 1);
    const eased = smoothstep(local);
    t.node.position.copy(t.base).addScaledVector(t.offset, eased);
  }
}
