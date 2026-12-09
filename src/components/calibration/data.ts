/** Placeholder per-person curves, simulated deterministically until the real ones are computed. */

export const K = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 60];
export const K_MAX = K[K.length - 1];
export const K_DAYS = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 52];
export const TEST_PER_CLASS = 20;
export const TEST_N = 2 * TEST_PER_CLASS;
export const NEXT_DAY_N = 144;
export const SECONDS_PER_TRIAL = 7.5;
export const SESSION_TRIALS = 288;
export const BAR = 0.7;

export const minutes = (k: number) => (2 * k * SECONDS_PER_TRIAL) / 60;

export type Person = { id: number; own: number[]; strangers: number };
export type DayPerson = { id: string; sameDay: number[]; nextDay: number[] };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rand: () => number) {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

const quantize = (p: number, n: number) =>
  Math.round(Math.min(1, Math.max(0, p)) * n) / n;

const rise = (ceiling: number, k: number, tau: number) =>
  0.5 + (ceiling - 0.5) * (1 - Math.exp(-k / tau));

function simulatePeople(): Person[] {
  const rand = mulberry32(2026);
  return Array.from({ length: 87 }, (_, i) => {
    const ceiling = 0.5 + 0.46 * Math.pow(rand(), 1.1);
    const tau = 6 + 16 * rand();
    const block = 0.03 * normal(rand);
    const own = K.map(k =>
      quantize(rise(ceiling, k, tau) + block + 0.03 * normal(rand), TEST_N)
    );
    const share = 0.15 + 0.6 * rand();
    const strangers = quantize(
      0.5 + (ceiling - 0.5) * share + block + 0.03 * normal(rand),
      TEST_N
    );
    return { id: i + 1, own, strangers };
  });
}

function simulateDays(): DayPerson[] {
  const rand = mulberry32(9);
  return Array.from({ length: 9 }, (_, i) => {
    const ceiling = 0.55 + 0.38 * rand();
    const tau = 5 + 12 * rand();
    const keep = 0.3 + 0.6 * rand();
    const sameDay = K_DAYS.map(k =>
      quantize(rise(ceiling, k, tau) + 0.03 * normal(rand), TEST_N)
    );
    const nextDay = K_DAYS.map(k =>
      quantize(
        0.5 + (rise(ceiling, k, tau) - 0.5) * keep + 0.02 * normal(rand),
        NEXT_DAY_N
      )
    );
    return { id: `A0${i + 1}`, sameDay, nextDay };
  });
}

export const people = simulatePeople();
export const days = simulateDays();

export function quantile(values: number[], q: number) {
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

function crossing(curve: number[], level: number): number | null {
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
  daysNextLower: days.filter(d => d.nextDay[d.nextDay.length - 1] < d.sameDay[d.sameDay.length - 1]).length,
};

export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const round = (v: number | null) => (v === null ? "—" : String(Math.round(v)));
export const mins = (k: number) => {
  const m = minutes(k);
  return m < 10 ? m.toFixed(1).replace(/\.0$/, "") : String(Math.round(m));
};
