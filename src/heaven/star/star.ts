// The walking star: it strolls round the inside of a rectangle with its feet on the edge, points at
// whatever is new, jumps when pressed and falls asleep when nobody is about.
//
//   import { startStar } from './star/star';
//   const star = startStar({ layer, edge: () => new DOMRect(0, 0, innerWidth, innerHeight),
//                            targets: () => [...document.querySelectorAll<HTMLElement>('[data-new][id]')],
//                            say: (text) => { statusLine.textContent = text; } });
//
// The star adds one aria-hidden child to `layer` and places it itself (position: fixed, z-index 50, viewport
// px), so the layer needs no styles of its own; it must only not sit inside anything zoomed or transformed.
// The star never takes a click away from a link or a button: its body listens only while the mouse is on it
// with no control under the mouse. Presses are read from the window, so a finger meets the body only for the
// click of a tap the star has already taken (or a phone would hand that click to the nearest button).
import { CELL, COLS, ROWS, FOOT, STRIDE, FLAG, COLOURS, POSES, type Pose } from './sheet';

export interface StarOptions {
  /** Where the star lives. Not inside anything zoomed or transformed. */
  layer: HTMLElement;
  /** The rectangle whose inside edge it walks, in viewport px (the window, or the keypad band on phones). */
  edge: () => DOMRect;
  /** The things marked new right now. Each needs a stable id. */
  targets: () => HTMLElement[];
  /** Receives one short line for the status line when the star is pressed. */
  say?: (text: string) => void;
  /** The sprite sheet, if it is not at /heaven/star/star.webp. */
  sprite?: string;
}
export interface Star { stop(): void; start(): void; destroy(): void }

const SPEED = 60;                       // CSS px a second; a new frame every 7.5 px, so 8 frames a second
const GAP = 2;                          // room under the soles, so the edge does not cut their outline off
const IDLE = 120000;                    // no pointer or key for this long: go to sleep
const DWELL = 8000;                     // how long it points at one thing
const AGAIN = 45000;                    // before it points at the same thing again in one visit
const VISITS = 3;                       // pointed at on this many visits: it stops
const NEAR = 260;                       // on arrival it starts this far (px) from the first new thing
const KEY = 'rp-star';                  // localStorage: { s: seen ids, n: visits pointed, v: last visit, d: day, l: laps, p: presses }
const HOP = [90, 300, 130];             // crouch, air, land (ms)
const CONTROL = 'a,area,button,input,select,textarea,summary,label,audio,video,[role=button],[role=link],[onclick]';
const WALK = 0, STAND = 1, POINT = 2, SLEEP = 3;
// Unit vectors per edge (bottom, right, top, left), walking anticlockwise: along the edge, and away from it.
const AX = [1, 0, -1, 0], AY = [0, -1, 0, 1], UX = [0, -1, 0, 1], UY = [-1, 0, 1, 0];

const LINES = [
  'the star has walked %l today.',
  'star pressed %p. it keeps count.',
  'star uptime %u. no faults logged.',
  'the star turns %d at every corner. so far this has worked.',
  'the star points at new things. it has no other duties.',
  '%f frames, %c colours, 2 shoes. inventory complete.',
  'the star is a moving part. keep fingers clear.',
  'the star does not know where the links go either.',
  'the star is not a button. it jumped anyway.',        // the last two only when it really jumps
  'jump complete. nothing else happened.',
];
const WOKEN = 'the star was asleep. it is awake now.';

type Memory = { s?: Record<string, 1>; n?: Record<string, number>; v?: Record<string, string>; d?: string; l?: number; p?: number };
type Place = [edge: number, fraction: number];

export function startStar(o: StarOptions): Star {
  const d = document, M = Math;
  const make = (css: string) => { const el = d.createElement('div'); el.style.cssText = css; return el; };
  const root = make('position:fixed;left:0;top:0;width:0;height:0;z-index:50;pointer-events:none;user-select:none;-webkit-user-select:none');
  const body = make(`position:absolute;left:${-CELL / 2}px;top:${-CELL / 2}px;width:${CELL}px;height:${CELL}px;` +
    `background-size:${COLS * CELL}px ${ROWS * CELL}px;background-repeat:no-repeat;will-change:transform;pointer-events:none`);
  // the round middle of the star is all that can take a press: its points, legs and shoes never do
  const hit = make('position:absolute;left:15px;top:11px;width:42px;height:42px;border-radius:50%;cursor:pointer;pointer-events:none;-webkit-tap-highlight-color:transparent');
  const flag = make('position:absolute;left:0;top:0;font:bold 10px/12px Verdana,Geneva,sans-serif;color:#000;background:#D8F848;' +
    'border:1px solid #000;box-shadow:0 0 0 1px #F6F0D6;padding:0 3px;white-space:nowrap;visibility:hidden;will-change:transform;pointer-events:none');
  root.setAttribute('aria-hidden', 'true');
  flag.textContent = 'new!';
  hit.onclick = () => {};                                // so a phone counts the body as something a tap can be for
  body.append(hit);
  root.append(body, flag);
  o.layer.append(root);

  // ---- memory --------------------------------------------------------------------------------------------
  let mem: Memory = {};
  try { mem = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* private mode: it just forgets */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* ignore */ } };
  const seen = (mem.s ||= {}), visits = (mem.n ||= {}), last = (mem.v ||= {});
  let visit = '';
  try { visit = sessionStorage.getItem(KEY + '-v') || ''; if (!visit) sessionStorage.setItem(KEY + '-v', (visit = '' + Date.now())); } catch { /* ignore */ }
  const today = new Date().toDateString();
  if (mem.d != today) { mem.d = today; mem.l = 0; }

  // ---- state -----------------------------------------------------------------------------------------------
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let still = quiet.matches;
  let on = true, loaded = false, raf = 0, prev = 0, now = 0;
  let x0 = 0, y0 = 0, x1 = 1, y1 = 1, ox = 0, oy = 0, dpr = 1;         // path of the star's middle; layer origin
  let bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;                                 // the edge itself
  let e = 0, t = 0.15, dir = 1, mir = 1;                                  // edge, fraction along it, heading, facing
  let turns = 0, turning = 0, turnDir = 1, turnClock = 0;                 // quarter turns made; thirds of a turn still to show
  let mode = WALK, since = 0, until = 0, pauseAt = 6000, thinkAt = 400, lookAt = 0;
  let goal: Place | null = null, want = POINT;
  let tgt: HTMLElement | null = null, cur: HTMLElement[] = [], aim: Pose = 'point-up';
  const shown: Record<string, number> = {};
  let dist = 0, lap = 0, hop = -1, act = 0, woke = -1e9, satUntil = 0, line = (M.random() * 8) | 0;
  let mx = -1e4, my = -1e4, grab = false, held = 0;                       // the mouse; whether the body is taking presses; a tap in hand
  let fw = 34, fh = 14, drawn = '', frame = -1, flagAt = '';
  let gone = false, posed = false;                                        // its layer is hidden (the plain version); placed for reduced motion
  try {
    const p = (sessionStorage.getItem(KEY + '-at') || '').split(',').map(Number);
    if (p.length == 3 && p[0] >= 0 && p[0] < 4 && p[1] >= 0 && p[1] <= 1) { e = p[0] | 0; t = p[1]; dir = mir = p[2] < 0 ? -1 : 1; turns = e; }
  } catch { /* ignore */ }

  // ---- geometry --------------------------------------------------------------------------------------------
  const len = (k: number) => (k & 1 ? y1 - y0 : x1 - x0);
  const at = (k: number, f: number): [number, number] =>
    k == 0 ? [x0 + (x1 - x0) * f, y1] : k == 1 ? [x1, y1 - (y1 - y0) * f] : k == 2 ? [x1 - (x1 - x0) * f, y0] : [x0, y0 + (y1 - y0) * f];
  const along = (k: number, f: number) => { let s = f * len(k); while (k--) s += len(k); return s; };
  const lapLen = () => 2 * (len(0) + len(1));
  const measure = () => {
    const r = o.edge(), b = root.getBoundingClientRect(), inset = FOOT + GAP;
    ox = b.left; oy = b.top; dpr = devicePixelRatio || 1;
    if (r.left != bx0 || r.top != by0 || r.right != bx1 || r.bottom != by1) posed = false;
    bx0 = r.left; by0 = r.top; bx1 = r.right; by1 = r.bottom;
    x0 = bx0 + inset; x1 = M.max(x0 + 1, bx1 - inset); y0 = by0 + inset; y1 = M.max(y0 + 1, by1 - inset);
  };
  /** Where on the path to stand for a place on the page: the nearest point; or, for a place outside the
   *  rectangle, the point straight across from it, so the star never has its back to the thing. */
  const nearest = (px: number, py: number): Place => {
    const out = px < bx0 || px > bx1 || py < by0 || py > by1;
    let best: Place = [0, 0], bd = 1e9;
    for (let k = 0; k < 4; k++) {
      const f = M.min(1, M.max(0, ((px - x0) * AX[k] + (py - y1) * AY[k] + (k > 1 ? len(k) : 0)) / len(k)));
      const [qx, qy] = at(k, f);
      const q = out ? (qx - px) * UX[k] + (qy - py) * UY[k] : M.hypot(px - qx, py - qy) - (k == e ? 1 : 0);
      if (q < bd) { bd = q; best = [k, f]; }
    }
    return best;
  };
  /** Is a link or a button the thing under this point (under the star, that is)? */
  const under = (x: number, y: number) => {
    for (const el of d.elementsFromPoint(x, y)) if (!root.contains(el)) return !!el.closest(CONTROL) || getComputedStyle(el).cursor == 'pointer';
    return false;
  };
  /** The rectangle of every link and button on the page (with what is inside it), read when it has to choose. */
  let ctl: number[][] = [];
  const survey = () => {
    ctl = [];
    for (const el of d.querySelectorAll(CONTROL)) {
      if (root.contains(el)) continue;
      let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      for (const n of [el, ...el.children]) { const q = n.getBoundingClientRect(); if (q.width && q.height) { l = M.min(l, q.left); t = M.min(t, q.top); r = M.max(r, q.right); b = M.max(b, q.bottom); } }
      if (r > l) ctl.push([l, t, r, b]);
    }
  };
  /** How much of the star would be in front of links and buttons if it stood at a place, taking it as `pad` px
   *  each way from its middle: px squared, and something more for each one it touches. 0: none of it. */
  const cover = (k: number, f: number, pad: number) => {
    const [x, y] = at(k, f);
    let n = 0;
    for (const [l, t, r, b] of ctl) {
      const a = M.max(0, M.min(x + pad, r) - M.max(x - pad, l)) * M.max(0, M.min(y + pad, b) - M.max(y - pad, t));
      if (a) n += a + 1200;
    }
    return n;
  };
  /** The place a distance along the path from the bottom left corner (the other way round from `along`). */
  const place = (s: number): Place => {
    const L = lapLen();
    s = ((s % L) + L) % L;
    let k = 0;
    while (k < 3 && s > len(k)) s -= len(k++);
    return [k, s / len(k)];
  };
  /** Where to stop near a place: the nearest spot (looking both ways, or only one way round) where no part of
   *  the star is in front of a link or a button, nor on the thing it is to point at; failing that, the spot
   *  where the least of it is. `floor`: on the bottom edge only (it sits and stands still the right way up). */
  const clear = (g: Place, r?: DOMRect | null, way = 0, floor = false): Place => {
    const s0 = along(g[0], g[1]), n = M.min(400, (lapLen() / 24) | 0);
    let best = g, least = 1e9;
    survey();
    for (let i = 0; i < n; i++) {
      const q = place(s0 + (way ? i * way : ((i + 1) >> 1) * (i & 1 ? -1 : 1)) * 24);
      if (floor && q[0]) continue;
      const [x, y] = at(q[0], q[1]);
      if (r && x + 46 > r.left && x - 46 < r.right && y + 46 > r.top && y - 46 < r.bottom) continue;
      const c = cover(q[0], q[1], r ? 48 : 34);        // room for the flag too when it is going to point
      if (!c) return q;
      if (c + (q[0] ? 600 : 0) < least) { least = c + (q[0] ? 600 : 0); best = q; }   // nowhere is clear: least covered, floor first
    }
    return best;
  };
  /** A thing's rectangle (its first line, if it wraps), if a visitor could see it and get at it just now. */
  const box = (el: HTMLElement) => {
    const r = el.getClientRects()[0];
    if (r && r.width && r.height) {
      for (const top of d.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) if (!root.contains(top)) return el.contains(top) ? r : null;
    }
    return null;
  };
  /** Where to stand for a thing: the clear spot nearest to the point of the path that is nearest to it. */
  const spot = (r: DOMRect): Place => clear(nearest(r.left + r.width / 2, r.top + r.height / 2), r);

  // ---- deciding what to do -----------------------------------------------------------------------------------
  const rand = (a: number, b: number) => a + M.random() * (b - a);
  const know = (id: string) => { if (!seen[id]) { seen[id] = 1; save(); } };
  const stroll = () => { mode = WALK; goal = null; tgt = null; mir = dir; since = now; pauseAt = now + rand(6000, 13000); thinkAt = now + 1500; };
  const ahead = (g: Place) => (along(g[0], g[1]) - along(e, t) + lapLen()) % lapLen();
  const head = (g: Place, then: number) => { goal = g; want = then; mode = WALK; mir = dir = ahead(g) <= lapLen() / 2 ? 1 : -1; };
  const point = () => {
    const r = tgt && box(tgt);
    if (!r || !tgt) return stroll();
    const [x, y] = at(e, t), dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y;
    const side = dx * AX[e] + dy * AY[e], up = dx * UX[e] + dy * UY[e], a = M.atan2(up, M.abs(side)) * 57.3;
    if (M.abs(side) > 6) mir = side < 0 ? -1 : 1;
    aim = a < 23 ? 'point-side' : a < 57 ? 'point-diag' : 'point-up';
    mode = POINT; since = now; until = now + DWELL + (still ? 2000 : 0);
    fw = flag.offsetWidth || fw; fh = flag.offsetHeight || fh;
    const id = tgt.id;
    if (last[id] != visit) { last[id] = visit; visits[id] = (visits[id] || 0) + 1; save(); }
  };
  /** The first thing that is new, not yet seen, in view, and not pointed at lately. */
  const next = () => {
    let pick: HTMLElement | null = null, when = 1e18;
    for (const el of cur) {
      const id = el.id, w = shown[id] ?? -1e9;
      if (id && visits[id] >= VISITS && last[id] != visit) know(id);   // pointed at on three visits before this one
      if (id && !seen[id] && w < when && (still || now - w >= AGAIN) && box(el)) { pick = el; when = w; }
    }
    return pick;
  };
  const think = () => {
    if (!still && now - act > IDLE) {                    // sleepy: a bit of floor with no button behind it
      head(clear([0, e ? rand(0.1, 0.9) : t], null, 0, true), SLEEP);
    } else if ((tgt = next())) {
      if (still) point(); else head(spot(box(tgt)!), POINT);
    }
  };
  const arrive = () => {
    goal = null;
    if (want == POINT) point();
    else if (want == STAND) { mode = STAND; since = now; until = now + rand(1400, 3400); }
    else if (now - act > IDLE) { mode = SLEEP; since = now; } else stroll();
  };
  const wake = () => { woke = now; satUntil = now + POSES.sit[1][0]; mode = STAND; since = now; until = now + 900; };
  /** On arrival, if something is new, start a short walk away from it and not a lap away. */
  const begin = () => {
    measure();
    cur = o.targets();
    const el = !still && next(), r = el && box(el);
    if (r) {
      const g = spot(r), a = ahead(g);
      if (M.min(a, lapLen() - a) > NEAR * 1.5) { e = turns = g[0]; dir = mir = 1; t = M.max(0, g[1] - NEAR / len(e)); }
    }
  };

  // ---- one frame of time ---------------------------------------------------------------------------------------
  const step = (dt: number) => {
    if (now >= lookAt) {                                 // four times a second: the page may have changed
      lookAt = now + 250;
      gone = !root.getClientRects().length || d.documentElement.classList.contains('LR');
      measure(); hover();
      cur = o.targets();
      if (mode == POINT && tgt && !box(tgt)) until = 0;  // what it was pointing at has gone
    }
    if (gone) return;                                    // the plain version: it is not there, and does nothing
    if (hop >= 0) { hop += dt; if (hop >= HOP[0] + HOP[1] + HOP[2]) hop = -1; return; }
    if (still) {                                         // reduced motion: one place by the lower left corner, and it stays there
      if (!posed) {
        posed = true; turns = turning = 0; dir = 1; goal = null; hop = -1;
        [e, t] = clear([0, M.min(0.5, 30 / len(0))], null, 1, true);
        mode = STAND; tgt = null; mir = 1; thinkAt = 0;
      }
      if (now >= thinkAt) {                              // it changes its pose only when what is new changes
        thinkAt = now + 500;
        const el = next();
        if (el != tgt) { tgt = el; mode = STAND; mir = 1; if (el) point(); if (mode == WALK) mode = STAND; }
      }
      return;
    }
    if (mode == WALK) {
      const s = (SPEED * dt) / 1000;
      dist += s;
      if (turning) { if ((turnClock += dt) >= 100) { turnClock = 0; turning--; } return; }
      if (!goal && now >= thinkAt) { thinkAt = now + 700; think(); if (mode != WALK) return; }
      if (!goal && now >= pauseAt) head(clear([e, t], null, dir), STAND);   // a breather at the next spot clear of buttons
      const L = len(e);
      if ((lap += s) >= lapLen()) { lap -= lapLen(); mem.l = (mem.l || 0) + 1; save(); }
      if (goal && goal[0] == e) {
        const g = (goal[1] - t) * dir * L;
        if (g >= 0 && g <= s) { t = goal[1]; return arrive(); }
      }
      if (s >= (dir > 0 ? 1 - t : t) * L) {              // the corner: step onto the next edge and turn
        e = (e + dir) & 3; t = dir > 0 ? 0 : 1; turns += dir; turnDir = dir; turning = 3; turnClock = 0;
      } else t += (dir * s) / L;
    } else if (mode == STAND) {
      if (now >= until) { if (M.random() < 0.3) dir = -dir; stroll(); }
    } else if (mode == POINT) {
      const id = tgt ? tgt.id : '';
      if (!tgt || (seen[id] ? now > since + 900 : now >= until)) {
        if (id) { shown[id] = now; if (visits[id] >= VISITS) know(id); }
        stroll();
      }
    }
  };

  // ---- drawing: two transforms and a background position ------------------------------------------------------
  const draw = () => {
    let pose: Pose = 'stand', f = 0, lift = 0, back = 0;
    const age = now - since, pace = STRIDE / 8;
    if (hop >= 0) {
      pose = 'jump'; f = hop < HOP[0] ? 0 : hop < HOP[0] + HOP[1] ? 1 : 2;
      if (f == 1) { const u = (hop - HOP[0]) / HOP[1]; lift = 88 * u * (1 - u); }
    } else if (mode == WALK) {
      // it moves a frame at a time, like the GIF it pretends to be: that is what keeps the planted foot planted
      pose = 'walk'; f = M.floor(dist / pace) % 8;
      if (!turning && !still) back = dir * M.min(dist % pace, (dir > 0 ? t : 1 - t) * len(e));
    } else if (mode == POINT) {
      if (!still && age < POSES.ready[1][0]) pose = 'ready';
      else { pose = aim; f = !still && (age - 140) % 1000 >= 620 ? 1 : 0; }
    } else if (mode == SLEEP) {
      if (age < POSES.sit[1][0]) pose = 'sit'; else { pose = 'sleep'; f = M.floor(age / 1100) % 2; }
    } else if (now < satUntil) pose = 'sit';
    else if (!still) { if (age % 4480 < 140) pose = 'blink'; else f = M.floor(age / 560) % 2; }

    const n = POSES[pose][0] + f;
    if (n != frame) { frame = n; body.style.backgroundPosition = `${-(n % COLS) * CELL}px ${-M.floor(n / COLS) * CELL}px`; }
    const [cx, cy] = at(e, t), snap = (v: number) => M.round(v * dpr) / dpr;
    const x = snap(cx + UX[e] * lift - AX[e] * back - ox), y = snap(cy + UY[e] * lift - AY[e] * back - oy);
    const tf = `translate(${x}px,${y}px) rotate(${-90 * (turns - (turnDir * turning) / 3)}deg) scaleX(${mir})`;
    if (tf != drawn) body.style.transform = drawn = tf;

    let fl = '';
    if (mode == POINT && hop < 0 && pose != 'ready') {    // the flag: upright text, sat on the top of the stick
      const tx = cx + AX[e] * FLAG[0] * mir - UX[e] * FLAG[1], ty = cy + AY[e] * FLAG[0] * mir - UY[e] * FLAG[1];
      const ext = (e & 1 ? fw : fh) / 2 + 1;
      const lx = M.min(bx1 - fw - 2, M.max(bx0 + 2, tx + UX[e] * ext - fw / 2));
      const ly = M.min(by1 - fh - 2, M.max(by0 + 2, ty + UY[e] * ext - fh / 2));
      fl = `translate(${M.round(lx - ox)}px,${M.round(ly - oy)}px)`;
    }
    if (fl != flagAt) {
      if (fl) flag.style.transform = fl;
      if (!fl != !flagAt) flag.style.visibility = fl ? 'visible' : 'hidden';
      flagAt = fl;
    }
  };

  // ---- the one loop --------------------------------------------------------------------------------------------
  const tick = (ts: number) => {
    raf = requestAnimationFrame(tick);
    const dt = M.min(100, M.max(0, ts - prev));
    prev = ts; now += dt;
    step(dt); if (!gone) draw();
  };
  const go = () => { if (!raf && on && loaded && !d.hidden) { prev = performance.now(); raf = requestAnimationFrame(tick); } };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };

  // ---- listening -------------------------------------------------------------------------------------------------
  const fill = (s: string) => s
    .replace('%l', (mem.l || 0) + (mem.l == 1 ? ' lap' : ' laps'))
    .replace('%p', (mem.p || 0) + (mem.p == 1 ? ' time' : ' times'))
    .replace('%u', ((now / 60000) | 0) + ' min ' + (((now / 1000) | 0) % 60) + ' s')
    .replace('%d', dir > 0 ? 'left' : 'right')
    .replace('%f', '' + COLS * ROWS).replace('%c', '' + COLOURS);
  const jumps = () => on && !still && raf != 0;
  const press = () => {
    mem.p = (mem.p || 0) + 1; save();
    let s = WOKEN;
    if (now - woke > 1500) { line = (line + 1) % (jumps() ? LINES.length : LINES.length - 2); s = LINES[line]; }
    if (jumps() && hop < 0) hop = 0;
    if (o.say) o.say(fill(s));
  };
  const stir = () => { act = now; if (mode == SLEEP && on) wake(); };
  /** The body takes presses only while the mouse is on it and no link or button is under the mouse
   *  (or for the moment between a finger pressing the star and the click that follows). */
  const hover = () => {
    const [x, y] = at(e, t), v = !!held || (M.hypot(mx - x - UX[e] * 4, my - y - UY[e] * 4) < 21 && !under(mx, my));
    if (v != grab) hit.style.pointerEvents = (grab = v) ? 'auto' : 'none';
  };
  const drop = () => { clearTimeout(held); held = 0; hover(); };
  const moved = (ev: PointerEvent) => { stir(); if (ev.pointerType != 'touch') { mx = ev.clientX; my = ev.clientY; hover(); } };
  const down = (ev: PointerEvent) => {
    stir();
    const el = ev.target, x = ev.clientX, y = ev.clientY;
    if (gone) return;
    if (ev.pointerType == 'touch') mx = -1e4;            // a finger: wherever the mouse was no longer counts
    let mine = el == hit;
    if (!mine && loaded) {                               // a finger, or a mouse that had not moved: was the star the top thing there?
      hit.style.pointerEvents = 'auto';
      mine = d.elementFromPoint(x, y) == hit;
      hit.style.pointerEvents = grab ? 'auto' : 'none';
    }
    if (!mine || ev.button) return;
    if (under(x, y)) {                                   // a button is under it there: the button gets the click, the star hops
      drop();
      if (jumps() && hop < 0) hop = 0;
    } else {
      press();
      // the click of this tap is still to come, and a phone gives a click that lands on nothing to the nearest
      // button: so the body takes it
      if (el != hit) { held = window.setTimeout(drop, 900); hover(); }
    }
  };
  const noticed = (ev: Event) => {
    if (held && ev.type == 'click') drop();
    for (const el of cur) if (el.id && el.contains(ev.target as Node)) know(el.id);
  };
  const resized = () => { measure(); if (loaded) draw(); };
  const shownOrHidden = () => (d.hidden ? halt() : go());
  const leaving = () => { try { sessionStorage.setItem(KEY + '-at', [e, t.toFixed(4), dir].join()); } catch { /* ignore */ } };
  const motion = () => { still = quiet.matches; hop = -1; posed = false; if (!still) stroll(); thinkAt = now; };
  const wires: [EventTarget, string, (ev: any) => void][] = [
    [window, 'pointermove', moved], [window, 'pointerdown', down], [window, 'keydown', stir], [window, 'wheel', stir],
    [window, 'pointerover', noticed], [window, 'click', noticed], [window, 'focusin', noticed],
    [window, 'resize', resized], [window, 'pagehide', leaving], [d, 'visibilitychange', shownOrHidden], [quiet, 'change', motion],
  ];
  const quietly = { capture: true, passive: true };
  for (const [w, n, f] of wires) w.addEventListener(n, f, quietly);

  const img = new Image();
  const src = o.sprite || '/heaven/star/star.webp';
  img.onload = () => { body.style.backgroundImage = `url(${src})`; loaded = true; begin(); draw(); go(); };
  img.src = src;

  return {
    stop() { on = false; halt(); },
    start() { on = true; go(); },
    destroy() {
      on = false; halt(); leaving(); clearTimeout(held);
      for (const [w, n, f] of wires) w.removeEventListener(n, f, quietly);
      root.remove();
    },
  };
}
