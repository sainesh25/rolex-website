/**
 * Exports the procedural Submariner hierarchy to public/models/rolex-submariner.glb.
 * Run with: npm run export:model
 *
 * Node 24 executes the TypeScript sources directly (type stripping), so the
 * geometry authored in src/lib/watch/parts.ts is the single source of truth
 * for both the shipped GLB asset and the in-browser procedural fallback.
 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { buildWatchObject } from "../src/lib/watch/modelBuilder.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../public/models");
const outFile = path.join(outDir, "rolex-submariner.glb");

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

const root = buildWatchObject();
root.updateMatrixWorld(true);

let meshes = 0;
let triangles = 0;
root.traverse((o) => {
  if (o.isMesh) {
    meshes += 1;
    const g = o.geometry;
    triangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  }
});

const exporter = new GLTFExporter();
const buffer = await new Promise((resolve, reject) => {
  exporter.parse(
    root,
    (result) => {
      if (result instanceof ArrayBuffer) resolve(Buffer.from(result));
      else reject(new Error("Expected binary GLB output"));
    },
    (error) => reject(error),
    { binary: true, onlyVisible: false, includeCustomExtensions: false },
  );
});

await mkdir(outDir, { recursive: true });
await writeFile(outFile, buffer);

// Meshopt compression (best effort): welding + EXT_meshopt_compression.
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
  console.warn("[export-model] meshopt compression skipped:", error?.message ?? error);
}

const info = await stat(outFile);

console.log(
  `[export-model] wrote ${path.relative(process.cwd(), outFile)} — ${(
    info.size / 1024
  ).toFixed(1)} KB, ${meshes} meshes, ${Math.round(triangles).toLocaleString()} triangles`,
);
