import * as THREE from "three";
import {
  makeBezelTexture,
  makeDateWheelTexture,
  makeDialPrintTexture,
  makeDialTexture,
  makeLumeTexture,
  makePerlageTexture,
} from "./textures";
import { createWatchMaps, type MapSet, type PbrMaps } from "./maps";

export type QualityTier = "high" | "medium" | "low";

export interface WatchMaterialSet {
  materials: Record<string, THREE.Material>;
  lume: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

/**
 * Full procedural PBR material set for the Submariner.
 * Every mesh in the GLB carries a material *name*; this set is bound by name
 * at runtime. Colour maps (dial, bezel print, date disc, perlage) are planar;
 * the tiling normal/roughness maps rely on the box-projected UVs written by
 * scripts/import-forma-cad.mjs.
 */
export function createWatchMaterials(tier: QualityTier = "high"): WatchMaterialSet {
  const big = tier === "high" ? 1024 : 512;
  const small = tier === "high" ? 512 : 256;
  // Tiling normal/roughness maps: 384² (~10.6 MB total on high) is visually
  // indistinguishable from 512² at this UV scale and saves ~8 MB of GPU memory.
  const mapSize = tier === "high" ? 384 : tier === "medium" ? 192 : 0;

  const dialTex = makeDialTexture(big);
  const dialPrintTex = makeDialPrintTexture(big);
  const bezelTex = makeBezelTexture(big);
  const dateTex = makeDateWheelTexture(small);
  const perlageTex = makePerlageTexture(small);
  const lumeTex = makeLumeTexture(small);
  const textures: THREE.Texture[] = [
    dialTex,
    dialPrintTex,
    bezelTex,
    dateTex,
    perlageTex,
    lumeTex,
  ];

  // Tiling normal + roughness maps (skipped on the low tier).
  const maps: MapSet | null = mapSize > 0 ? createWatchMaps(mapSize) : null;

  const attachPbr = (
    material: THREE.MeshPhysicalMaterial,
    pair: PbrMaps | undefined,
    normalScale: number,
    roughness: number,
  ): THREE.MeshPhysicalMaterial => {
    if (!pair) {
      material.roughness = roughness;
      return material;
    }
    material.normalMap = pair.normal;
    material.normalScale = new THREE.Vector2(normalScale, normalScale);
    material.roughnessMap = pair.roughness;
    // roughnessFactor multiplies the map, so compensate for the map's mean.
    material.roughness = Math.min(1, roughness / pair.roughnessMean);
    return material;
  };

  const steel = (
    color: number,
    roughness: number,
    anisotropy: number,
    env = 1.35,
    pair?: PbrMaps,
    normalScale = 0.5,
  ) =>
    attachPbr(
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 1,
        anisotropy,
        anisotropyRotation: Math.PI / 2,
        envMapIntensity: env,
      }),
      pair,
      normalScale,
      roughness,
    );

  const lume = attachPbr(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f6f0,
      map: lumeTex,
      emissiveMap: lumeTex,
      metalness: 0,
      emissive: new THREE.Color(0x35f2c4),
      emissiveIntensity: 0.12,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.5,
    }),
    maps?.lume,
    0.6,
    0.62,
  );

  const crystalBase: THREE.MeshPhysicalMaterialParameters =
    tier === "low"
      ? {
          color: 0xdff0ff,
          metalness: 0,
          roughness: 0.04,
          transparent: true,
          opacity: 0.14,
          envMapIntensity: 1.6,
          clearcoat: 1,
          clearcoatRoughness: 0,
        }
      : {
          color: 0xffffff,
          metalness: 0,
          roughness: 0.015,
          transmission: 1,
          thickness: 0.42,
          ior: 1.77,
          attenuationColor: new THREE.Color(0xd9e9ff),
          attenuationDistance: 3.2,
          envMapIntensity: 0.8,
          clearcoat: 1,
          clearcoatRoughness: 0,
          specularIntensity: 0.85,
          transparent: true,
        };

  const materials: Record<string, THREE.Material> = {
    steel_polished: steel(0xdcdfe4, 0.04, 0.12, 1.6, maps?.polished, 0.28),
    steel_satin: steel(0xc6cad0, 0.3, 0.7, 1.3, maps?.satin, 0.55),
    steel_brushed: steel(0xc2c6cc, 0.36, 0.9, 1.25, maps?.brushed, 0.9),
    ceramic: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0x030304,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.45,
        reflectivity: 0.9,
      }),
      maps?.ceramic,
      0.14,
      0.055,
    ),
    bezel_print: new THREE.MeshPhysicalMaterial({
      map: bezelTex,
      color: 0xffffff,
      metalness: 0.85,
      roughness: 0.28,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      envMapIntensity: 1.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    crystal: new THREE.MeshPhysicalMaterial(crystalBase),
    dial: attachPbr(
      new THREE.MeshPhysicalMaterial({
        map: dialTex,
        color: 0xffffff,
        metalness: 0.45,
        anisotropy: 0.55,
        anisotropyRotation: 0,
        envMapIntensity: 0.85,
      }),
      maps?.dial,
      0.3,
      0.34,
    ),
    dial_print: new THREE.MeshPhysicalMaterial({
      map: dialPrintTex,
      color: 0xffffff,
      metalness: 0.15,
      roughness: 0.5,
      emissive: new THREE.Color(0x8fa0b0),
      emissiveIntensity: 0.18,
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      envMapIntensity: 0.7,
    }),
    lume,
    date_wheel: new THREE.MeshPhysicalMaterial({
      map: dateTex,
      color: 0xffffff,
      metalness: 0,
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.6,
    }),
    movement_plate: attachPbr(
      new THREE.MeshPhysicalMaterial({
        map: perlageTex,
        color: 0xf3f5f9,
        metalness: 1,
        envMapIntensity: 1.0,
      }),
      maps?.perlage,
      0.75,
      0.46,
    ),
    movement_bridge: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e6ec,
        metalness: 1,
        envMapIntensity: 1.05,
        anisotropy: 0.7,
        anisotropyRotation: Math.PI / 2,
      }),
      maps?.geneva,
      0.85,
      0.26,
    ),
    movement_gear: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0b562,
        metalness: 1,
        envMapIntensity: 1.05,
        anisotropy: 0.6,
        anisotropyRotation: Math.PI / 2,
      }),
      maps?.circular,
      0.7,
      0.24,
    ),
    rotor: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xe9c47a,
        metalness: 1,
        envMapIntensity: 1.0,
        anisotropy: 0.65,
        anisotropyRotation: Math.PI / 2,
      }),
      maps?.geneva,
      0.8,
      0.24,
    ),
    balance: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xdadde2,
        metalness: 1,
        envMapIntensity: 1.5,
        anisotropy: 0.2,
        anisotropyRotation: Math.PI / 2,
      }),
      maps?.circular,
      0.5,
      0.12,
    ),
    balance_gilt: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xdfb968,
        metalness: 1,
        envMapIntensity: 1.05,
        anisotropy: 0.5,
        anisotropyRotation: Math.PI / 2,
      }),
      maps?.circular,
      0.45,
      0.14,
    ),
    hairspring_blued: new THREE.MeshPhysicalMaterial({
      color: 0x38509c,
      metalness: 1,
      roughness: 0.26,
      envMapIntensity: 1.0,
    }),
    chaton_gold: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6bd6e,
        metalness: 1,
        envMapIntensity: 1.1,
      }),
      maps?.polished,
      0.35,
      0.16,
    ),
    screw_blued: attachPbr(
      new THREE.MeshPhysicalMaterial({
        color: 0x2a3f8c,
        metalness: 1,
        envMapIntensity: 1.05,
      }),
      maps?.polished,
      0.4,
      0.22,
    ),
    jewel: new THREE.MeshPhysicalMaterial({
      color: 0xd4172f,
      metalness: 0.1,
      roughness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      emissive: new THREE.Color(0x52070f),
      emissiveIntensity: 0.55,
      envMapIntensity: 1.15,
    }),
    caseback_print: steel(0x9ea4ac, 0.42, 0.6, 1.1, maps?.satin, 0.5),
  };

  return {
    materials,
    lume,
    textures,
    dispose: () => {
      for (const tex of textures) tex.dispose();
      maps?.dispose();
      for (const mat of Object.values(materials)) mat.dispose();
    },
  };
}

/** Bind runtime materials onto a loaded/procedurally built watch by material name. */
export function bindMaterials(root: THREE.Object3D, set: WatchMaterialSet): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const current = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const name = current?.name ?? "";
    const replacement = set.materials[name];
    if (replacement) mesh.material = replacement;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}
