/** Procedural texture generators (canvas-based). Browser only. */
import * as THREE from "three";

function makeCanvas(size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

function toTexture(canvas: HTMLCanvasElement, opts: { srgb?: boolean; aniso?: number } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = opts.aniso ?? 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  spacing: number,
) {
  const widths = Array.from(text).map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let x = cx - total / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  Array.from(text).forEach((ch, i) => {
    ctx.fillText(ch, x, cy);
    x += widths[i] + spacing;
  });
  ctx.textAlign = prevAlign;
}

function drawCrownGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.62, cy + s * 0.34);
  ctx.lineTo(cx + s * 0.62, cy + s * 0.34);
  ctx.lineTo(cx + s * 0.46, cy - s * 0.12);
  ctx.lineTo(cx + s * 0.2, cy + s * 0.1);
  ctx.lineTo(cx, cy - s * 0.5);
  ctx.lineTo(cx - s * 0.2, cy + s * 0.1);
  ctx.lineTo(cx - s * 0.46, cy - s * 0.12);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const px = cx + (i - 2) * s * 0.32;
    ctx.beginPath();
    ctx.arc(px, cy - s * 0.66, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Dial base: matte black with a fine sunburst and the printed minute track. */
export function makeDialTexture(size: number): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  const R = size / 2;
  ctx.fillStyle = "#050506";
  ctx.fillRect(0, 0, size, size);

  // Sunburst brushing.
  ctx.save();
  ctx.translate(R, R);
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    ctx.strokeStyle = `rgba(255,255,255,${0.012 + (i % 3) * 0.006})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12);
    ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    ctx.stroke();
  }
  ctx.restore();

  // Minute track: 60 ticks, every fifth heavier.
  ctx.save();
  ctx.translate(R, R);
  ctx.strokeStyle = "rgba(235,240,245,0.92)";
  for (let m = 0; m < 60; m++) {
    const a = (m / 60) * Math.PI * 2;
    const major = m % 5 === 0;
    const r0 = R * (major ? 0.86 : 0.9);
    const r1 = R * 0.955;
    ctx.lineWidth = major ? R * 0.012 : R * 0.005;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
    ctx.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  return toTexture(c, { srgb: true, aniso: 16 });
}

/** Dial typography overlay (transparent): crown + ROLEX + SUBMARINER + chronometer lines. */
export function makeDialPrintTexture(size: number): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  const R = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(240,244,248,0.96)";

  const serif = '700 %dpx Georgia, "Times New Roman", serif';

  // Vertical layout in R units (R = 14.4 mm on the dial); the 12 o'clock
  // triangle starts at 10.8 mm (0.75 R), so the block stays below 0.7 R.
  drawCrownGlyph(ctx, R, R - R * 0.575, R * 0.1);

  ctx.font = serif.replace("%d", String(Math.round(R * 0.1)));
  ctx.fillStyle = "rgba(252,253,255,0.99)";
  drawSpacedText(ctx, "ROLEX", R, R - R * 0.455, R * 0.04);

  ctx.font = serif.replace("%d", String(Math.round(R * 0.062)));
  drawSpacedText(ctx, "OYSTER PERPETUAL DATE", R, R - R * 0.365, R * 0.02);

  ctx.font = serif.replace("%d", String(Math.round(R * 0.088)));
  drawSpacedText(ctx, "SUBMARINER", R, R - R * 0.275, R * 0.03);

  ctx.fillStyle = "rgba(178,242,224,0.97)";
  ctx.font = serif.replace("%d", String(Math.round(R * 0.056)));
  drawSpacedText(ctx, "SUPERLATIVE CHRONOMETER", R, R - R * 0.195, R * 0.014);
  drawSpacedText(ctx, "OFFICIALLY CERTIFIED", R, R - R * 0.135, R * 0.014);

  ctx.fillStyle = "rgba(248,252,255,0.95)";
  ctx.font = serif.replace("%d", String(Math.round(R * 0.058)));
  drawSpacedText(ctx, "1000ft = 300m", R, R + R * 0.5, R * 0.01);
  ctx.font = serif.replace("%d", String(Math.round(R * 0.048)));
  drawSpacedText(ctx, "SWISS MADE", R, R * 0.97, R * 0.014);

  return toTexture(c, { srgb: true, aniso: 16 });
}

/** Cerachrom bezel print: 60-minute diver scale with 0-15 hash marks and 20/30/40/50 numerals. */
export function makeBezelTexture(size: number, half = 1.985): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  const R = size / 2;
  const px = (r: number) => (r / half) * R;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(R, R);
  ctx.fillStyle = "rgba(228,232,238,0.98)";
  ctx.strokeStyle = "rgba(228,232,238,0.98)";

  const tick = (minute: number, weight: number, inner: number, outer: number) => {
    const a = (minute / 60) * Math.PI * 2;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * px(inner), -Math.cos(a) * px(inner));
    ctx.lineTo(Math.sin(a) * px(outer), -Math.cos(a) * px(outer));
    ctx.stroke();
  };

  for (let m = 1; m <= 15; m++) {
    tick(m, R * 0.012, 1.62, 1.86);
  }
  for (let m = 16; m <= 59; m++) {
    if (m % 5 === 0) tick(m, R * 0.02, 1.7, 1.9);
  }
  tick(0, R * 0.028, 1.62, 1.9);
  tick(5, R * 0.028, 1.62, 1.9);
  tick(10, R * 0.028, 1.62, 1.9);
  tick(15, R * 0.028, 1.62, 1.9);

  // Zero marker: lume pip triangle pointing inward.
  const tr = R * 0.052;
  ctx.beginPath();
  ctx.moveTo(0, -px(1.61));
  ctx.lineTo(-tr, -px(1.75));
  ctx.lineTo(tr, -px(1.75));
  ctx.closePath();
  ctx.fill();

  const numerals: [number, string][] = [
    [20, "20"],
    [30, "30"],
    [40, "40"],
    [50, "50"],
  ];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [minute, label] of numerals) {
    const a = (minute / 60) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.font = `700 ${Math.round(R * 0.135)}px Helvetica, Arial, sans-serif`;
    ctx.fillText(label, 0, -px(1.79));
    ctx.restore();
  }
  ctx.restore();
  return toTexture(c, { srgb: true, aniso: 16 });
}

/** Date disc: white wheel with 31 numerals arranged on a ring. */
export function makeDateWheelTexture(size: number, radius = 1.3): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  const R = size / 2;
  ctx.fillStyle = "#f4f3ee";
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(R, R);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ringPx = (1.03 / radius) * R;
  const fontPx = Math.round(R * 0.15);
  ctx.font = `600 ${fontPx}px Helvetica, Arial, sans-serif`;
  for (let day = 1; day <= 31; day++) {
    const a = ((day - 1) / 31) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -ringPx);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = "#111214";
    ctx.fillText(String(day), 0, 0);
    ctx.restore();
  }
  ctx.restore();
  return toTexture(c, { srgb: true, aniso: 16 });
}

/** Circular perlage (graining) for the movement main plate. */
export function makePerlageTexture(size: number): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8f9299";
  ctx.fillRect(0, 0, size, size);
  const step = size / 14;
  for (let gy = -1; gy < 16; gy++) {
    for (let gx = -1; gx < 16; gx++) {
      const cx = gx * step + (gy % 2 ? step / 2 : 0);
      const cy = gy * step * 0.92;
      const r = step * 0.78;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, "rgba(190,194,200,0.95)");
      grad.addColorStop(0.55, "rgba(128,132,138,0.7)");
      grad.addColorStop(1, "rgba(96,100,106,0.35)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(70,74,80,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let t = 0; t <= 40; t++) {
        const a = (t / 40) * Math.PI * 2 * 3;
        const rr = (t / 40) * r;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  const tex = toTexture(c, { srgb: true, aniso: 8 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Chromalight luminous fill: slightly granular pale aqua with a visible speckle. */
export function makeLumeTexture(size: number): THREE.CanvasTexture {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  let seed = 7919;
  const rnd = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const grain = (rnd() - 0.5) * 0.09;
      const cloud = Math.sin((x / size) * Math.PI * 6) * Math.sin((y / size) * Math.PI * 4) * 0.02;
      const v = 1 + grain + cloud;
      img.data[i] = Math.min(255, Math.round(232 * v));
      img.data[i + 1] = Math.min(255, Math.round(248 * v));
      img.data[i + 2] = Math.min(255, Math.round(240 * v));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = toTexture(c, { srgb: true, aniso: 8 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
