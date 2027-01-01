/**
 * Rolex Submariner Date 126610LN reference dimensions.
 * Units: centimetres (1 unit = 10 mm). Watch axis = +Z, dial faces +Z,
 * 12 o'clock = +Y, winding crown = +X (3 o'clock).
 */
export const DIM = {
  // Case
  caseRadius: 2.05, // 41 mm diameter
  caseTop: 0.3,
  caseBottom: -0.5,
  caseBackRim: 1.78,
  caseBackDepth: -0.62,
  movementTop: 0.2,
  movementBottom: -0.46,
  dialRadius: 1.5,
  dialZ: 0.26,
  dialThickness: 0.04,
  rehautRadius: 1.55,
  crystalRadius: 1.52,
  crystalBottom: 0.44,
  crystalTop: 0.52,
  crystalDome: 0.535,

  // Bezel (Cerachrom)
  bezelOuterRadius: 2.06,
  bezelInnerRadius: 1.54,
  bezelBaseZ: 0.3,
  bezelTopZ: 0.56,
  bezelInnerTopZ: 0.5,
  bezelRidges: 60,

  // Hands (z heights above dial)
  hourHandZ: 0.325,
  minuteHandZ: 0.355,
  secondHandZ: 0.385,

  // Markers
  markerRadius: 1.1,
  markerHeight: 0.045,

  // Crown
  crownX: 2.44,
  crownY: 0.02,
  crownZ: 0.02,
  crownRadius: 0.36,
  crownLength: 0.56,

  // Lugs / bracelet
  lugHalfWidth: 1.06,
  lugOuterHalfWidth: 1.44,
  lugTip: 2.38,
  braceletStartZ: -0.08,
  braceletRows: 16,
  braceletRowLength: 0.5,
  braceletLugWidth: 2.08,
  braceletClaspWidth: 1.62,
  braceletLoopRadius: 4.04,
} as const;

export const DEG = Math.PI / 180;
