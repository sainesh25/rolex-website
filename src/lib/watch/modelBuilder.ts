import * as THREE from "three";
import { buildWatchHierarchy } from "./parts.ts";
import type { PartDef } from "./parts.ts";

export const WATCH_MODEL_URL = "/models/rolex-submariner.glb";
export const WATCH_ROOT_NAME = "RolexSubmariner";

/**
 * Stand-in PBR materials. Used when exporting the GLB (so any viewer shows a
 * sensible watch) and re-bound at runtime to the full procedural material set.
 */
export function createFallbackMaterials(): Record<string, THREE.MeshPhysicalMaterial> {
  const steel = (name: string, roughness: number, anisotropy = 0.55) =>
    new THREE.MeshPhysicalMaterial({
      name,
      color: 0xc8ccd2,
      metalness: 1,
      roughness,
      anisotropy,
      envMapIntensity: 1.4,
    });

  const make: Record<string, THREE.MeshPhysicalMaterial> = {
    steel_polished: steel("steel_polished", 0.06, 0.15),
    steel_satin: steel("steel_satin", 0.3, 0.7),
    steel_brushed: steel("steel_brushed", 0.24, 0.85),
    ceramic: new THREE.MeshPhysicalMaterial({
      name: "ceramic",
      color: 0x050506,
      metalness: 0,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
    bezel_print: new THREE.MeshPhysicalMaterial({
      name: "bezel_print",
      color: 0xdfe3e8,
      metalness: 1,
      roughness: 0.22,
    }),
    crystal: new THREE.MeshPhysicalMaterial({
      name: "crystal",
      color: 0xffffff,
      metalness: 0,
      roughness: 0.01,
      transmission: 1,
      thickness: 0.35,
      ior: 1.77,
      transparent: true,
    }),
    dial: new THREE.MeshPhysicalMaterial({
      name: "dial",
      color: 0x040405,
      metalness: 0.25,
      roughness: 0.42,
    }),
    dial_print: new THREE.MeshPhysicalMaterial({
      name: "dial_print",
      color: 0xf2f4f6,
      metalness: 0.1,
      roughness: 0.5,
      transparent: true,
    }),
    lume: new THREE.MeshPhysicalMaterial({
      name: "lume",
      color: 0xdff7ee,
      emissive: 0x4dffd0,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    }),
    date_wheel: new THREE.MeshPhysicalMaterial({
      name: "date_wheel",
      color: 0xf7f7f4,
      metalness: 0,
      roughness: 0.55,
    }),
    movement_plate: new THREE.MeshPhysicalMaterial({
      name: "movement_plate",
      color: 0xb9bcc2,
      metalness: 1,
      roughness: 0.42,
    }),
    movement_bridge: new THREE.MeshPhysicalMaterial({
      name: "movement_bridge",
      color: 0xcfd3d8,
      metalness: 1,
      roughness: 0.22,
    }),
    movement_gear: new THREE.MeshPhysicalMaterial({
      name: "movement_gear",
      color: 0xd8b46a,
      metalness: 1,
      roughness: 0.24,
    }),
    rotor: new THREE.MeshPhysicalMaterial({
      name: "rotor",
      color: 0xe0bd7a,
      metalness: 1,
      roughness: 0.18,
    }),
    balance: new THREE.MeshPhysicalMaterial({
      name: "balance",
      color: 0xd5d9de,
      metalness: 1,
      roughness: 0.16,
    }),
    jewel: new THREE.MeshPhysicalMaterial({
      name: "jewel",
      color: 0xcf1f38,
      metalness: 0,
      roughness: 0.12,
      clearcoat: 1,
    }),
    caseback_print: new THREE.MeshPhysicalMaterial({
      name: "caseback_print",
      color: 0x9aa0a8,
      metalness: 1,
      roughness: 0.5,
    }),
  };
  return make;
}

export function buildWatchObject(
  materials?: Record<string, THREE.Material>,
): THREE.Group {
  const mats = materials ?? createFallbackMaterials();
  const root = new THREE.Group();
  root.name = WATCH_ROOT_NAME;

  const build = (def: PartDef, parent: THREE.Object3D) => {
    const node = def.geometry
      ? new THREE.Mesh(def.geometry, mats[def.material ?? ""] ?? mats.steel_polished)
      : new THREE.Group();
    node.name = def.name;
    if (def.position) node.position.set(def.position[0], def.position[1], def.position[2]);
    if (def.rotation) node.rotation.set(def.rotation[0], def.rotation[1], def.rotation[2]);
    parent.add(node);
    for (const child of def.children ?? []) build(child, node);
    return node;
  };

  for (const def of buildWatchHierarchy()) build(def, root);
  return root;
}

/** Names the runtime needs to find after loading the GLB. */
export const NODE = {
  root: WATCH_ROOT_NAME,
  watchCase: "WatchCase",
  bezel: "Bezel",
  bezelMarkings: "BezelMarkings",
  crystal: "SapphireCrystal",
  cyclops: "CyclopsLens",
  dial: "Dial",
  dateWheel: "DateWheel",
  hands: "Hands",
  hourHand: "HourHand",
  minuteHand: "MinuteHand",
  secondHand: "SecondHand",
  crown: "WindingCrown",
  crownGuards: "CrownGuards",
  movement: "MechanicalMovement",
  gears: "Gears",
  rotor: "Rotor",
  balanceWheel: "BalanceWheel",
  caseBack: "CaseBack",
  bracelet: "Bracelet",
  leftLinks: "LeftLinks",
  rightLinks: "RightLinks",
  clasp: "Clasp",
} as const;
