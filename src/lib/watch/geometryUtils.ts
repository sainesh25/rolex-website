import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ProfilePoint = readonly [number, number];

/**
 * Revolve a (radius, z) profile around the watch axis (+Z).
 * Repeat a point in the profile to create a hard crease at that point.
 */
export function lathe(profile: readonly ProfilePoint[], segments = 160): THREE.BufferGeometry {
  const pts = profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.0002), z));
  const g = new THREE.LatheGeometry(pts, segments);
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

export function polyShape(points: readonly ProfilePoint[]): THREE.Shape {
  const s = new THREE.Shape();
  points.forEach(([px, py], i) => {
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  });
  s.closePath();
  return s;
}

export function extrude(
  shape: THREE.Shape,
  depth: number,
  bevel = 0.008,
  bevelSegments = 2,
  curveSegments = 4,
): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments,
    curveSegments,
    steps: 1,
  });
  g.computeVertexNormals();
  return g;
}

/** Toothed watch-wheel / gear geometry lying in the XY plane. */
export function gearGeometry(
  radius: number,
  teeth: number,
  toothDepth: number,
  thickness: number,
  centerHole = radius * 0.28,
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const rTip = radius;
  const rRoot = radius - toothDepth;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const p: [number, number][] = [
      [Math.cos(a0) * rRoot, Math.sin(a0) * rRoot],
      [Math.cos(a0 + step * 0.18) * rTip, Math.sin(a0 + step * 0.18) * rTip],
      [Math.cos(a0 + step * 0.42) * rTip, Math.sin(a0 + step * 0.42) * rTip],
      [Math.cos(a0 + step * 0.6) * rRoot, Math.sin(a0 + step * 0.6) * rRoot],
    ];
    for (const [x, y] of p) {
      if (i === 0 && x === p[0][0] && y === p[0][1]) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
  }
  s.closePath();

  if (centerHole > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, centerHole, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }

  // Spoke windows for a watch-wheel silhouette.
  const spokes = 5;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const w = 0.16;
    const r0 = centerHole * 1.5;
    const r1 = rRoot * 0.86;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * r0, Math.sin(a) * r0, w * 0.45, 0, Math.PI * 2, true);
    hole.absarc(Math.cos(a) * r1, Math.sin(a) * r1, w, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }

  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.18,
    bevelSize: thickness * 0.12,
    bevelSegments: 1,
    curveSegments: 5,
    steps: 1,
  });
  g.computeVertexNormals();
  return g;
}

function normalise(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (!ng.getAttribute("normal")) ng.computeVertexNormals();
  const count = ng.getAttribute("position").count;
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", ng.getAttribute("position").clone());
  out.setAttribute("normal", ng.getAttribute("normal").clone());
  const uv = ng.getAttribute("uv");
  out.setAttribute(
    "uv",
    uv ? uv.clone() : new THREE.BufferAttribute(new Float32Array(count * 2), 2),
  );
  return out;
}

/** Merge geometries that may come from different generators. */
export function mergeGeoms(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = geoms.map(normalise);
  const merged = mergeGeometries(prepared, false);
  if (!merged) throw new Error("mergeGeometries failed");
  merged.computeBoundingSphere();
  return merged;
}

/** Clone + transform helper for merging repeated parts. */
export function placed(
  g: THREE.BufferGeometry,
  pos: readonly [number, number, number] = [0, 0, 0],
  rot: readonly [number, number, number] = [0, 0, 0],
  scale: readonly [number, number, number] = [1, 1, 1],
): THREE.BufferGeometry {
  const c = g.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
  c.applyMatrix4(m);
  return c;
}

export function disposeGeometries(list: THREE.BufferGeometry[]): void {
  for (const g of list) g.dispose();
}
