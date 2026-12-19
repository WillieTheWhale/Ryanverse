// The things left in the forest that need placing by hand: what hangs from a branch, what leans on a trunk.
// (What stands on the ground is planted with the trees, in world.ts.)
import { Vector3 } from 'three';
import { groundY } from './engine.js';
import type { Place } from './places';
import { FIND_AT, endOf, sites, type FindKey } from './world';

export interface Finds {
  key: FindKey | null;
  /** where it is, for anything that wants to point at it */
  at: Vector3 | null;
  /** how tall and how wide it is, in metres */
  size: number; wide: number;
  /** from how far it can be made out in the fog, in metres */
  reach: number;
  /** call every frame; true when something moved by itself */
  tick(now: number): boolean;
}

/** Call after the forest is planted. Hanging things wait for the first, coarse trees, because they look for a branch. */
export function placeFinds(forest: any, place: Place): Finds {
  const key = FIND_AT[place] ?? null, site = sites().find((s) => s.key === key);
  const out: Finds = { key, at: null, size: 0.3, wide: 0.3, reach: 7, tick: () => false };
  if (!key || !site) return out;
  const end = endOf(place);

  if (key === 'stone-angel' || key === 'pylon-wings') {
    const t = site.things[0], o = forest.things[t.name];
    if (o && key === 'stone-angel') { out.at = new Vector3(t.x, groundY(t.x, t.z) + 1.16, t.z); out.size = 2.6; out.wide = 1.5; out.reach = 15; }
    if (o && key === 'pylon-wings') { out.at = new Vector3(t.x, groundY(t.x, t.z) + 4.9, t.z); out.size = 5.4; out.wide = 6.6; out.reach = 17; }
    if (key === 'pylon-wings' && o) wires(forest, t, end);
    return out;
  }

  if (key === 'foil-star') {
    // on the trunk of the fir that was planted for it, at about head height, on the side the walk comes from
    const tree = forest.tagged[key], cloud = tree?.userData.cloud, rings: number[][] = cloud?.meta.trunk;
    if (!tree || !rings || !forest.clouds.find_star) return out;
    const s = tree.userData.s, h = 1.78, base = tree.position.y;
    const want = (groundY(tree.position.x, tree.position.z) + h - base) / s;
    const ring = rings.reduce((a, b) => (Math.abs(b[0] - want) < Math.abs(a[0] - want) ? b : a));
    const c = new Vector3(ring[1], want, ring[2]).applyMatrix4(tree.matrixWorld);
    const d = new Vector3(end.e.x - c.x, 0, end.e.z - c.z).normalize();
    const p = c.clone().addScaledVector(d, ring[3] * s * 0.92 + 0.03);
    const o = forest.addAt('find_star', p.x, p.y, p.z, 1, Math.atan2(d.x, d.z));
    if (!o) return out;
    o.rotation.order = 'YXZ'; o.rotation.x = -0.07; o.rotation.z = 0.16; forest.moved(o);      // put up a little crooked
    out.at = p; out.size = 0.66; out.wide = 0.66; out.reach = 9;
    return out;
  }

  // ---- the disc and the tape player hang from a branch of the young fir planted beside the walk
  const name = key === 'turning-cd' ? 'find_disc' : 'find_tape', scale = key === 'turning-cd' ? 1 : 1.3;
  let disc: any = null;
  forest.firstTier.then(() => {
    const tree = forest.tagged[key], hang = site.hang!; if (!tree || !forest.clouds[name]) return;
    const top = groundY(hang.x, hang.z) + hang.top, tx = tree.position.x, tz = tree.position.z;
    // The tip of the branch that reaches furthest toward the spot: the thing then hangs in clear air, outside the crown.
    const aim = Math.atan2(hang.x - tx, hang.z - tz);
    let best: Vector3 | null = null, reach = 0;
    forest.pointsOf(tree, (v: Vector3) => {
      const dy = v.y - top; if (dy < 0.3 || dy > 1.5) return;
      const dx = v.x - tx, dz = v.z - tz, r = Math.hypot(dx, dz);
      let da = Math.atan2(dx, dz) - aim; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > 0.22) return;
      const score = r - dy * 0.15; if (score > reach) { reach = score; best = v.clone(); }
    });
    if (!best) return;
    const b = best as Vector3, meta = forest.clouds[name].meta;
    const topLocal = key === 'turning-cd' ? 0.06 : meta.hang[1];
    const o = forest.addAt(name, b.x, top - topLocal * scale, b.z, scale, end.face + (key === 'turning-cd' ? 0.5 : -0.25));
    if (!o) return;
    forest.things[name.slice(5)] = o;
    forest.addLine([new Vector3(b.x, top, b.z), b], [0.2, 0.2, 0.2]);
    if (key === 'turning-cd') { out.at = new Vector3(b.x, top - 0.06, b.z); out.size = 0.2; out.wide = 0.2; }
    else { out.at = new Vector3(b.x, top - topLocal * scale - 0.08, b.z); out.size = 0.5; out.wide = 0.34; }
    if (key === 'turning-cd') disc = o;
    forest.dirty = true;
  });
  // The disc turns on its thread, winds up, and turns back, as hanging things do. About fifteen pictures a second is enough.
  const rest = end.face + 0.5; let last = 0;
  out.tick = (now: number) => {
    if (!disc || now - last < 66) return false;
    last = now;
    if (forest.camera.position.distanceTo(disc.position) > 16) return false;
    disc.rotation.y = rest + 5.2 * Math.sin(now / 1000 * (2 * Math.PI / 31));
    forest.moved(disc);
    return true;
  };
  return out;
}

// The lines the pole once carried, running off into the fog both ways.
function wires(forest: any, t: { x: number; z: number; s: number; rot: number; sink: number }, end: ReturnType<typeof endOf>) {
  const base = groundY(t.x, t.z) - t.sink, s = t.s, c = Math.cos(t.rot), sn = Math.sin(t.rot);
  const local = (x: number, y: number, z: number) => new Vector3(t.x + (x * c + z * sn) * s, base + y * s, t.z + (-x * sn + z * c) * s);
  // insulators on the two arms: [across, height]
  for (const [ax, ay] of [[-0.5, 5.42], [0, 5.5], [0.5, 5.42], [-0.3, 3.92], [0.3, 3.92]]) {
    for (const dir of [1, -1]) {
      const pts: Vector3[] = [], span = 46, sag = 1.5 + 0.3 * Math.abs(ax);
      for (let i = 0; i <= 48; i++) { const u = i / 48; pts.push(local(ax, ay - sag * (1 - (2 * u - 1) ** 2) * 1 + (dir > 0 ? 0 : 0), dir * u * span)); }
      forest.addLine(pts, [0.16, 0.16, 0.17]);
    }
  }
}
