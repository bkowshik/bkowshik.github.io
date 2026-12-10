/** Paints one person's pattern on a head seen from above, as a watercolour wash. */

import { positions } from "./data";

const N = 40;
const SIGMA = 0.2;
const SCALE = 0.35;

/** The head's circle on its square canvas, as shares of the canvas's side. */
export const HEAD = { cx: 0.5, cy: 0.53, r: 0.4 };

// Grid over the head's square [-1, 1]²: each node's weights on the electrodes, and how
// strongly to show it, fading with distance from the nearest electrode.
const grid = (() => {
  const w: number[][] = [];
  const fade = new Float32Array(N * N);
  for (let row = 0; row < N; row++)
    for (let col = 0; col < N; col++) {
      const x = (col / (N - 1)) * 2 - 1;
      const y = 1 - (row / (N - 1)) * 2;
      let near = Infinity;
      w.push(
        positions.map(([px, py]) => {
          const d2 = (x - px) ** 2 + (y - py) ** 2;
          near = Math.min(near, Math.sqrt(d2));
          return Math.exp(-d2 / (2 * SIGMA * SIGMA));
        })
      );
      fade[row * N + col] = 1 - Math.min(1, Math.max(0, (near - 0.18) / 0.3));
    }
  return { w, fade };
})();

function field(pattern: number[]) {
  const out = new Float32Array(N * N);
  grid.w.forEach((w, i) => {
    let num = 0;
    let den = 0;
    for (let c = 0; c < w.length; c++) {
      num += w[c] * pattern[c];
      den += w[c];
    }
    out[i] = (grid.fade[i] * num) / den;
  });
  return out;
}

function sample(f: Float32Array, x: number, y: number) {
  const gx = Math.min(N - 1.001, Math.max(0, ((x + 1) / 2) * (N - 1)));
  const gy = Math.min(N - 1.001, Math.max(0, ((1 - y) / 2) * (N - 1)));
  const c = Math.floor(gx);
  const r = Math.floor(gy);
  const u = gx - c;
  const v = gy - r;
  const i = r * N + c;
  return (
    f[i] * (1 - u) * (1 - v) +
    f[i + 1] * u * (1 - v) +
    f[i + N] * (1 - u) * v +
    f[i + N + 1] * u * v
  );
}

const grain = (x: number, y: number) => {
  const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

function rgb(color: string) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = color;
  const hex = ctx.fillStyle as string;
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

export type HeadColours = { left: number[]; right: number[]; ink: string };

/** The two hands' colours and the outline's ink, read from the theme at `el`. */
export function headColours(el: HTMLElement): HeadColours {
  const style = getComputedStyle(el);
  return {
    left: rgb(style.getPropertyValue("--heads-left").trim()),
    right: rgb(style.getPropertyValue("--heads-right").trim()),
    ink: style.getPropertyValue("--ink-soft").trim(),
  };
}

// A watercolour wash: wobbly edges, pigment pooling where a wash ends, and paper grain.
export function paint(
  canvas: HTMLCanvasElement,
  id: number,
  pattern: number[],
  { left, right, ink }: HeadColours
) {
  const size = canvas.clientWidth;
  if (!size) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext("2d")!;
  const f = field(pattern);
  const s = canvas.width;
  const r = s * HEAD.r;
  const cx = s * HEAD.cx;
  const cy = s * HEAD.cy;
  const ph = [1.7, 4.1, 2.9, 5.3].map(p => p * ((id % 7) + 1));
  const img = ctx.createImageData(s, s);
  for (let py = 0; py < s; py++)
    for (let px = 0; px < s; px++) {
      const dx = (px - cx) / r;
      const dy = (cy - py) / r;
      if (dx * dx + dy * dy > 0.985) continue;
      const wx = dx + 0.05 * Math.sin(6.3 * dy + ph[0]) + 0.025 * Math.sin(13 * dx + ph[1]);
      const wy = dy + 0.05 * Math.sin(5.7 * dx + ph[2]) + 0.025 * Math.sin(11 * dy + ph[3]);
      const v = sample(f, wx, wy);
      const a = Math.min(1, Math.abs(v) / SCALE);
      if (a < 0.04) continue;
      const pool = a > 0.15 ? 0.3 * Math.exp(-(((a - 0.32) / 0.07) ** 2)) : 0;
      const paper = 0.82 + 0.3 * grain(px / dpr, py / dpr);
      const alpha = Math.min(1, (0.72 * a ** 1.15 + pool) * paper);
      const [cr, cg, cb] = v > 0 ? left : right;
      img.data.set([cr, cg, cb, Math.round(255 * alpha)], (py * s + px) * 4);
    }
  ctx.clearRect(0, 0, s, s);
  ctx.putImageData(img, 0, 0);

  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.moveTo(cx - r * 0.16, cy - r * 0.985);
  ctx.lineTo(cx, cy - r * 1.2);
  ctx.lineTo(cx + r * 0.16, cy - r * 0.985);
  ctx.moveTo(cx - r, cy - r * 0.18);
  ctx.quadraticCurveTo(cx - r * 1.14, cy, cx - r, cy + r * 0.18);
  ctx.moveTo(cx + r, cy - r * 0.18);
  ctx.quadraticCurveTo(cx + r * 1.14, cy, cx + r, cy + r * 0.18);
  ctx.stroke();
}
