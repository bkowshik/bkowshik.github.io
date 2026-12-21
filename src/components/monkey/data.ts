/** The posts' numbers: a snapshot of monkey-to-miracle's _data/journey.json, written by its scripts/journey.py.
 *  Taken on 21 December 2026, seven sittings. The seven-sittings post quotes these numbers in its prose,
 *  so a later post that needs more sittings takes its own snapshot. */

import raw from "./journey.json";
import spectra from "./spectra.json";

export const STEP = raw.days[0].alpha.step_s; // seconds per point of the alpha curve
export const END = 826; // the timer's last cue, "Stop the recording"
export const X_MAX = 840;
export const INSTRUCTIONS = raw.instructions_s;

export const cues = [
  ...raw.cues.map(c => ({ t: c.t, label: c.label })),
  { t: END, label: "Stop the recording" },
];

/** The words the timer speaks at each cue. */
export const spoken: Record<number, string> = {
  60: "Close your eyes",
  180: "Start the meditation",
  646: "End of meditation. Keep your eyes closed",
  766: "Open your eyes",
  [END]: "Stop the recording",
};

export const blocks = [
  { from: 0, to: 60, label: "Eyes open", kind: "open" },
  { from: 60, to: 180, label: "Eyes closed", kind: "closed" },
  { from: 180, to: 646, label: "Meditation", kind: "med" },
  { from: 646, to: 766, label: "Eyes closed", kind: "closed" },
  { from: 766, to: END, label: "Eyes open", kind: "open" },
] as const;

export const blockAt = (t: number) =>
  t < 180 + INSTRUCTIONS && t >= 180
    ? "Meditation: the app's instructions"
    : (blocks.find(b => t >= b.from && t < b.to)?.label ?? "Eyes open");

const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });

/** A meditation day, or a silent day: the same sitting with the app muted and no practice. */
export type Kind = "meditation" | "silent";

export const days = raw.days.map((d, i) => ({
  key: `d${i + 1}` as "d1" | "d2",
  date: d.date,
  label: fmtDay(d.date),
  kind: d.kind as Kind,
  /** Alpha share at the middle of each 15 s, in seconds of the timer, lined up on eyes closing. */
  alpha: d.alpha.share
    .map((v, j) => ({ t: j * STEP + STEP / 2 - d.offset_s, v }))
    .filter(p => p.t >= 0 && p.t <= X_MAX),
  state: d.state,
  /** Each rhythm's own power against the eyes-closed rest before: [during the sitting, after it]. -0.35 is 35% lower. */
  change: d.change,
  checks: d.checks,
}));

export const alphaAt = (day: (typeof days)[number], t: number) => {
  let best = day.alpha[0];
  for (const p of day.alpha)
    if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  return best.v;
};

export const BANDS = {
  alpha: { name: "Alpha", hz: "8–12 Hz" },
  theta: { name: "Theta", hz: "4–8 Hz" },
  beta: { name: "Beta", hz: "12–30 Hz" },
} as const;
export type Band = keyof typeof BANDS;

export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const times = (v: number) => `${v.toFixed(1)}×`;
export const mmss = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

export const scale = (d0: number, d1: number, r0: number, r1: number) => {
  const f = (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  f.invert = (p: number) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
  return f;
};

export const line = (pts: [number, number][]) =>
  pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
    .join("");

const [d1, d2] = days;
const first = (b: Band, d = d1) => d.state[b][0];
const lastOf = (b: Band, d = d1) => d.state[b][d.state[b].length - 1];

/** Numbers the prose quotes. */
export const facts = {
  n: days.length,
  first: days[0].label,
  last: days[days.length - 1].label,
  reactivity: days.map(d => d.checks.reactivity.pre),
  alpha: [d1, d2].map(d => [first("alpha", d), lastOf("alpha", d)]),
  beta: [d1, d2].map(d => [first("beta", d), lastOf("beta", d)]),
  theta: [d1, d2].map(d => [first("theta", d), lastOf("theta", d)]),
  centre: days.map(d => d.checks.baseline.alpha_centre_hz),
  timing: d2.checks.timing,
  /** Correlation of the two days' eyes-closed spectra before the meditation, 1–30 Hz. */
  get spectrumR() {
    const [a, b] = spectrum.days.map(d => d.blocks["closed/pre"].share);
    const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
    const ma = mean(a);
    const mb = mean(b);
    let sab = 0, saa = 0, sbb = 0;
    a.forEach((x, i) => {
      sab += (x - ma) * (b[i] - mb);
      saa += (x - ma) ** 2;
      sbb += (b[i] - mb) ** 2;
    });
    return sab / Math.sqrt(saa * sbb);
  },
};

/** Each sitting's spectrum per block, from analysis/monkey/spectra.py. */
export const spectrum = {
  bin: spectra.bin_hz,
  hz: spectra.hz,
  days: spectra.days as { date: string; blocks: Record<string, { windows: number; share: number[] }> }[],
};

export const SPECTRUM_BLOCKS = [
  { key: "open/pre", label: "Eyes open" },
  { key: "closed/pre", label: "Eyes closed" },
  { key: "meditation", label: "Meditation" },
  { key: "closed/post", label: "After" },
] as const;
