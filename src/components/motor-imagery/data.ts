/** The post's numbers, from analysis/motor-imagery on Dreyer2023 (87 people), joined to the calibration post's accuracies. */

import raw from "./motor-imagery.json";
import {
  people as calibPeople,
  cast as calibCast,
  K,
} from "../calibration/data";

export type Person = (typeof raw.people)[number] & { accuracy: number };

const last = K.length - 1;
const accuracy = new Map(calibPeople.map(p => [p.id, p.own[last]]));

export const people: Person[] = raw.people
  .filter(p => accuracy.has(p.id))
  .map(p => ({ ...p, accuracy: accuracy.get(p.id)! }));
export const byId = new Map(people.map(p => [p.id, p]));

export const T = raw.t;
export const STEP = raw.step;
export const SPAN = raw.span as [number, number];
export const FREQS = raw.freqs;
export const BASELINE = raw.baseline as [number, number];
export const IMAGERY = raw.imagery as [number, number];
export const channels = raw.channels;
export const corrC3 = raw.corrC3;
export const corrC4 = raw.corrC4;

/** The trial's timeline, in seconds from the arrow (Dreyer et al., 2023). */
export const TIMELINE = {
  cross: -3,
  beep: -1,
  arrow: 0,
  feedback: 1.25,
  end: 5,
};

export const textbook = byId.get(raw.textbook)!;
export const cast = {
  A: byId.get(calibCast.A.id)!,
  B: byId.get(calibCast.B.id)!,
  C: byId.get(calibCast.C.id)!,
};

export function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = (s.length - 1) / 2;
  return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
}

/** Mean of a time course over the imagery window. */
export function during(course: number[]) {
  const v = course.filter((_, i) => T[i] >= IMAGERY[0] && T[i] < IMAGERY[1]);
  return v.reduce((s, x) => s + x, 0) / v.length;
}

/** Ranks from 0, ties sharing their average rank, as Spearman's correlation needs. */
function rank(v: number[]) {
  const order = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(v.length);
  for (let k = 0; k < order.length; ) {
    let end = k;
    while (end + 1 < order.length && order[end + 1][0] === order[k][0]) end++;
    for (let m = k; m <= end; m++) r[order[m][1]] = (k + end) / 2;
    k = end + 1;
  }
  return r;
}

function pearson(a: number[], b: number[]) {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let ab = 0,
    aa = 0,
    bb = 0;
  a.forEach((x, i) => {
    ab += (x - ma) * (b[i] - mb);
    aa += (x - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  });
  return ab / Math.sqrt(aa * bb);
}

export const spearman = (a: number[], b: number[]) => pearson(rank(a), rank(b));

/** How much lower the opposite side is than the same side during imagery, in the person's own band, as a positive number of dB. */
export const gap = (p: Person) => -p.lat;

/** People whose C3 and C4 differ by over 6 dB on average across the whole spectrum: a faulty electrode, not a brain. */
const offset = (p: Person) =>
  (10 * p.specContra.reduce((t, c, i) => t + c - p.specIpsi[i], 0)) /
  p.specContra.length;
export const faulty = people.filter(p => Math.abs(offset(p)) > 6);
/** Everyone else: the people the one-sided drop is compared across. */
export const usable = people.filter(p => Math.abs(offset(p)) <= 6);

const bandMid = (p: Person) => (p.band[0] + p.band[1]) / 2;
const clear = usable.filter(p => gap(p) >= 1);
const withEyes = people.filter(p => p.eyesBack !== undefined);

export const stats = {
  n: people.length,
  muDrop: median(people.map(p => p.muDrop)),
  muIpsi: median(people.map(p => p.muIpsi)),
  muLapDrop: median(people.map(p => p.muLapDrop)),
  muLapIpsi: median(people.map(p => p.muLapIpsi)),
  corrNear: median(people.map(p => p.corr["C3-C1"])),
  corrMid: median(people.map(p => p.corr["C3-Cz"])),
  corrFar: median(people.map(p => p.corr["C3-C4"])),
  corrLap: median(people.map(p => p.corr["L-C3-L-C4"])),
  usable: usable.length,
  faulty: faulty.map(p => p.id),
  gapAccuracy: spearman(
    usable.map(gap),
    usable.map(p => p.accuracy)
  ),
  peakAccuracy: spearman(
    people.filter(p => p.peak != null).map(p => p.peak!),
    people.filter(p => p.peak != null).map(p => p.accuracy)
  ),
  clear: clear.length,
  clearMu: clear.filter(p => bandMid(p) <= 13).length,
  clearBeta: clear.filter(p => bandMid(p) > 13).length,
  eyesBack: withEyes.length ? median(withEyes.map(p => p.eyesBack!)) : 0,
  eyesCentral: withEyes.length ? median(withEyes.map(p => p.eyesCentral!)) : 0,
  eyesN: withEyes.length,
  peakLo: Math.min(
    ...people.filter(p => p.peak !== null && p.peak! >= 1).map(p => p.peakHz!)
  ),
  peakHi: Math.max(
    ...people.filter(p => p.peak !== null && p.peak! >= 1).map(p => p.peakHz!)
  ),
};

export const pct = (v: number) => `${Math.round(Math.abs(v))}%`;
export const signed = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.round(Math.abs(v))}%`;
export const two = (v: number) =>
  v.toFixed(2).replace(/^0/, "").replace(/^-0/, "−");
export const db = (v: number) => `${v.toFixed(1)} dB`;
