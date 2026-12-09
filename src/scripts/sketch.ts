// Drawing helpers for the landing page's hand-made look: pencil grid lines,
// watercolour washes and a simulated EEG signal. Everything is seeded, so a
// figure draws the same way on every visit.

export type Palette = {
  ink: string;
  inkSoft: string;
  muted: string;
  accent: string;
  violet: string;
  blue: string;
  sand: string;
  amber: string;
  grid: string;
  sans: string;
};

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string) => style.getPropertyValue(name).trim();
  return {
    ink: v("--foreground"),
    inkSoft: v("--ink-soft"),
    muted: v("--muted-foreground"),
    accent: v("--accent"),
    violet: v("--wc-violet"),
    blue: v("--wc-blue"),
    sand: v("--wc-sand"),
    amber: v("--wc-amber"),
    grid: v("--grid-line"),
    sans: v("--font-instrument-sans") || "sans-serif",
  };
}

export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Size a canvas to its CSS box at the device's pixel ratio.
export function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  return { width, height, dpr };
}

// Graph paper drawn by hand: lines of uneven length that wobble a little,
// a few of them pressed harder than the rest.
export function drawPencilGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cell: number,
  color: string,
  seed = 3
) {
  const rand = seeded(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.globalAlpha = rand() < 0.18 ? 1 : 0.55;
    ctx.lineWidth = rand() < 0.5 ? 1 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      ctx.lineTo(
        x0 + (x1 - x0) * t + (rand() - 0.5) * 0.8,
        y0 + (y1 - y0) * t + (rand() - 0.5) * 0.8
      );
    }
    ctx.stroke();
  };
  const ox = (width % cell) / 2;
  const oy = (height % cell) / 2;
  for (let x = ox; x <= width; x += cell) {
    line(x, rand() * cell * 1.6, x, height - rand() * cell * 1.6);
  }
  for (let y = oy; y <= height; y += cell) {
    line(rand() * cell * 1.6, y, width - rand() * cell * 1.6, y);
  }
  ctx.restore();
}

function roughRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  jitter: number,
  rand: () => number
) {
  const pts: Array<[number, number]> = [];
  const n = 7;
  for (let i = 0; i < n; i++) pts.push([x + (w * i) / n, y]);
  for (let i = 0; i < n; i++) pts.push([x + w, y + (h * i) / n]);
  for (let i = 0; i < n; i++) pts.push([x + w - (w * i) / n, y + h]);
  for (let i = 0; i < n; i++) pts.push([x, y + h - (h * i) / n]);
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const jx = (rand() - 0.5) * jitter;
    const jy = (rand() - 0.5) * jitter;
    if (i === 0) ctx.moveTo(px + jx, py + jy);
    else ctx.lineTo(px + jx, py + jy);
  });
  ctx.closePath();
}

// One square of watercolour: layered translucent washes with ragged edges,
// a darker rim where the pigment pooled, and paper grain lifted out.
export function makeWash(color: string, seed: number, size = 64) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const rand = seeded(seed);
  const pad = size * 0.06;
  const inner = size - pad * 2;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  ctx.globalAlpha = 0.5;
  roughRect(ctx, pad, pad, inner, inner, size * 0.05, rand);
  ctx.fill();
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = size * 0.03;
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const inset = size * (0.04 + rand() * 0.12);
    ctx.globalAlpha = 0.14 + rand() * 0.12;
    roughRect(
      ctx,
      pad + inset * rand(),
      pad + inset * rand(),
      inner - inset,
      inner - inset,
      size * 0.06,
      rand
    );
    ctx.fill();
  }

  // Lift some pigment back out: grain and a few dry-brush streaks.
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < size * 4; i++) {
    ctx.globalAlpha = rand() * 0.22;
    const d = 0.6 + rand() * 1.6;
    ctx.fillRect(rand() * size, rand() * size, d, d);
  }
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.06 + rand() * 0.08;
    ctx.fillRect(0, rand() * size, size, 1 + rand() * 2);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  return canvas;
}

export function makeWashes(colors: Record<string, string>, variants = 5) {
  const out: Record<string, HTMLCanvasElement[]> = {};
  Object.entries(colors).forEach(([name, color], ci) => {
    out[name] = Array.from({ length: variants }, (_, i) =>
      makeWash(color, 101 + ci * 31 + i * 7)
    );
  });
  return out;
}

// Simulated EEG. Every PERIOD seconds a cue asks for an imagined left or right
// hand movement, and the 8–12 Hz mu rhythm over the opposite motor cortex
// (C4 for the left hand, C3 for the right) quietens for a few seconds.
export const CHANNELS = ["Fz", "C3", "Cz", "C4", "Pz", "Oz"];
export const C3 = 1;
export const C4 = 3;
export const PERIOD = 4.5;
const TAU = Math.PI * 2;

const PROFILES = [
  { mu: 0.35, muF: 10.2, theta: 0.5 }, // Fz
  { mu: 1.35, muF: 10.5, theta: 0.12 }, // C3
  { mu: 0.6, muF: 10.8, theta: 0.25 }, // Cz
  { mu: 1.35, muF: 10.4, theta: 0.12 }, // C4
  { mu: 0.75, muF: 10.0, theta: 0.2 }, // Pz
  { mu: 1.1, muF: 9.8, theta: 0.1 }, // Oz
];
const NOISE_F = [4.3, 7.7, 13.1, 17.9, 23.3, 29.7, 37.1, 44.3];
const PHASES = (() => {
  const rand = seeded(7);
  return PROFILES.map(() =>
    Array.from({ length: 7 + NOISE_F.length }, () => rand() * TAU)
  );
})();

export const cueIndex = (t: number) => Math.floor((t - 1) / PERIOD);
export const cueTime = (k: number) => k * PERIOD + 1;
export const isLeft = (k: number) => ((k % 2) + 2) % 2 === 0;
export const cueTarget = (k: number) => (isLeft(k) ? C4 : C3);

// How much of the mu rhythm survives on channel ch at time t.
function erd(ch: number, t: number) {
  const k = cueIndex(t);
  if (ch !== cueTarget(k)) return 1;
  const d = t - cueTime(k);
  return 1 - 0.85 * smooth(0.3, 0.9, d) * (1 - smooth(2.8, 3.6, d));
}

export function eegSample(ch: number, t: number) {
  const p = PROFILES[ch];
  const ph = PHASES[ch];
  const burst =
    0.65 +
    0.35 * Math.sin(TAU * 0.23 * t + ph[0]) * Math.sin(TAU * 0.11 * t + ph[1]);
  let v = p.mu * burst * erd(ch, t) * Math.sin(TAU * p.muF * t + ph[2]);
  v += 0.2 * Math.sin(TAU * p.muF * 2.05 * t + ph[3]);
  v += p.theta * Math.sin(TAU * 5.8 * t + ph[4]);
  v += 0.25 * Math.sin(TAU * 0.9 * t + ph[5]);
  v += 0.15 * Math.sin(TAU * 2.3 * t + ph[6]);
  for (let i = 0; i < NOISE_F.length; i++) {
    v += 0.07 * Math.sin(TAU * NOISE_F[i] * (1 + 0.013 * ch) * t + ph[7 + i]);
  }
  return v;
}

// A path through one channel's signal between tStart and tEnd.
export function eegPath(
  ch: number,
  tStart: number,
  tEnd: number,
  xOf: (t: number) => number,
  y0: number,
  scale: number,
  fs = 128
) {
  const path = new Path2D();
  const i0 = Math.ceil(tStart * fs);
  const i1 = Math.floor(tEnd * fs);
  for (let i = i0; i <= i1; i++) {
    const t = i / fs;
    const x = xOf(t);
    const y = y0 - eegSample(ch, t) * scale;
    if (i === i0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  return path;
}
