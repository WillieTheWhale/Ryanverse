// The forest as a place: where each page stands in it, and how the camera moves there.
// Distances are metres. x runs east, z runs south (the camera mostly looks north, toward -z), y is up.
import { Vector3 } from 'three';
import { makePath, groundY } from './engine.js';
import { FIND_AT, type FindKey, type Place } from './places';

type P3 = [number, number, number];
interface Hero { name: string; x: number; z: number; top: number; rot: number; slim?: number }
interface Station {
  /** the camera's rail; height is metres above the ground under it unless `abs` is set */
  rail: P3[];
  abs?: boolean;
  /** tilt up (+) or down (-) in radians, at the start and at the end */
  pitch?: [number, number];
  /** a point to keep looking at during the first part of the move */
  look?: P3;
  lookFor?: number;
  /** trees placed by hand: the picture you see first */
  heroes?: Hero[];
  /** where no tall tree may stand */
  opening?: (x: number, z: number) => boolean;
  /** metres moved per pixel scrolled, at most */
  pace?: number;
}
const TOP: Record<string, number> = { fir_a: 18.87, fir_b: 14.04, fir_c: 14.51, yf_a: 8.8, yf_b: 7.8, yf_c: 5.9 };
const H = (name: string, x: number, z: number, top: number, rot: number, slim = 1): Hero => ({ name, x, z, top, rot, slim });
const cone = (ax: number, az: number, yaw: number, len: number, w0: number, spread: number) => (x: number, z: number) => {
  const dx = x - ax, dz = z - az, f = dx * Math.sin(yaw) - dz * Math.cos(yaw), s = Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw));
  return f > -6 && f < len && s < w0 + Math.max(f, 0) * spread;
};
const disc = (ax: number, az: number, r: number) => (x: number, z: number) => (x - ax) ** 2 + (z - az) ** 2 < r * r;
const any = (...f: ((x: number, z: number) => boolean)[]) => (x: number, z: number) => f.some((g) => g(x, z));

export const STATIONS: Record<Place, Station> = {
  // Home: the picture from the reference. Treetops against empty fog; scrolling lowers the camera into the trees.
  home: {
    abs: true,
    rail: [[0, 13.6, 12], [2.2, 13.1, 7], [5.6, 11.6, 1.5], [8.2, 9.2, -5], [9.2, 6.6, -12], [8.6, 4.4, -19]],
    look: [0, 15.8, -10], lookFor: 0.3, pitch: [0, -0.05],
    heroes: [
      H('fir_a', -4.7, -3, 16.7, 0.6), H('fir_b', -1.6, -9, 15.1, 2.1), H('fir_c', 1.0, -5, 16.3, 4.0), H('fir_b', 2.4, -2, 16.2, 1.0), H('fir_c', -6.6, -1, 14.9, 0.3),
      H('fir_a', 15, -20, 14.9, 5.1), H('fir_a', -9.5, -22, 15.4, 3.3), H('fir_b', 1.5, -23, 15.0, 2.6), H('fir_a', -3, -31, 14.8, 2.2), H('fir_b', 15.5, -33, 16, 1.4),
      H('fir_a', -15.5, -13, 16.4, 0.2), H('fir_c', 17.5, -9, 15.2, 4.4), H('fir_a', -22, -24, 16.8, 1.9), H('fir_b', 22, -22, 15.5, 0.9),
    ],
    opening: any(cone(0, 12, 0, 46, 6, 0.62), disc(0, 12, 15)),
  },
  research: { rail: [[-52, 1.15, -34], [-51, 1.1, -40], [-49, 1.1, -46], [-48.5, 1.15, -52]], pitch: [0.03, 0.05] },
  medicine: { rail: [[50, 1.7, -42], [49, 1.7, -49], [47, 1.7, -56], [46.5, 1.7, -63]], pitch: [0.06, 0.02] },
  advocacy: { rail: [[-46, 2.4, -112], [-44, 2.2, -118], [-41, 2.0, -124], [-40, 1.9, -131]], pitch: [0.0, 0.0] },
  urc: { rail: [[44, 1.6, -128], [44.5, 1.7, -134], [45.5, 1.9, -140], [46, 2.2, -146]], pitch: [0.34, 0.22] },
  writing: { rail: [[-2, 1.5, -84], [-1, 1.5, -90], [1, 1.5, -96], [1.5, 1.5, -103]], pitch: [-0.02, 0.02] },
  cv: { rail: [[-8, 1.7, -160], [-8, 1.7, -167], [-7, 1.7, -174], [-7, 1.7, -182]], pitch: [0.03, 0.03] },
  // A missing page: high above everything, where there is almost nothing but fog.
  lost: { abs: true, rail: [[64, 14.6, 22], [64, 14.6, 20]], pitch: [0.07, 0.07], opening: disc(64, 6, 17) },
  'spare-a': { rail: [[-66, 1.7, 14], [-65, 1.7, 8], [-63, 1.7, 2], [-62, 1.7, -5]], pitch: [0.04, 0.02] },
  'spare-b': { rail: [[68, 3.0, -100], [67, 2.6, -106], [65, 2.2, -112], [64, 2.0, -119]], pitch: [0.0, 0.0] },
  'spare-c': { rail: [[-66, 1.6, -178], [-65, 1.6, -184], [-63, 1.6, -190], [-62, 1.6, -197]], pitch: [0.1, 0.05] },
};

const paths = new Map<Place, ReturnType<typeof makePath>>();
export function pathOf(place: Place) {
  let p = paths.get(place);
  if (!p) {
    const st = STATIONS[place];
    p = makePath(st.rail.map(([x, y, z]) => [x, st.abs ? y : groundY(x, z) + y, z]));
    paths.set(place, p);
  }
  return p;
}

// ---- Things left in the forest. Each stands just past the end of one page's walk, where only someone who scrolls
// on after the text has ended will come to it. Nobody needs them to use the site.
export { FIND_AT, type FindKey };
/** the point files each one needs */
export const FIND_FILES: Record<FindKey, string[]> = { 'stone-angel': ['angel'], 'pylon-wings': ['pole', 'wings'], 'foil-star': ['star'], 'turning-cd': ['disc'], 'tape-player': ['tape'] };

/** The end of a page's walk: where the camera stops (e), the way it looks (f), its right hand (r), and the turn that faces it. */
export function endOf(place: Place) {
  const p = pathOf(place), e = p.at(1, new Vector3()), f = p.tangent(1, new Vector3()); f.y = 0; f.normalize();
  return { e, f, r: new Vector3(-f.z, 0, f.x), face: Math.atan2(-f.x, -f.z) };
}
const past = (place: Place, ahead: number, side: number) => { const o = endOf(place); return { x: o.e.x + o.f.x * ahead + o.r.x * side, z: o.e.z + o.f.z * ahead + o.r.z * side }; };
const TALL = /^(fir|yf)_/, STANDING = /^(fir|yf|sap|stump|log|rock)_/;
const near = (c: { x: number; z: number }, r: number) => (x: number, z: number) => (x - c.x) ** 2 + (z - c.z) ** 2 < r * r;
const strip = (a: { x: number; z: number }, b: { x: number; z: number }, w: number) => (x: number, z: number) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0), 1);
  return (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2 < w * w;
};
interface Site {
  key: FindKey; place: Place;
  /** trees put there by hand, for the thing to hang from or lean on */
  heroes: { name: string; x: number; z: number; s: number; rot: number; tag: string; slim?: number }[];
  /** what stands on the ground */
  things: { name: string; x: number; z: number; s: number; rot: number; sink: number }[];
  /** what may not grow where: [kinds, where] */
  clear: [RegExp, (x: number, z: number) => boolean][];
  /** for what hangs: the spot it should end up near, and how high above the ground its top is */
  hang?: { x: number; z: number; top: number };
}
let SITES: Site[] | null = null;
export function sites(): Site[] {
  if (SITES) return SITES;
  const eye = (place: Place) => { const o = endOf(place); return { x: o.e.x, z: o.e.z }; };
  const angel = past('advocacy', 8.5, 1.4), pole = past('urc', 10.5, 0.5);
  const starTree = past('medicine', 4.3, 1.2);
  const cdTree = past('research', 3.3, 1.7), cd = past('research', 2.4, 0.2);
  const tapeTree = past('writing', 3.2, 1.65), tape = past('writing', 2.3, 0.1);
  SITES = [
    { key: 'stone-angel', place: 'advocacy', heroes: [],
      things: [{ name: 'angel', ...angel, s: 1, rot: endOf('advocacy').face + Math.PI - 0.32, sink: 0.06 }],        // the scan faces its own -z
      clear: [[TALL, near(angel, 3.4)], [STANDING, near(angel, 1.5)], [STANDING, strip(eye('advocacy'), angel, 1.3)]] },
    { key: 'pylon-wings', place: 'urc', heroes: [],
      things: [{ name: 'pole', ...pole, s: 1.12, rot: endOf('urc').face + 0.6, sink: 0.25 }, { name: 'wings', ...pole, s: 1.12, rot: endOf('urc').face, sink: 0.25 }],
      clear: [[TALL, near(pole, 4.8)], [STANDING, near(pole, 1.2)], [STANDING, strip(eye('urc'), pole, 1.5)]] },
    { key: 'foil-star', place: 'medicine', heroes: [{ name: 'fir_b', ...starTree, s: 15.2 / TOP.fir_b, rot: 1.1, tag: 'foil-star' }], things: [],
      clear: [[TALL, near(starTree, 3.2)], [STANDING, near(starTree, 1.2)], [STANDING, strip(eye('medicine'), starTree, 0.9)]] },
    { key: 'turning-cd', place: 'research', heroes: [{ name: 'yf_a', ...cdTree, s: 0.9, rot: 0.4, tag: 'turning-cd' }], things: [], hang: { ...cd, top: 1.38 },
      clear: [[TALL, near(cdTree, 2.4)], [STANDING, near(cd, 1.0)], [STANDING, strip(eye('research'), cd, 0.8)]] },
    { key: 'tape-player', place: 'writing', heroes: [{ name: 'yf_a', ...tapeTree, s: 0.9, rot: 2.2, tag: 'tape-player' }], things: [], hang: { ...tape, top: 1.72 },
      clear: [[TALL, near(tapeTree, 2.6)], [STANDING, near(tape, 1.0)], [STANDING, strip(eye('writing'), tape, 0.8)]] },
  ];
  return SITES;
}

/** Plant the whole forest, keeping only what this page can see. */
export function plantWorld(forest: any, place: Place) {
  const all = Object.keys(STATIONS) as Place[];
  const rails = all.map(pathOf);
  const heroes = all.flatMap((k) => (STATIONS[k].heroes ?? []).map((h) => ({ name: h.name, x: h.x, z: h.z, s: h.top / TOP[h.name], rot: h.rot, slim: h.slim })));
  const openings = all.map((k) => STATIONS[k].opening).filter(Boolean);
  const mine = pathOf(place).samples, reach = forest.shared.uFogLen.value * 4.6 + 12;
  const keep = (x: number, z: number) => mine.some((p: Vector3) => (p.x - x) ** 2 + (p.z - z) ** 2 < reach * reach);
  const all_sites = sites(), clear = all_sites.flatMap((s) => s.clear);
  forest.plant(rails, heroes, openings, keep, {
    veto: (name: string, x: number, z: number) => clear.some(([kinds, where]) => kinds.test(name) && where(x, z)),
    heroes: all_sites.flatMap((s) => s.heroes), things: all_sites.flatMap((s) => s.things),
  });
}

const pos = new Vector3(), dir = new Vector3(), aim = new Vector3(), look = new Vector3();
/** Put the camera at t (0..1) along this page's rail. */
export function cameraAt(forest: any, place: Place, t: number) {
  const st = STATIONS[place], path = pathOf(place);
  t = Math.min(Math.max(t, 0), 1);
  path.at(t, pos); path.tangent(t, dir); dir.y = 0; dir.normalize();
  pos.y = Math.max(pos.y, groundY(pos.x, pos.z) + 1.1);
  const [p0, p1] = st.pitch ?? [0, 0];
  dir.y = Math.tan(p0 + (p1 - p0) * t); dir.normalize();
  if (st.look) {
    const w = 1 - Math.min(t / (st.lookFor ?? 0.25), 1), k = w * w * (3 - 2 * w);
    aim.set(...st.look).sub(pos).normalize(); dir.lerp(aim, k).normalize();
  }
  forest.setCamera(pos, look.copy(pos).add(dir));
}
