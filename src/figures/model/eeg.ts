// Fig. 2. A generated stand-in for a brain-wave trace. Nothing here is a recording.
// The trace is built as a sum: five band-limited parts (each a handful of sine waves whose
// frequencies all lie inside one band) plus a little broadband noise. The seed is fixed, so
// the drawing is the same on every load. This file runs only when the page is built.

export const SECONDS = 2;      // length of the trace
export const ROW = 38;         // height of one band row, px
export const H = ROW * 5;      // height of the plot, px
export const W = 1000;         // path units across the plot
export const Q = 4;            // path units per px, vertically
export const CUT = 40;         // where the divider stands before anyone moves it, percent
const GAIN = 9.5;              // px per unit of amplitude; the same for every trace
const SEED = 20261219;

/** Band limits as in the IFCN glossary (Kane et al. 2017); see SOURCES.md. */
const SPEC = [
  { id: 'delta', sym: 'δ', range: '0.5–4 Hz', lo: 0.8, hi: 3.4, rms: 1.0, n: 101 },
  { id: 'theta', sym: 'θ', range: '4–8 Hz', lo: 4.4, hi: 7.6, rms: 0.52, n: 201 },
  { id: 'alpha', sym: 'α', range: '8–13 Hz', lo: 8.6, hi: 12.4, rms: 0.7, n: 251 },
  { id: 'beta', sym: 'β', range: '14–30 Hz', lo: 15, hi: 28, rms: 0.3, n: 501 },
  { id: 'gamma', sym: 'γ', range: '30–80 Hz', lo: 32, hi: 58, rms: 0.16, n: 1001 },
] as const;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED);
const PARTS = 7;
const N = 1001;                // samples of the summed trace

/** One band: a function of time, scaled so its root-mean-square size is `rms`. */
function band(lo: number, hi: number, rms: number) {
  const parts = Array.from({ length: PARTS }, () => ({ f: lo + (hi - lo) * rand(), a: 0.45 + rand(), ph: 2 * Math.PI * rand() }));
  const raw = (t: number) => parts.reduce((s, p) => s + p.a * Math.sin(2 * Math.PI * p.f * t + p.ph), 0);
  let sq = 0;
  for (let i = 0; i < N; i++) sq += raw((i / (N - 1)) * SECONDS) ** 2;
  const k = rms / Math.sqrt(sq / N);
  return (t: number) => k * raw(t);
}

const fns = SPEC.map((b) => band(b.lo, b.hi, b.rms));
const noise = Array.from({ length: N }, () => (rand() + rand() + rand() - 1.5) * 0.11);

/** A compact path: one move, then relative steps of constant width. */
function path(values: number[], centre: number) {
  const dx = W / (values.length - 1);
  const y = values.map((v) => Math.round((centre - v * GAIN) * Q));
  let d = `M0 ${y[0]}l`;
  for (let i = 1; i < y.length; i++) { const dy = y[i] - y[i - 1]; d += (dy < 0 ? `${dx}${dy}` : `${dx} ${dy}`) + (i < y.length - 1 ? ' ' : ''); }
  return d;
}

const sample = (fn: (t: number) => number, n: number) => Array.from({ length: n }, (_, i) => fn((i / (n - 1)) * SECONDS));

export const bands = SPEC.map((b, i) => ({ id: b.id, sym: b.sym, range: b.range, d: path(sample(fns[i], b.n), ROW * (i + 0.5)) }));
export const raw = path(Array.from({ length: N }, (_, i) => fns.reduce((s, fn) => s + fn((i / (N - 1)) * SECONDS), 0) + noise[i]), H / 2);
export const viewBox = `0 0 ${W} ${H * Q}`;
