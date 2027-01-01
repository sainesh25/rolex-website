/**
 * Hotspot annotation data + screen-space buffer shared between the 3D scene
 * (which writes projections every frame) and the DOM overlay (which reads them).
 * Kept free of three.js / R3F imports so the overlay stays in the lightweight
 * first-load bundle and only the lazy 3D scene pulls in the renderer.
 */

export interface Hotspot {
  id: string;
  label: string;
  detail: string;
  /** Anchor point in watch-local space (cm): axis +Z, 12 o'clock = +Y. */
  position: [number, number, number];
}

/** Annotations shown during the exploded / movement chapters and in inspection. */
export const HOTSPOTS: Hotspot[] = [
  {
    id: "crystal",
    label: "Sapphire crystal",
    detail: "Cyclops lens over the date aperture",
    position: [0.0, 0.35, 1.92],
  },
  {
    id: "bezel",
    label: "Cerachrom bezel",
    detail: "60-minute diver's scale, platinum-coated numerals",
    position: [1.75, 0.6, 1.45],
  },
  {
    id: "hands",
    label: "Mercedes hands",
    detail: "Hour, minute and sweeping seconds, Chromalight filled",
    position: [-1.2, 0.9, 1.02],
  },
  {
    id: "dial",
    label: "Lacquer dial",
    detail: "Applied hour markers in 18 ct gold settings",
    position: [-1.5, -0.9, 0.78],
  },
  {
    id: "case",
    label: "Oyster case",
    detail: "41 mm Oystersteel, screw-down case back, 300 m",
    position: [-2.5, 0.2, -0.35],
  },
  {
    id: "movement",
    label: "Perpetual calibre",
    detail: "Illustrative movement with oscillating weight",
    position: [1.2, -0.75, -1.7],
  },
  {
    id: "bracelet",
    label: "Oyster bracelet",
    detail: "Three-link, polished centre links, folding clasp",
    position: [0.0, 2.35, -0.9],
  },
];

export interface HotspotProjection {
  x: number;
  y: number;
  visible: boolean;
}

/** Screen-space projections written by the 3D scene and read by <HotspotOverlay />. */
export const hotspotScreen: HotspotProjection[] = HOTSPOTS.map(() => ({
  x: 0,
  y: 0,
  visible: false,
}));

export function hotspotsVisible(
  viewMode: string,
  phase: number,
  exploded: boolean,
): boolean {
  return (
    (viewMode === "story" && (phase === 2 || phase === 3)) ||
    (viewMode === "inspect" && exploded)
  );
}
