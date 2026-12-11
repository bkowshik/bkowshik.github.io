/** The mixing toy: a few rhythmic sources on the cortex, blurred onto the 27 electrodes of Dreyer et al. (2023).

Each electrode records a weighted sum of the sources. Through skull and scalp a source spreads over a wider patch
(a wider Gaussian), and a share of every recording is common to all electrodes: the reference electrode and activity
too deep or distant to place. Imagining a hand halves that hand area's rhythm (a 75% drop in power). Closing the eyes
strengthens the rhythm at the back of the head, which is broad enough to reach the hand areas. The Laplacian
subtracts from each electrode the mean of its four nearest neighbours.
Picked so that, through the skull, neighbouring electrodes correlate about as strongly as in the real recordings. */

import { positions } from "../calibration/data";

export type Task = "rest" | "left" | "right";
export type Knobs = {
  skull: number;
  eyes: number;
  laplacian: boolean;
  task: Task;
};

type Source = {
  name: string;
  x: number;
  y: number;
  depth: number;
  amp: number;
  hz: number;
};

export const SOURCES: Source[] = [
  { name: "right hand", x: -0.5, y: 0, depth: 0, amp: 1, hz: 11 },
  { name: "left hand", x: 0.5, y: 0, depth: 0, amp: 1, hz: 11.5 },
  { name: "feet", x: 0, y: 0, depth: 0.1, amp: 0.8, hz: 12 },
  { name: "vision", x: 0, y: -0.8, depth: 0.5, amp: 1, hz: 10 },
  { name: "", x: -0.3, y: 0.55, depth: 0, amp: 0.6, hz: 9.5 },
  { name: "", x: 0.3, y: 0.55, depth: 0, amp: 0.6, hz: 10.5 },
  { name: "", x: -0.3, y: -0.45, depth: 0, amp: 0.6, hz: 12.5 },
  { name: "", x: 0.3, y: -0.45, depth: 0, amp: 0.6, hz: 9 },
];
const COMMON_HZ = 10.5;
const NOISE = 0.01;
export const IMAGERY_AMP = 0.5;
export const EYES = { open: 0.5, closed: 3.5 };

const n = positions.length;
const neighbours = positions.map(([x, y], i) =>
  positions
    .map(([u, v], j) => [Math.hypot(u - x, v - y), j] as const)
    .filter(([, j]) => j !== i)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 4)
    .map(([, j]) => j)
);

/** Source amplitudes for a task: the imagined hand's rhythm halves. The last entry is the common part. */
export function amplitudes(k: Knobs) {
  const a = SOURCES.map(s => s.amp);
  a[3] = k.eyes;
  if (k.task === "right") a[0] *= IMAGERY_AMP;
  if (k.task === "left") a[1] *= IMAGERY_AMP;
  return [...a, 0.9 * k.skull];
}

/** Gain from each source (and the common part) to each electrode, after the Laplacian if it is on. */
export function gains(k: Knobs): number[][] {
  const sigma = 0.06 + 0.18 * k.skull;
  const L = positions.map(([x, y]) => [
    ...SOURCES.map(s => {
      const w2 = sigma * sigma + s.depth * s.depth;
      return Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / (2 * w2));
    }),
    1,
  ]);
  if (!k.laplacian) return L;
  return L.map((row, i) =>
    row.map((g, s) => g - neighbours[i].reduce((t, j) => t + L[j][s], 0) / 4)
  );
}

const noiseGain = (k: Knobs) => (k.laplacian ? 1 + 4 / 16 : 1);

/** Band power at every electrode for the knobs' task, and at rest. */
export function powers(k: Knobs) {
  const G = gains(k);
  const at = (a: number[]) =>
    G.map(
      row =>
        row.reduce((t, g, s) => t + (g * a[s]) ** 2, 0) + NOISE * noiseGain(k)
    );
  return {
    task: at(amplitudes(k)),
    rest: at(amplitudes({ ...k, task: "rest" })),
  };
}

/** Percent change in band power from rest, per electrode. */
export function change(k: Knobs) {
  const { task, rest } = powers(k);
  return task.map((p, i) => 100 * (p / rest[i] - 1));
}

/** Correlation between two electrodes' signals at rest. */
export function correlation(k: Knobs, i: number, j: number) {
  const G = gains(k);
  const a = amplitudes({ ...k, task: "rest" });
  const cov = (p: number, q: number) =>
    G[p].reduce((t, g, s) => t + g * G[q][s] * a[s] * a[s], 0) +
    (p === q ? NOISE * noiseGain(k) : 0);
  return cov(i, j) / Math.sqrt(cov(i, i) * cov(j, j));
}

/** A rhythm that waxes and wanes: a sine whose amplitude and phase wander slowly. */
export class Rhythm {
  phase = Math.random() * 2 * Math.PI;
  env = 1;
  envV = 0;
  drift = 0;
  constructor(public hz: number) {}
  step(dt: number) {
    this.envV +=
      (-(this.env - 1) * 3 - this.envV * 2) * dt +
      (Math.random() - 0.5) * 6 * Math.sqrt(dt);
    this.env = Math.max(0.3, this.env + this.envV * dt);
    this.drift += (Math.random() - 0.5) * 2.5 * Math.sqrt(dt);
    this.phase += 2 * Math.PI * this.hz * dt;
    return this.env * Math.sin(this.phase + this.drift);
  }
}

export const rhythms = () => [
  ...SOURCES.map(s => new Rhythm(s.hz)),
  new Rhythm(COMMON_HZ),
];

export const index = (name: string, channels: string[]) =>
  channels.indexOf(name);
export { n as N_CHANNELS };
