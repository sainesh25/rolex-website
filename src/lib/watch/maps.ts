/**
 * Tileable procedural PBR maps (normal + roughness) for the Oystersteel,
 * Cerachrom, lume and movement finishes. All maps are generated on the device
 * as repeating DataTextures so the CAD meshes need only box-projected UVs.
 */
import * as THREE from "three";

export interface PbrMaps {
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
  /** Mean of the roughness map — materials divide their target roughness by this. */
  roughnessMean: number;
}

/* ------------------------------------------------------------ noise core */

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Periodic value noise: lattice wraps at (px, py) so the map tiles seamlessly. */
function vnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrap = (a: number, p: number) => ((a % p) + p) % p;
  const xa = wrap(x0, px);
  const xb = wrap(x0 + 1, px);
  const ya = wrap(y0, py);
  const yb = wrap(y0 + 1, py);
  const v00 = hash2(xa, ya, seed);
  const v10 = hash2(xb, ya, seed);
  const v01 = hash2(xa, yb, seed);
  const v11 = hash2(xb, yb, seed);
  const top = v00 + (v10 - v00) * sx;
  const bottom = v01 + (v11 - v01) * sx;
  return top + (bottom - top) * sy;
}

function fbm(u: number, v: number, cx: number, cy: number, octaves: number, seed: number): number {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let fx = cx;
  let fy = cy;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise(u * fx, v * fy, fx, fy, seed + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

/* -------------------------------------------------------- height builders */

type HeightField = Float32Array;

function buildHeight(size: number, fn: (u: number, v: number) => number): HeightField {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      h[y * size + x] = fn(x / size, v);
    }
  }
  return h;
}

/** Fine directional brushing: many thin lines across one axis, long along the other. */
function brushedHeight(size: number, across: number, along: number, octaves: number, seed: number) {
  return buildHeight(size, (u, v) => {
    const streak = fbm(u, v, across, along, octaves, seed);
    const fine = vnoise(u * across * 2, v * along, across * 2, along, seed + 7) * 0.35;
    return streak * 0.72 + fine * 0.28;
  });
}

/** Isotropic micro grain (ceramic, lume, cast surfaces). */
function grainHeight(size: number, cells: number, octaves: number, seed: number) {
  return buildHeight(size, (u, v) => fbm(u, v, cells, cells, octaves, seed));
}

/** Polished steel: almost flat with sparse hairline scratches. */
function scratchHeight(size: number, seed: number) {
  const h = buildHeight(size, (u, v) => fbm(u, v, 6, 6, 4, seed) * 0.25);
  let s = seed * 7919 + 17;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < size * 0.22; i++) {
    const x0 = rnd() * size;
    const y0 = rnd() * size;
    const len = size * (0.04 + rnd() * 0.2);
    const ang = (rnd() - 0.5) * 0.5 + Math.PI / 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const amp = 0.4 + rnd() * 0.6;
    const steps = Math.ceil(len * 1.2);
    for (let t = 0; t < steps; t++) {
      const x = Math.round(x0 + dx * (t / 1.2));
      const y = Math.round(y0 + dy * (t / 1.2));
      const ix = ((x % size) + size) % size;
      const iy = ((y % size) + size) % size;
      h[iy * size + ix] += amp * Math.sin((t / steps) * Math.PI);
    }
  }
  return h;
}

/** Côtes de Genève: rounded stripes across U with a soft wave along V. */
function genevaHeight(size: number, bands: number, seed: number) {
  return buildHeight(size, (u, v) => {
    const t = u * bands + Math.sin(v * Math.PI * 2) * 0.06;
    const band = Math.abs(((t % 1) + 1) % 1 - 0.5) * 2; // 0 at centre → 1 at edge
    const crest = 1 - band * band * (3 - 2 * band);
    const micro = fbm(u, v, bands * 3, 6, 3, seed) * 0.14;
    return crest * 0.86 + micro;
  });
}

/** Circular graining (snailing) for gears and balance wheels. */
function circularHeight(size: number, rings: number, seed: number) {
  return buildHeight(size, (u, v) => {
    const x = u - 0.5;
    const y = v - 0.5;
    const r = Math.sqrt(x * x + y * y) * 2;
    const a = Math.atan2(y, x);
    const concentric = Math.abs(Math.sin(r * rings * Math.PI));
    const radial = fbm(((a / (Math.PI * 2) + 0.5) * 24) / 24, r * rings, 24, rings, 2, seed);
    return concentric * 0.55 + radial * 0.45;
  });
}

/** Dial sunburst: radiating hairline grooves. */
function sunburstHeight(size: number, rays: number, seed: number) {
  return buildHeight(size, (u, v) => {
    const x = u - 0.5;
    const y = v - 0.5;
    const a = Math.atan2(y, x) / (Math.PI * 2) + 0.5;
    const r = Math.sqrt(x * x + y * y) * 2;
    const groove = vnoise(a * rays, r * 2, rays, 2, seed);
    const fine = vnoise(a * rays * 3, r * 3, rays * 3, 3, seed + 3);
    return groove * 0.7 + fine * 0.3;
  });
}

/* ----------------------------------------------------- map encoders */

function wrapIndex(i: number, size: number): number {
  return i < 0 ? i + size : i >= size ? i - size : i;
}

function heightToNormal(height: HeightField, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const yUp = wrapIndex(y - 1, size);
    const yDown = wrapIndex(y + 1, size);
    for (let x = 0; x < size; x++) {
      const xl = wrapIndex(x - 1, size);
      const xr = wrapIndex(x + 1, size);
      const dx = (height[y * size + xr] - height[y * size + xl]) * 0.5;
      const dy = (height[yDown * size + x] - height[yUp * size + x]) * 0.5;
      // Tangent-space normal (OpenGL convention: +Y up).
      let nx = -dx * strength * size * 0.02;
      let ny = -dy * strength * size * 0.02;
      let nz = 1;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const i = (y * size + x) * 4;
      data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToRoughness(
  height: HeightField,
  size: number,
  mean: number,
  variance: number,
  contrast = 1,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < height.length; i++) {
    const h = height[i];
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  const span = Math.max(hi - lo, 1e-6);
  for (let i = 0; i < height.length; i++) {
    const n = ((height[i] - lo) / span - 0.5) * contrast;
    const v = Math.min(1, Math.max(0, mean + n * variance));
    const g = Math.round(v * 255);
    const o = i * 4;
    data[o] = g;
    data[o + 1] = g;
    data[o + 2] = g;
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function toPair(
  height: HeightField,
  size: number,
  normalStrength: number,
  roughMean: number,
  roughVariance: number,
): PbrMaps {
  return {
    normal: heightToNormal(height, size, normalStrength),
    roughness: heightToRoughness(height, size, roughMean, roughVariance),
    roughnessMean: roughMean,
  };
}

/* ------------------------------------------------------- public recipes */

export interface MapSet {
  polished: PbrMaps;
  satin: PbrMaps;
  brushed: PbrMaps;
  ceramic: PbrMaps;
  lume: PbrMaps;
  dial: PbrMaps;
  geneva: PbrMaps;
  circular: PbrMaps;
  perlage: PbrMaps;
  dispose: () => void;
}

export function createWatchMaps(size: number): MapSet {
  const polished = toPair(scratchHeight(size, 3), size, 0.55, 0.82, 0.2);
  const satin = toPair(brushedHeight(size, 96, 3, 3, 5), size, 0.9, 0.82, 0.16);
  const brushed = toPair(brushedHeight(size, 140, 2, 4, 9), size, 1.5, 0.8, 0.22);
  const ceramic = toPair(grainHeight(size, 48, 3, 13), size, 0.45, 0.86, 0.1);
  const lume = toPair(grainHeight(size, 26, 4, 17), size, 0.9, 0.84, 0.22);
  const dial = toPair(sunburstHeight(size, 180, 21), size, 0.55, 0.86, 0.12);
  const geneva = toPair(genevaHeight(size, 9, 25), size, 1.3, 0.82, 0.2);
  const circular = toPair(circularHeight(size, 16, 29), size, 1.1, 0.82, 0.2);
  const perlage = toPair(perlageHeight(size, 14, 33), size, 1.0, 0.84, 0.2);

  const all = [polished, satin, brushed, ceramic, lume, dial, geneva, circular, perlage];
  return {
    polished,
    satin,
    brushed,
    ceramic,
    lume,
    dial,
    geneva,
    circular,
    perlage,
    dispose: () => {
      for (const pair of all) {
        pair.normal.dispose();
        pair.roughness.dispose();
      }
    },
  };
}

/** Overlapping circular graining, matching the perlage colour map layout. */
function perlageHeight(size: number, cells: number, seed: number): HeightField {
  const h = new Float32Array(size * size).fill(0.5);
  const step = size / cells;
  for (let gy = -1; gy < cells + 1; gy++) {
    for (let gx = -1; gx < cells + 1; gx++) {
      const cx = gx * step + (gy % 2 ? step / 2 : 0);
      const cy = gy * step * 0.92;
      const r = step * 0.86;
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(size - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(size - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > r) continue;
          const a = Math.atan2(dy, dx);
          const spiral = vnoise((a / (Math.PI * 2) + 0.5) * 10, d / r, 10, 1, seed);
          const dome = 1 - (d / r) ** 2;
          const value = 0.45 + dome * 0.3 + spiral * 0.25;
          const i = y * size + x;
          h[i] = Math.max(h[i], value);
        }
      }
    }
  }
  return h;
}
