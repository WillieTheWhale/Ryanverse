// Each page stands at its own place in the forest. The menu is also a map:
// pages further down the menu stand deeper in the trees.
export const PLACES = ['home', 'research', 'medicine', 'advocacy', 'urc', 'writing', 'cv', 'lost', 'spare-a', 'spare-b', 'spare-c'] as const;
export type Place = (typeof PLACES)[number];
const BY_PAGE: Record<string, Place> = { '/': 'home', '/research/': 'research', '/medicine/': 'medicine', '/advocacy/': 'advocacy', '/urc/': 'urc', '/writing/': 'writing', '/cv/': 'cv', lost: 'lost' };
const SPARE: Place[] = ['spare-a', 'spare-b', 'spare-c'];

/** The place for a page address. Pages Ryan adds later are spread over the spare places. */
export function placeFor(href: string): Place {
  if (BY_PAGE[href]) return BY_PAGE[href];
  let h = 0;
  for (const c of href) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return SPARE[h % SPARE.length];
}
/** The still pictures of a place: what the page shows before, or instead of, the live forest. */
export function stillFor(place: Place) {
  return { desk: `/forest/stills/${place}-desk.webp`, wide: `/forest/stills/${place}-wide.webp`, narrow: `/forest/stills/${place}-narrow.webp` };
}

// A few things have been left in the forest. Each stands a little past the end of one page's walk, so only someone who
// walks on after the text has ended will come to it. Nobody needs them to use the site.
export type FindKey = 'stone-angel' | 'pylon-wings' | 'foil-star' | 'turning-cd' | 'tape-player';
export const FIND_AT: Partial<Record<Place, FindKey>> = { advocacy: 'stone-angel', urc: 'pylon-wings', medicine: 'foil-star', research: 'turning-cd', writing: 'tape-player' };
/** what each one is called where words are needed */
export const FIND_NAMES: Record<FindKey, string> = { 'stone-angel': 'a stone angel', 'pylon-wings': 'a pole with wings', 'foil-star': 'a foil star', 'turning-cd': 'a disc on a thread', 'tape-player': 'a tape player' };
