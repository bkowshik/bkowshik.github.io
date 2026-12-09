/** Shared scales and path helpers for the calibration figures. */

import { K, K_MAX, stats } from "./data";

export const scale =
  (d0: number, d1: number, r0: number, r1: number) => (v: number) =>
    r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

export const line = (pts: [number, number][]) =>
  pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
    .join("");

export const W = 640;
export const H = 400;
export const M = { top: 40, right: 92, bottom: 46, left: 48 };

export const x = scale(0, K_MAX, M.left, W - M.right);
export const y = scale(stats.yMin, 1, H - M.bottom, M.top);

export const curve = (values: number[], from50 = false) =>
  line([
    ...(from50 ? ([[x(0), y(0.5)]] as [number, number][]) : []),
    ...values.map((v, i) => [x(K[i]), y(v)] as [number, number]),
  ]);

export const band = (lo: number[], hi: number[]) =>
  line([
    ...hi.map((v, i) => [x(K[i]), y(v)] as [number, number]),
    ...lo
      .map((v, i) => [x(K[i]), y(v)] as [number, number])
      .reverse(),
  ]) + "Z";

export function spread<T extends { y: number }>(items: T[], gap: number) {
  const s = items.map(i => ({ ...i })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < s.length; i++)
    if (s[i].y - s[i - 1].y < gap) s[i].y = s[i - 1].y + gap;
  return s;
}

export const yTicks = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter(
  v => v >= stats.yMin
);
export const xTicks = [0, 10, 20, 30, 40, 50, 60];
