import * as THREE from "three";
import { DIM, DEG } from "./dimensions.ts";
import {
  extrude,
  gearGeometry,
  lathe,
  mergeGeoms,
  placed,
  polyShape,
  roundedRectShape,
} from "./geometryUtils.ts";

/**
 * Part description tree. The same tree feeds the runtime scene (fallback +
 * material binding) and the offline GLB exporter, so the geometry is authored
 * exactly once.
 */
export interface PartDef {
  name: string;
  geometry?: THREE.BufferGeometry;
  material?: string;
  position?: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  children?: PartDef[];
}

/** Material slot names baked into the GLB and re-bound at runtime. */
export const MAT = {
  steelPolished: "steel_polished",
  steelSatin: "steel_satin",
  steelBrushed: "steel_brushed",
  ceramic: "ceramic",
  bezelPrint: "bezel_print",
  crystal: "crystal",
  dial: "dial",
  dialPrint: "dial_print",
  lume: "lume",
  dateWheel: "date_wheel",
  movementPlate: "movement_plate",
  movementBridge: "movement_bridge",
  movementGear: "movement_gear",
  rotor: "rotor",
  balance: "balance",
  jewel: "jewel",
  casebackPrint: "caseback_print",
} as const;

function planarUV(geo: THREE.BufferGeometry, half: number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + half) / (half * 2);
    uv[i * 2 + 1] = (pos.getY(i) + half) / (half * 2);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function remapAxes(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  // local X -> world Y, local Y -> world Z, local Z -> world X
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(1, 0, 0),
  );
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ case */

function caseBody(): THREE.BufferGeometry {
  // CCW loop in (r, z): outer wall rising, top inward, inner cavity wall down.
  return lathe(
    [
      [1.72, -0.48],
      [1.86, -0.36],
      [1.95, -0.18],
      [2.01, 0.0],
      [2.045, 0.14],
      [2.05, 0.22],
      [2.05, 0.3],
      [2.03, 0.315],
      [1.56, 0.315],
      [1.5, 0.3],
      [1.5, -0.3],
      [1.74, -0.4],
      [1.72, -0.48],
    ],
    104,
  );
}

function lugGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.0, -0.46);
  s.lineTo(0.68, -0.42);
  s.quadraticCurveTo(1.0, -0.36, 1.03, -0.17);
  s.quadraticCurveTo(1.05, 0.0, 0.88, 0.14);
  s.quadraticCurveTo(0.62, 0.27, 0.0, 0.29);
  s.closePath();
  const g = extrude(s, 0.36, 0.022, 3);
  return remapAxes(g);
}

function lugsGeometry(): THREE.BufferGeometry {
  const lug = lugGeometry();
  const geos: THREE.BufferGeometry[] = [];
  const x = DIM.lugHalfWidth + 0.19;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      geos.push(
        placed(lug.clone(), [sx * x, sy * 1.34, 0], [0, 0, sy > 0 ? 0 : Math.PI]),
      );
    }
  }
  return mergeGeoms(geos);
}

function rehautGeometry(): THREE.BufferGeometry {
  return lathe(
    [
      [1.56, 0.3],
      [1.56, 0.445],
      [1.545, 0.445],
      [1.5, 0.3],
      [1.495, 0.255],
    ],
    104,
  );
}

function caseBackGeometry(): THREE.BufferGeometry {
  const body = lathe(
    [
      [0.001, -0.62],
      [0.55, -0.615],
      [1.05, -0.595],
      [1.45, -0.555],
      [1.7, -0.52],
      [1.78, -0.46],
      [1.78, -0.42],
      [1.74, -0.4],
      [0.001, -0.4],
    ],
    96,
  );
  // Scalloped screw-down rim notches.
  const notch = new THREE.CylinderGeometry(0.05, 0.05, 0.11, 8);
  notch.rotateX(Math.PI / 2);
  const notches: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    notches.push(
      placed(notch.clone(), [Math.cos(a) * 1.745, Math.sin(a) * 1.745, -0.475], [0, 0, a]),
    );
  }
  return mergeGeoms([body, ...notches]);
}

function crownGuardGeometry(): THREE.BufferGeometry {
  const mk = (sign: number) => {
    const pts: [number, number][] = [
      [1.55, 0.24],
      [1.95, 0.24],
      [2.22, 0.36],
      [2.28, 0.5],
      [2.04, 0.54],
      [1.55, 0.44],
    ].map(([px, py]) => [px, py * sign] as [number, number]);
    return extrude(polyShape(sign < 0 ? pts.slice().reverse() : pts), 0.56, 0.035, 3);
  };
  const top = placed(mk(1), [0, 0, -0.3]);
  const bottom = placed(mk(-1), [0, 0.04, -0.3]);
  return mergeGeoms([top, bottom]);
}

export function buildCaseParts(): PartDef[] {
  return [
    {
      name: "WatchCase",
      children: [
        { name: "CaseBody", geometry: caseBody(), material: MAT.steelPolished },
        { name: "Lugs", geometry: lugsGeometry(), material: MAT.steelSatin },
        { name: "Rehaut", geometry: rehautGeometry(), material: MAT.steelPolished },
      ],
    },
    {
      name: "CaseBack",
      children: [
        { name: "CaseBackBody", geometry: caseBackGeometry(), material: MAT.steelBrushed },
      ],
    },
    {
      name: "CrownGuards",
      children: [
        { name: "CrownGuardBody", geometry: crownGuardGeometry(), material: MAT.steelPolished },
      ],
    },
  ];
}

/* ----------------------------------------------------------------- bezel */

function bezelRingGeometry(): THREE.BufferGeometry {
  return lathe(
    [
      [1.545, 0.44],
      [1.56, 0.44],
      [2.02, 0.44],
      [2.02, 0.5],
      [2.01, 0.545],
      [1.96, 0.562],
      [1.8, 0.568],
      [1.6, 0.552],
      [1.545, 0.5],
      [1.545, 0.44],
    ],
    128,
  );
}

function bezelRimGeometry(): THREE.BufferGeometry {
  const band = lathe(
    [
      [2.02, 0.3],
      [2.06, 0.33],
      [2.062, 0.44],
      [2.03, 0.5],
      [2.02, 0.545],
      [2.0, 0.53],
      [2.015, 0.42],
      [2.015, 0.33],
      [2.02, 0.3],
    ],
    104,
  );
  const ridge = new THREE.BoxGeometry(0.04, 0.05, 0.115);
  const ridges: THREE.BufferGeometry[] = [];
  for (let i = 0; i < DIM.bezelRidges; i++) {
    const a = (i / DIM.bezelRidges) * Math.PI * 2;
    ridges.push(
      placed(ridge.clone(), [Math.cos(a) * 2.045, Math.sin(a) * 2.045, 0.4], [0, 0, a]),
    );
  }
  return mergeGeoms([band, ...ridges]);
}

function bezelMarkingsGeometry(): THREE.BufferGeometry {
  const ring = new THREE.RingGeometry(1.545, 1.985, 128, 1);
  return planarUV(ring, 1.985);
}

export function buildBezelParts(): PartDef[] {
  return [
    {
      name: "Bezel",
      children: [
        { name: "BezelRing", geometry: bezelRingGeometry(), material: MAT.ceramic },
        { name: "BezelRim", geometry: bezelRimGeometry(), material: MAT.steelPolished },
        {
          name: "BezelMarkings",
          geometry: bezelMarkingsGeometry(),
          material: MAT.bezelPrint,
          position: [0, 0, 0.5695],
        },
      ],
    },
  ];
}

/* --------------------------------------------------------------- crystal */

export function buildCrystalParts(): PartDef[] {
  const crystal = lathe(
    [
      [0.001, 0.452],
      [0.7, 0.449],
      [1.3, 0.446],
      [1.5, 0.442],
      [1.52, 0.446],
      [1.52, 0.512],
      [1.5, 0.522],
      [1.3, 0.528],
      [0.8, 0.532],
      [0.3, 0.535],
      [0.001, 0.535],
    ],
    80,
  );
  const cyclops = new THREE.SphereGeometry(0.34, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.44);
  cyclops.rotateX(Math.PI / 2);
  cyclops.scale(1, 1, 0.62);
  cyclops.translate(1.05, 0, 0.5);
  return [
    { name: "SapphireCrystal", geometry: crystal, material: MAT.crystal },
    { name: "CyclopsLens", geometry: cyclops, material: MAT.crystal },
  ];
}

/* ------------------------------------------------------------------ dial */

function dialBaseGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, DIM.dialRadius, 0, Math.PI * 2, false);
  const win = new THREE.Path();
  // Date aperture at 3 o'clock (rounded rectangle hole).
  const x0 = 1.05,
    hw = 0.165,
    hh = 0.135,
    r = 0.03;
  win.moveTo(x0 - hw + r, -hh);
  win.lineTo(x0 + hw - r, -hh);
  win.quadraticCurveTo(x0 + hw, -hh, x0 + hw, -hh + r);
  win.lineTo(x0 + hw, hh - r);
  win.quadraticCurveTo(x0 + hw, hh, x0 + hw - r, hh);
  win.lineTo(x0 - hw + r, hh);
  win.quadraticCurveTo(x0 - hw, hh, x0 - hw, hh - r);
  win.lineTo(x0 - hw, -hh + r);
  win.quadraticCurveTo(x0 - hw, -hh, x0 - hw + r, -hh);
  s.holes.push(win);
  const g = new THREE.ShapeGeometry(s, 128);
  return planarUV(g, DIM.dialRadius);
}

function markerGeometries(): { frames: THREE.BufferGeometry; lume: THREE.BufferGeometry } {
  const frames: THREE.BufferGeometry[] = [];
  const lumes: THREE.BufferGeometry[] = [];
  const R = DIM.markerRadius;

  const batonFrame = extrude(roundedRectShape(0.17, 0.38, 0.025), 0.022, 0.012, 2);
  const batonLume = extrude(roundedRectShape(0.105, 0.3, 0.018), 0.014, 0.006, 2);

  for (const hour of [1, 2, 4, 5, 6, 7, 8, 9, 10, 11]) {
    const rot: [number, number, number] = [0, 0, -hour * 30 * DEG];
    frames.push(placed(batonFrame.clone(), [0, 0, 0], [0, 0, 0]).translate(0, R, 0.262));
    frames[frames.length - 1].applyMatrix4(
      new THREE.Matrix4().makeRotationZ(-hour * 30 * DEG),
    );
    lumes.push(placed(batonLume.clone(), [0, 0, 0], [0, 0, 0]).translate(0, R, 0.274));
    lumes[lumes.length - 1].applyMatrix4(new THREE.Matrix4().makeRotationZ(-hour * 30 * DEG));
    void rot;
  }

  // 12 o'clock inverted triangle.
  const tri = new THREE.Shape();
  tri.moveTo(0, 0.0);
  tri.lineTo(0.2, 0.34);
  tri.lineTo(-0.2, 0.34);
  tri.closePath();
  const triFrame = extrude(tri, 0.022, 0.012, 2);
  frames.push(triFrame.clone().translate(0, R - 0.16, 0.262));

  const triLume = new THREE.Shape();
  triLume.moveTo(0, 0.07);
  triLume.lineTo(0.125, 0.28);
  triLume.lineTo(-0.125, 0.28);
  triLume.closePath();
  lumes.push(extrude(triLume, 0.014, 0.006, 2).translate(0, R - 0.16, 0.274));

  return { frames: mergeGeoms(frames), lume: mergeGeoms(lumes) };
}

function dateWheelGeometry(): THREE.BufferGeometry {
  return planarUV(new THREE.CircleGeometry(1.3, 96), 1.3);
}

function dateFrameGeometry(): THREE.BufferGeometry {
  const outer = roundedRectShape(0.4, 0.33, 0.045);
  const inner = new THREE.Path();
  const x0 = 1.05,
    hw = 0.165,
    hh = 0.135,
    r = 0.03;
  inner.moveTo(x0 - hw + r, -hh);
  inner.lineTo(x0 + hw - r, -hh);
  inner.quadraticCurveTo(x0 + hw, -hh, x0 + hw, -hh + r);
  inner.lineTo(x0 + hw, hh - r);
  inner.quadraticCurveTo(x0 + hw, hh, x0 + hw - r, hh);
  inner.lineTo(x0 - hw + r, hh);
  inner.quadraticCurveTo(x0 - hw, hh, x0 - hw, hh - r);
  inner.lineTo(x0 - hw, -hh + r);
  inner.quadraticCurveTo(x0 - hw, -hh, x0 - hw + r, -hh);
  outer.holes.push(inner);
  const g = extrude(outer, 0.03, 0.012, 2);
  return g.translate(1.05, 0, 0.262);
}

function dialTypographyGeometry(): THREE.BufferGeometry {
  return planarUV(new THREE.CircleGeometry(1.44, 96), 1.44);
}

export function buildDialParts(): PartDef[] {
  const markers = markerGeometries();
  return [
    {
      name: "Dial",
      children: [
        {
          name: "DialBase",
          geometry: dialBaseGeometry(),
          material: MAT.dial,
          position: [0, 0, DIM.dialZ],
        },
        {
          name: "HourMarkers",
          children: [
            { name: "MarkerFrames", geometry: markers.frames, material: MAT.steelPolished },
            { name: "MarkerLume", geometry: markers.lume, material: MAT.lume },
          ],
        },
        {
          name: "DialTypography",
          geometry: dialTypographyGeometry(),
          material: MAT.dialPrint,
          position: [0, 0, DIM.dialZ + 0.0025],
        },
        {
          name: "DateWindow",
          children: [
            {
              name: "DateWheel",
              geometry: dateWheelGeometry(),
              material: MAT.dateWheel,
              position: [0, 0, DIM.dialZ - 0.012],
            },
            { name: "DateFrame", geometry: dateFrameGeometry(), material: MAT.steelPolished },
          ],
        },
      ],
    },
  ];
}

/* ----------------------------------------------------------------- hands */

function handShape(points: readonly [number, number][]): THREE.Shape {
  return polyShape(points);
}

export function buildHandsParts(): PartDef[] {
  /* ---- hour hand (Mercedes) ---- */
  const hourSteel: THREE.BufferGeometry[] = [];
  const hourLume: THREE.BufferGeometry[] = [];
  hourSteel.push(
    extrude(
      handShape([
        [-0.062, -0.1],
        [0.062, -0.1],
        [0.07, 0.55],
        [0.05, 0.72],
        [-0.05, 0.72],
        [-0.07, 0.55],
      ]),
      0.02,
      0.008,
      2,
    ),
  );
  const ring = new THREE.TorusGeometry(0.275, 0.036, 12, 44);
  ring.translate(0, 0.95, 0.012);
  hourSteel.push(ring);
  for (const a of [90, 210, 330]) {
    const spoke = new THREE.BoxGeometry(0.05, 0.52, 0.03);
    spoke.translate(0, 0.26, 0);
    spoke.rotateZ((a * DEG) - Math.PI / 2);
    spoke.translate(0, 0.95, 0.012);
    hourSteel.push(spoke);
  }
  const hourLumeDisc = new THREE.CylinderGeometry(0.24, 0.24, 0.026, 32);
  hourLumeDisc.rotateX(Math.PI / 2);
  hourLumeDisc.translate(0, 0.95, 0.008);
  hourLume.push(hourLumeDisc);
  const hourLumeTip = new THREE.BoxGeometry(0.075, 0.16, 0.022);
  hourLumeTip.translate(0, 0.62, 0.008);
  hourLume.push(hourLumeTip);

  /* ---- minute hand ---- */
  const minuteSteel = extrude(
    handShape([
      [-0.055, -0.12],
      [0.055, -0.12],
      [0.066, 1.05],
      [0.032, 1.33],
      [-0.032, 1.33],
      [-0.066, 1.05],
    ]),
    0.02,
    0.008,
    2,
  );
  const minuteLume = extrude(
    handShape([
      [-0.036, 0.22],
      [0.036, 0.22],
      [0.04, 1.08],
      [0.018, 1.24],
      [-0.018, 1.24],
      [-0.04, 1.08],
    ]),
    0.012,
    0.004,
    2,
  );
  minuteLume.translate(0, 0, 0.012);

  /* ---- seconds hand ---- */
  const secondSteel: THREE.BufferGeometry[] = [];
  const secondLume: THREE.BufferGeometry[] = [];
  secondSteel.push(
    extrude(
      handShape([
        [-0.014, -0.42],
        [-0.035, -0.42],
        [-0.016, -0.14],
        [0.016, -0.14],
        [0.035, -0.42],
        [0.014, -0.42],
        [0.014, 1.0],
        [0.02, 1.3],
        [0.008, 1.42],
        [-0.008, 1.42],
        [-0.02, 1.3],
        [-0.014, 1.0],
      ]),
      0.016,
      0.005,
      2,
    ),
  );
  const secDot = new THREE.CylinderGeometry(0.062, 0.062, 0.024, 24);
  secDot.rotateX(Math.PI / 2);
  secDot.translate(0, 1.0, 0.0);
  secondLume.push(secDot);
  const secHole = new THREE.CylinderGeometry(0.085, 0.085, 0.05, 24);
  secHole.rotateX(Math.PI / 2);
  secondSteel.push(secHole);

  return [
    {
      name: "Hands",
      position: [0, 0, 0],
      children: [
        {
          name: "HourHand",
          position: [0, 0, DIM.hourHandZ],
          children: [
            { name: "HourHandMetal", geometry: mergeGeoms(hourSteel), material: MAT.steelPolished },
            { name: "HourHandLume", geometry: mergeGeoms(hourLume), material: MAT.lume },
          ],
        },
        {
          name: "MinuteHand",
          position: [0, 0, DIM.minuteHandZ],
          children: [
            { name: "MinuteHandMetal", geometry: minuteSteel, material: MAT.steelPolished },
            { name: "MinuteHandLume", geometry: minuteLume, material: MAT.lume },
          ],
        },
        {
          name: "SecondHand",
          position: [0, 0, DIM.secondHandZ],
          children: [
            { name: "SecondHandMetal", geometry: mergeGeoms(secondSteel), material: MAT.steelPolished },
            { name: "SecondHandLume", geometry: mergeGeoms(secondLume), material: MAT.lume },
          ],
        },
      ],
    },
  ];
}

/* ----------------------------------------------------------------- crown */

export function buildCrownParts(): PartDef[] {
  const body = lathe(
    [
      [0.001, 0.0],
      [0.28, 0.0],
      [0.33, 0.03],
      [0.345, 0.08],
      [0.345, 0.32],
      [0.32, 0.4],
      [0.26, 0.44],
      [0.001, 0.44],
    ],
    48,
  );
  body.rotateY(Math.PI / 2);
  body.translate(2.02, DIM.crownY, DIM.crownZ);

  const flute = new THREE.BoxGeometry(0.05, 0.09, 0.17);
  const flutes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    flutes.push(
      placed(
        flute.clone(),
        [2.25, DIM.crownY + Math.sin(a) * 0.33, DIM.crownZ + Math.cos(a) * 0.33],
        [a, 0, 0],
      ),
    );
  }
  const tube = new THREE.CylinderGeometry(0.2, 0.22, 0.16, 28);
  tube.rotateZ(-Math.PI / 2);
  tube.translate(2.02, DIM.crownY, DIM.crownZ);

  return [
    {
      name: "WindingCrown",
      children: [
        { name: "CrownBody", geometry: mergeGeoms([body, tube]), material: MAT.steelPolished },
        { name: "CrownFlutes", geometry: mergeGeoms(flutes), material: MAT.steelPolished },
      ],
    },
  ];
}

/* -------------------------------------------------------------- movement */

export function buildMovementParts(): PartDef[] {
  const plate = lathe(
    [
      [0.001, -0.45],
      [1.42, -0.45],
      [1.44, -0.41],
      [1.44, -0.35],
      [1.4, -0.33],
      [0.001, -0.33],
    ],
    72,
  );

  const bridgeGeos: THREE.BufferGeometry[] = [];
  const jewelGeos: THREE.BufferGeometry[] = [];
  const bridgeSpecs: { pos: [number, number]; size: [number, number]; rot: number }[] = [
    { pos: [0.2, 0.66], size: [1.0, 0.52], rot: 0.4 },
    { pos: [-0.74, 0.12], size: [0.56, 1.05], rot: 0.1 },
    { pos: [0.36, -0.62], size: [1.1, 0.5], rot: -0.3 },
    { pos: [0.72, 0.34], size: [0.5, 0.62], rot: 0.9 },
  ];
  const jewelProto = new THREE.CylinderGeometry(0.058, 0.058, 0.05, 20);
  jewelProto.rotateX(Math.PI / 2);
  for (const b of bridgeSpecs) {
    bridgeGeos.push(
      placed(
        extrude(roundedRectShape(b.size[0], b.size[1], 0.14), 0.055, 0.02, 2),
        [b.pos[0], b.pos[1], -0.33],
        [0, 0, b.rot],
      ),
    );
    jewelGeos.push(placed(jewelProto.clone(), [b.pos[0], b.pos[1], -0.25]));
  }

  const gearSpecs: { r: number; teeth: number; pos: [number, number]; z: number; speed: number }[] = [
    { r: 0.5, teeth: 26, pos: [0.0, 0.0], z: -0.26, speed: 1 / 360 },
    { r: 0.33, teeth: 20, pos: [0.66, 0.24], z: -0.25, speed: -1 / 270 },
    { r: 0.25, teeth: 18, pos: [-0.5, 0.6], z: -0.27, speed: 1 / 210 },
    { r: 0.44, teeth: 30, pos: [-0.26, -0.66], z: -0.26, speed: -1 / 330 },
    { r: 0.19, teeth: 16, pos: [0.52, -0.66], z: -0.28, speed: 1 / 160 },
    { r: 0.36, teeth: 22, pos: [0.0, 0.72], z: -0.2, speed: 1 / 300 },
  ];
  const gears: PartDef[] = gearSpecs.map((g, i) => ({
    name: `Gear${i + 1}`,
    position: [g.pos[0], g.pos[1], g.z],
    children: [
      {
        name: `GearMesh${i + 1}`,
        geometry: gearGeometry(g.r, g.teeth, g.r * 0.11, 0.035),
        material: MAT.movementGear,
      },
    ],
  }));

  // Oscillating weight (rotor).
  const rotorShape = new THREE.Shape();
  rotorShape.absarc(0, 0, 1.3, -0.42, Math.PI + 0.42, false);
  rotorShape.absarc(0, 0, 0.62, Math.PI + 0.42, -0.42, true);
  rotorShape.closePath();
  const rotorWeight = extrude(rotorShape, 0.06, 0.022, 3);
  const rotorRing = new THREE.RingGeometry(0.42, 0.62, 64);
  const hub = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 32);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, 0.03);
  const rotorGeo = mergeGeoms([rotorWeight.translate(0, 0, 0.0), rotorRing.translate(0, 0, 0.02), hub]);

  // Balance wheel + hairspring.
  const balanceRing = new THREE.TorusGeometry(0.34, 0.032, 10, 40);
  const balanceGeos: THREE.BufferGeometry[] = [balanceRing];
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.BoxGeometry(0.045, 0.66, 0.03);
    spoke.rotateZ((i / 3) * Math.PI);
    balanceGeos.push(spoke);
  }
  const axle = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16);
  axle.rotateX(Math.PI / 2);
  balanceGeos.push(axle);

  const springPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 220; i++) {
    const t = i / 220;
    const a = t * Math.PI * 2 * 3.5;
    const r = 0.1 + t * 0.22;
    springPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.05));
  }
  const spring = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(springPts),
    150,
    0.008,
    4,
    false,
  );

  return [
    {
      name: "MechanicalMovement",
      children: [
        { name: "MainPlate", geometry: plate, material: MAT.movementPlate },
        { name: "Bridges", geometry: mergeGeoms(bridgeGeos), material: MAT.movementBridge },
        { name: "Jewels", geometry: mergeGeoms(jewelGeos), material: MAT.jewel },
        { name: "Gears", children: gears },
        {
          name: "Rotor",
          position: [0, 0, 0.13],
          children: [{ name: "RotorWeight", geometry: rotorGeo, material: MAT.rotor }],
        },
        {
          name: "BalanceWheel",
          position: [-0.68, -0.5, -0.12],
          children: [
            { name: "BalanceBody", geometry: mergeGeoms(balanceGeos), material: MAT.balance },
            { name: "Hairspring", geometry: spring, material: MAT.movementGear },
          ],
        },
      ],
    },
  ];
}

/* -------------------------------------------------------------- bracelet */

function linkGeo(width: number, length: number, thickness: number, bevel: number) {
  const g = extrude(roundedRectShape(width, length, 0.045), thickness - bevel * 2, bevel, 1, 2);
  g.translate(0, 0, bevel - (thickness - bevel * 2) / 2);
  return g;
}

export function buildBraceletParts(): PartDef {
  const R = DIM.braceletLoopRadius;
  const yLug = DIM.lugTip - 0.04;
  const zLug = DIM.braceletStartZ;
  const phi0 = Math.asin(yLug / R);
  const zc = zLug - Math.sqrt(R * R - yLug * yLug);
  const rows = DIM.braceletRows;
  const phiEnd = Math.PI - 0.22;
  const rowLen = (R * (phiEnd - phi0)) / rows;

  const makeSide = (sign: number) => {
    const center: THREE.BufferGeometry[] = [];
    const outer: THREE.BufferGeometry[] = [];
    for (let i = 0; i < rows; i++) {
      const phi = phi0 + ((i + 0.5) * (phiEnd - phi0)) / rows;
      const t = (i + 0.5) / rows;
      const w = THREE.MathUtils.lerp(
        DIM.braceletLugWidth,
        DIM.braceletClaspWidth,
        Math.pow(t, 0.8),
      );
      const y = sign * R * Math.sin(phi);
      const z = zc + R * Math.cos(phi);
      const rot: [number, number, number] = [sign > 0 ? -phi : phi, 0, 0];
      const len = rowLen * 0.9;
      const gap = 0.02;
      const cw = w * 0.44;
      const ow = (w - cw - gap * 2) / 2;
      center.push(placed(linkGeo(cw, len, 0.275, 0.026), [0, y, z], rot));
      outer.push(placed(linkGeo(ow, len, 0.25, 0.024), [-(cw / 2 + gap + ow / 2), y, z], rot));
      outer.push(placed(linkGeo(ow, len, 0.25, 0.024), [cw / 2 + gap + ow / 2, y, z], rot));
    }
    return { center: mergeGeoms(center), outer: mergeGeoms(outer) };
  };

  const left = makeSide(1);
  const right = makeSide(-1);
  const claspZ = zc - R;

  const claspBody = placed(
    linkGeo(1.68, 2.0, 0.3, 0.03),
    [0, 0, claspZ],
    [0, 0, 0],
  );
  const safeFlap = placed(
    linkGeo(1.2, 1.1, 0.14, 0.025),
    [0, 0.2, claspZ - 0.2],
    [Math.PI, 0, 0],
  );
  const foldFlap = placed(
    linkGeo(1.58, 1.25, 0.13, 0.025),
    [0, -0.34, claspZ - 0.18],
    [Math.PI, 0, 0],
  );
  const crownEmblem: THREE.BufferGeometry[] = [];
  const emblemRing = new THREE.TorusGeometry(0.15, 0.022, 8, 28);
  crownEmblem.push(emblemRing.translate(0, 0.42, claspZ - 0.245));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.16 + (i / 4) * 0.68);
    const dot = new THREE.SphereGeometry(0.032, 10, 8);
    dot.translate(Math.cos(a) * 0.11, 0.42 + Math.sin(a) * 0.09, claspZ - 0.245);
    crownEmblem.push(dot);
  }

  return {
    name: "Bracelet",
    children: [
      {
        name: "LeftLinks",
        children: [
          { name: "LeftCenterLinks", geometry: left.center, material: MAT.steelPolished },
          { name: "LeftOuterLinks", geometry: left.outer, material: MAT.steelBrushed },
        ],
      },
      {
        name: "RightLinks",
        children: [
          { name: "RightCenterLinks", geometry: right.center, material: MAT.steelPolished },
          { name: "RightOuterLinks", geometry: right.outer, material: MAT.steelBrushed },
        ],
      },
      {
        name: "Clasp",
        children: [
          { name: "ClaspBody", geometry: claspBody, material: MAT.steelBrushed },
          { name: "ClaspFlaps", geometry: mergeGeoms([safeFlap, foldFlap]), material: MAT.steelPolished },
          { name: "ClaspEmblem", geometry: mergeGeoms(crownEmblem), material: MAT.steelPolished },
        ],
      },
    ],
  };
}

/* -------------------------------------------------------------- assembly */

export function buildWatchHierarchy(): PartDef[] {
  return [
    ...buildCaseParts(),
    ...buildBezelParts(),
    ...buildCrystalParts(),
    ...buildDialParts(),
    ...buildHandsParts(),
    ...buildCrownParts(),
    ...buildMovementParts(),
    buildBraceletParts(),
    { name: "Lighting", children: [] },
  ];
}
