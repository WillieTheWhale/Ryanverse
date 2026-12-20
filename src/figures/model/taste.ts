// Fig. 3. A textbook picture of blocking, not a measurement. Used both when the page is built
// (to draw the figure as it first appears) and in the browser (to redraw it as the slider moves).

export const MAX = 100;        // slider positions 0…100
export const START = 50;       // where the slider stands before anyone moves it
export const FREE = 8;         // loose lactisole molecules that can be drawn

/** Slider position to amount of lactisole, counted in multiples of the amount that halves the
 *  response. Position 0 is none at all; positions 1…100 are a logarithmic scale from 0.01 to 100. */
export const amount = (v: number) => (v <= 0 ? 0 : 10 ** ((v - 50) / 25));
/** Share of the full response that remains: the one-site inhibition curve 1 / (1 + amount). */
export const remains = (v: number) => 1 / (1 + amount(v));
/** How many loose lactisole molecules the drawing shows. */
export const loose = (v: number) => (v <= 0 ? 0 : Math.min(FREE, 1 + Math.floor(((v - 1) / (MAX - 1)) * FREE)));

// The response over time, in a box PW × PH path units; the plot stretches the box to fit.
export const PW = 300;
export const PH = 150;
export const FULL = 132;       // height of the full response, path units
export const ON = 0.14;        // the sweet stimulus starts here (share of the time axis)
export const OFF = 0.6;        // and stops here
const rise = (u: number) => (1 - Math.exp(-u / 0.035)) * (0.86 + 0.14 * Math.exp(-u / 0.2));
const shape = (t: number) => (t < ON ? 0 : t < OFF ? rise(t - ON) : rise(OFF - ON) * Math.exp(-(t - OFF) / 0.075));
const STEPS = 150;
const PEAK = Math.max(...Array.from({ length: STEPS + 1 }, (_, i) => shape(i / STEPS)));

/** The path of one response whose size is `k` (1 = full). */
export function trace(k: number) {
  let d = '';
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    d += `${i ? 'L' : 'M'}${+(t * PW).toFixed(1)} ${+(PH - (FULL * k * shape(t)) / PEAK).toFixed(1)}`;
  }
  return d;
}

/** Length of the "signal" arrow under the receptor, px. */
export const arrow = (k: number) => 5 + 25 * k;

const num = (x: number) => (x >= 10 ? String(Math.round(x)) : x >= 1 ? String(+x.toFixed(1)) : String(+x.toPrecision(1)));
/** The amount in words, for the slider itself. */
export const amountWords = (v: number) => (v <= 0 ? 'none' : `${num(amount(v))} times the halving amount`);
/** The state in words. The second sentence is tied with no-break spaces, so a narrow column breaks between the two. */
export const words = (v: number) => {
  const pc = Math.round(remains(v) * 100);
  const response = v <= 0 ? 'Response: full size.' : `Response: ${pc < 1 ? 'under 1' : pc}% of full size.`;
  return `Lactisole: ${v <= 0 ? 'none' : `${num(amount(v))}\u00a0× the halving amount`}. ${response.replace(/ /g, '\u00a0')}`;
};
