// Fig. 1. The words and the geometry of the route. Every statement here is general, published
// science, worded with the doubt it carries; the sources are in SOURCES.md. The last step is an
// open question and is drawn as one. Nothing here is a result from any laboratory's own work.

export interface Stage { title: string; html: string; at: [number, number]; num: [number, number] }

export const PLATE = { w: 280, h: 412 };

/** The six stops, in order. `at` is the stop's place on the plate, `num` where its numeral sits.
 *  (GutBrain.astro hands the six places to the stylesheet as --gb1 … --gb6.) */
export const stages: Stage[] = [
  { title: 'The bacterium', html: '<i>Roseburia intestinalis</i> lives in the human colon and ferments dietary fibre.', at: [58, 376], num: [40, 363] },
  { title: 'What it makes', html: 'One product is butyrate, a short-chain fatty acid.', at: [104, 353], num: [85, 349] },
  { title: 'The cell it reaches', html: 'In cell and animal studies, such fatty acids prompt L cells of the gut lining to release the hormone GLP-1.', at: [140, 294], num: [140, 313.5] },
  { title: 'The receptor', html: 'GLP-1 lasts only minutes in blood, so it is thought to act close by, on GLP-1 receptors of vagal nerve endings.', at: [148, 244], num: [166, 239] },
  { title: 'The path to the brain', html: 'The vagus nerve carries signals from the gut to the brainstem.', at: [158, 144], num: [177, 151] },
  { title: 'Pain and mood', html: 'An open question. GLP-1 receptor drugs have eased pain in animal studies and modestly lowered depression scores in some trials. Whether this bacterium acts by this route in chronic pain with depression is not known.', at: [138, 62], num: [119, 66] },
];

/** The vagus nerve, from its endings under the gut lining up to the brainstem. */
export const nerve = 'M148 244C148 228 146 218 141 206C134 190 130 176 138 162C143 153 150 148 158 144';
/** The open question: from the brainstem on into the brain. */
export const onward = 'M158 144C160 128 154 112 148 100C142 88 138 76 138 62';
const tail = (d: string) => d.slice(d.indexOf('C'));
/** The whole route the handle travels, through all six stops. */
export const route = `M58 376C74 368 90 360 104 353C118 346 134 340 140 326L140 296L140 276C140 264 148 258 148 244${tail(nerve)}${tail(onward)}`;
