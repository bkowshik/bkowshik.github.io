/** The post's numbers, from analysis/calibration on Dreyer2023 (87 people) and BNCI2014_001 (9 people, two days). */

import raw from "./calibration.json";

export const K = raw.dreyer.k;
export const K_MAX = K[K.length - 1];
export const K_DAYS = raw.bnci.k;
export const TEST_PER_CLASS = 20;
export const TEST_N = 2 * TEST_PER_CLASS;
export const SECONDS_PER_TRIAL = raw.dreyer.trialSeconds;
export const CALIBRATION_RUNS = 2;
export const RUN_TRIALS = 40;
export const BAR = 0.7;

export const minutes = (k: number) => (2 * k * SECONDS_PER_TRIAL) / 60;

export type Person = (typeof raw.dreyer.people)[number];
export const people: Person[] = raw.dreyer.people;
export const days = raw.bnci.people;
export const channels = raw.dreyer.channels;
const cz = raw.dreyer.pos[channels.indexOf("Cz")];
/** Electrode positions on a head of radius 1, centred on Cz as EEGLAB draws them. */
export const positions = raw.dreyer.pos.map(
  ([x, y]) => [x - cz[0], y - cz[1]] as [number, number]
);

export function quantile(values: number[], q: number) {
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export function crossing(curve: number[], level: number): number | null {
  if (curve[0] >= level) return K[0];
  for (let i = 1; i < curve.length; i++) {
    if (curve[i] >= level) {
      const t = (level - curve[i - 1]) / (curve[i] - curve[i - 1]);
      return K[i - 1] + t * (K[i] - K[i - 1]);
    }
  }
  return null;
}

function chanceThreshold(n: number, alpha = 0.05) {
  const pmf = (m: number) => {
    let logC = 0;
    for (let j = 1; j <= m; j++) logC += Math.log((n - m + j) / j);
    return Math.exp(logC - n * Math.LN2);
  };
  let tail = 0;
  for (let m = n; m >= 0; m--) {
    tail += pmf(m);
    if (tail > alpha) return (m + 1) / n;
  }
  return 1;
}

function correlation(a: number[], b: number[]) {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  const dot = (u: number[], mu: number, v: number[], mv: number) =>
    u.reduce((s, x, i) => s + (x - mu) * (v[i] - mv), 0);
  return dot(a, ma, b, mb) / Math.sqrt(dot(a, ma, a, ma) * dot(b, mb, b, mb));
}

const column = (i: number) => people.map(p => p.own[i]);
const last = K.length - 1;

const median = K.map((_, i) => quantile(column(i), 0.5));
const q25 = K.map((_, i) => quantile(column(i), 0.25));
const q75 = K.map((_, i) => quantile(column(i), 0.75));
const strangersMedian = quantile(
  people.map(p => p.strangers),
  0.5
);
const byFull = [...people].sort((a, b) => a.own[last] - b.own[last]);
const at = (q: number) => byFull[Math.round(q * (byFull.length - 1))];

export const cast = { A: at(0.9), B: at(0.5), C: at(0.1) };

const side = (p: Person) =>
  p.pattern[channels.indexOf("C4")] - p.pattern[channels.indexOf("C3")];
/** The textbook case: the person whose rhythm differs most between the two sides of the head. */
export const clearest = people.reduce((best, p) => (side(p) > side(best) ? p : best));

export const stats = {
  n: people.length,
  median,
  q25,
  q75,
  strangersMedian,
  atBar: K.map((_, i) => column(i).filter(v => v >= BAR).length),
  cross70: crossing(median, BAR),
  crossStrangers: crossing(median, strangersMedian),
  neverBar: people.filter(p => p.own[last] < BAR).length,
  ownBeatsStrangers: people.filter(p => p.own[last] > p.strangers).length,
  chance: chanceThreshold(TEST_N),
  yMin: Math.max(
    0.3,
    Math.floor(
      Math.min(...people.flatMap(p => [...p.own, p.strangers])) * 10
    ) / 10
  ),
  daysNextLower: days.filter(
    d => d.nextDay[d.nextDay.length - 1] < d.sameDay[d.sameDay.length - 1]
  ).length,
  daysMaxChange: Math.max(
    ...days.map(d =>
      Math.abs(d.nextDay[d.nextDay.length - 1] - d.sameDay[d.sameDay.length - 1])
    )
  ),
  bothBelowChance: people.filter(
    p => p.own[last] < chanceThreshold(TEST_N) && p.strangers < chanceThreshold(TEST_N)
  ).length,
  strangersBetter: people.filter(p => p.strangers > p.own[last]).length,
  ownStrangersCorrelation: correlation(
    people.map(p => p.own[last]),
    people.map(p => p.strangers)
  ),
};

export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const round = (v: number | null) =>
  v === null ? "—" : String(Math.round(v));
export const mins = (k: number) => {
  const m = minutes(k);
  return m < 10 ? m.toFixed(1).replace(/\.0$/, "") : String(Math.round(m));
};
export const cues = (k: number) =>
  minutes(k) < 1 ? `${Math.round(minutes(k) * 60)} s` : `${mins(k)} min`;
