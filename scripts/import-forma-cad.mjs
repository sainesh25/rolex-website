/**
 * Converts the forma-ai-service CAD output (temp/forma-watch/cad_parts.json,
 * produced by build123d) into the runtime GLB shipped at
 * public/models/rolex-submariner.glb.
 *
 * - rebuilds the exact node hierarchy the app expects (watch groups + parts)
 * - keeps material slots as named glTF materials (re-bound at runtime)
 * - welds CAD vertices and recomputes creased normals (30 deg)
 * - planar UVs for the dial / print / bezel-marking / date / perlage faces
 * - meshopt compression via gltf-transform
 *
 * Run: npm run model:cad   (after `python temp/forma-watch/run_cad.py`)
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const source = path.join(root, "temp/forma-watch/cad_parts.json");
const outDir = path.join(root, "public/models");
const outFile = path.join(outDir, "rolex-submariner.glb");

const CREASE_ANGLE = (30 * Math.PI) / 180;

// Minimal FileReader shim: GLTFExporter uses it to flatten its output Blob.
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.result = null;
      this.onloadend = null;
    }
    #settle(value) {
      this.result = value;
      queueMicrotask(() => this.onloadend?.());
    }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => this.#settle(buf));
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) =>
          this.#settle(`data:${blob.type};base64,${Buffer.from(buf).toString("base64")}`),
        );
    }
  };
}

/** Meshes whose material samples a planar colour map in the XY plane. */
const PLANAR_UV_HALF = {
  DialBase: 1.5,
  DialTypography: 1.44,
  BezelMarkings: 1.985,
  DateWheel: 1.3,
  MainPlate: 1.44,
};

/**
 * Meshes whose tiling PBR maps are radially centred on their local pivot
 * (gears, balance, hairspring, rotor). UV covers the diameter exactly once.
 */
const LOCAL_PLANAR_UV = new Set([
  "GearMesh1",
  "GearMesh2",
  "GearMesh3",
  "GearMesh4",
  "GearMesh5",
  "GearMesh6",
  "BalanceBody",
  "Hairspring",
  "RotorWeight",
]);

/** Centimetres covered by one UV tile for box-projected parts (per material). */
const UV_TILE = {
  steel_polished: 1.3,
  steel_satin: 1.0,
  steel_brushed: 1.0,
  ceramic: 0.7,
  lume: 0.5,
  jewel: 0.6,
  caseback_print: 1.3,
  crystal: 1.4,
  movement_bridge: 1.6,
};

/** Box-project UVs per triangle using the dominant face-normal axis. */
function boxProjectUV(geometry, tile) {
  const pos = geometry.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a));
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const x = pos.getX(i + k);
      const y = pos.getY(i + k);
      const z = pos.getZ(i + k);
      let u;
      let v;
      if (az >= ax && az >= ay) {
        u = x / tile;
        v = y / tile;
      } else if (ax >= ay) {
        u = z / tile;
        v = y / tile;
      } else {
        u = x / tile;
        v = z / tile;
      }
      uv[(i + k) * 2] = u;
      uv[(i + k) * 2 + 1] = v;
    }
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Radial UV centred on the local pivot — one UV unit spans the full diameter. */
function localPlanarUV(geometry) {
  const pos = geometry.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  let radius = 1e-4;
  for (let i = 0; i < pos.count; i++) {
    radius = Math.max(radius, Math.hypot(pos.getX(i), pos.getY(i)));
  }
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = 0.5 + pos.getX(i) / (2 * radius);
    uv[i * 2 + 1] = 0.5 + pos.getY(i) / (2 * radius);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Named stand-in materials mirroring src/lib/watch/materials.ts slots. */
function materialFor(slot) {
  const steel = (name, roughness, anisotropy = 0.5) =>
    new THREE.MeshStandardMaterial({
      name,
      color: 0xc9ccd2,
      metalness: 1,
      roughness,
      anisotropy,
    });
  switch (slot) {
    case "steel_polished":
      return steel("steel_polished", 0.06, 0.12);
    case "steel_satin":
      return steel("steel_satin", 0.34, 0.65);
    case "steel_brushed":
      return steel("steel_brushed", 0.4, 0.9);
    case "ceramic":
      return new THREE.MeshStandardMaterial({ name: "ceramic", color: 0x040405, metalness: 0.05, roughness: 0.06 });
    case "bezel_print":
      return new THREE.MeshStandardMaterial({ name: "bezel_print", color: 0xe3e7ec, metalness: 0.9, roughness: 0.25 });
    case "crystal":
      return new THREE.MeshStandardMaterial({
        name: "crystal",
        color: 0xffffff,
        metalness: 0,
        roughness: 0.02,
        transparent: true,
        opacity: 0.35,
      });
    case "dial":
      return new THREE.MeshStandardMaterial({ name: "dial", color: 0x050506, metalness: 0.4, roughness: 0.36 });
    case "dial_print":
      return new THREE.MeshStandardMaterial({ name: "dial_print", color: 0xf0f3f6, metalness: 0.2, roughness: 0.5 });
    case "lume":
      return new THREE.MeshStandardMaterial({
        name: "lume",
        color: 0xdff7ee,
        emissive: 0x35f2c4,
        emissiveIntensity: 0.2,
        roughness: 0.7,
      });
    case "date_wheel":
      return new THREE.MeshStandardMaterial({ name: "date_wheel", color: 0xf4f3ee, roughness: 0.5 });
    case "movement_plate":
      return new THREE.MeshStandardMaterial({ name: "movement_plate", color: 0xc3c7cd, metalness: 1, roughness: 0.5 });
    case "movement_bridge":
      return steel("movement_bridge", 0.24, 0.7);
    case "movement_gear":
      return new THREE.MeshStandardMaterial({ name: "movement_gear", color: 0xdab468, metalness: 1, roughness: 0.22 });
    case "rotor":
      return new THREE.MeshStandardMaterial({ name: "rotor", color: 0xe7c176, metalness: 1, roughness: 0.16 });
    case "balance":
      return steel("balance", 0.12, 0.2);
    case "jewel":
      return new THREE.MeshStandardMaterial({ name: "jewel", color: 0xd0152f, metalness: 0.1, roughness: 0.08 });
    case "chaton_gold":
      return new THREE.MeshStandardMaterial({ name: "chaton_gold", color: 0xe2b96a, metalness: 1, roughness: 0.18 });
    case "screw_blued":
      return new THREE.MeshStandardMaterial({ name: "screw_blued", color: 0x2a3f8c, metalness: 1, roughness: 0.22 });
    case "balance_gilt":
      return new THREE.MeshStandardMaterial({ name: "balance_gilt", color: 0xd9b566, metalness: 1, roughness: 0.16 });
    case "hairspring_blued":
      return new THREE.MeshStandardMaterial({ name: "hairspring_blued", color: 0x3d56a8, metalness: 1, roughness: 0.28 });
    default:
      return new THREE.MeshStandardMaterial({ name: slot, color: 0xc0c4ca, metalness: 1, roughness: 0.3 });
  }
}

function buildGeometry(leaf) {
  const positions = new Float32Array(leaf.vertices);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(leaf.indices);

  // Weld coincident CAD vertices so normals can average across faces.
  const welded = mergeVertices(geo, 1e-4);

  const half = PLANAR_UV_HALF[leaf.name];
  if (half) {
    const pos = welded.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + half) / (half * 2);
      uv[i * 2 + 1] = (pos.getY(i) + half) / (half * 2);
    }
    welded.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }

  // Creased normals: smooth across curved CAD faces, crisp on machined edges.
  const shaded = toCreasedNormals(welded, CREASE_ANGLE);

  if (!half) {
    if (LOCAL_PLANAR_UV.has(leaf.name)) {
      localPlanarUV(shaded);
    } else {
      const tile = UV_TILE[leaf.material] ?? 1.2;
      boxProjectUV(shaded, tile);
    }
  }

  shaded.computeBoundingSphere();
  shaded.computeBoundingBox();
  return shaded;
}

async function main() {
  const payload = JSON.parse(await readFile(source, "utf8"));
  const materials = new Map();
  const getMaterial = (slot) => {
    if (!materials.has(slot)) materials.set(slot, materialFor(slot));
    return materials.get(slot);
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = payload.root ?? "RolexSubmariner";

  let meshes = 0;
  let triangles = 0;

  const build = (node, parent) => {
    if (node.children) {
      const group = new THREE.Group();
      group.name = node.name;
      if (node.pivot) group.position.set(node.pivot[0], node.pivot[1], node.pivot[2]);
      parent.add(group);
      for (const child of node.children) build(child, group);
      return;
    }
    const geometry = buildGeometry(node);
    const mesh = new THREE.Mesh(geometry, getMaterial(node.material));
    mesh.name = node.name;
    if (node.position) mesh.position.set(node.position[0], node.position[1], node.position[2]);
    parent.add(mesh);
    meshes += 1;
    triangles += geometry.getAttribute("position").count / 3;
  };

  for (const node of payload.nodes) build(node, rootGroup);
  rootGroup.updateMatrixWorld(true);

  const exporter = new GLTFExporter();
  const buffer = await new Promise((resolve, reject) => {
    exporter.parse(
      rootGroup,
      (result) => (result instanceof ArrayBuffer ? resolve(Buffer.from(result)) : reject(new Error("expected binary GLB"))),
      (error) => reject(error),
      { binary: true, onlyVisible: false },
    );
  });

  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, buffer);

  // Meshopt compression (best effort), same pipeline as the procedural export.
  try {
    const { NodeIO } = await import("@gltf-transform/core");
    const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
    const { dedup, meshopt, weld } = await import("@gltf-transform/functions");
    const { MeshoptEncoder } = await import("meshoptimizer");
    await MeshoptEncoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
    const document = await io.read(outFile);
    await document.transform(weld(), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
    await io.write(outFile, document);
  } catch (error) {
    console.warn("[forma-cad] meshopt compression skipped:", error?.message ?? error);
  }

  const info = await stat(outFile);
  console.log(
    `[forma-cad] wrote ${path.relative(root, outFile)} — ${(info.size / 1024).toFixed(1)} KB, ${meshes} meshes, ${Math.round(triangles).toLocaleString()} triangles`,
  );
}

await main();
