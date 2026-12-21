// Fig. 1. The geometry of the route. Its words are in src/lib/words.ts, where Ryan can change them. As they came,
// every statement is general, published science, worded with the doubt it carries; the sources are in SOURCES.md.
// The last step is an open question and is drawn as one. Nothing is a result from any laboratory's own work.

export interface Stage { at: [number, number]; num: [number, number] }

export const PLATE = { w: 280, h: 412 };

/** The six stops, in order. `at` is the stop's place on the plate, `num` where its numeral sits.
 *  (GutBrain.astro hands the six places to the stylesheet as --gb1 … --gb6.) */
export const stages: Stage[] = [
  { at: [58, 376], num: [40, 363] },
  { at: [104, 353], num: [85, 349] },
  { at: [140, 294], num: [140, 313.5] },
  { at: [148, 244], num: [166, 239] },
  { at: [158, 144], num: [177, 151] },
  { at: [138, 62], num: [119, 66] },
];

/** The vagus nerve, from its endings under the gut lining up to the brainstem. */
export const nerve = 'M148 244C148 228 146 218 141 206C134 190 130 176 138 162C143 153 150 148 158 144';
/** The open question: from the brainstem on into the brain. */
export const onward = 'M158 144C160 128 154 112 148 100C142 88 138 76 138 62';
const tail = (d: string) => d.slice(d.indexOf('C'));
/** The whole route the handle travels, through all six stops. */
export const route = `M58 376C74 368 90 360 104 353C118 346 134 340 140 326L140 296L140 276C140 264 148 258 148 244${tail(nerve)}${tail(onward)}`;
