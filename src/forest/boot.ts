// Replaces the still picture with the live forest, once the page is in use and the browser is idle.
// If the device cannot keep up, the still simply stays.
import { Forest } from './engine.js';
import { shared } from './shared';
import { PLACES, type Place } from './places';
import { FIND_AT, FIND_FILES, STATIONS, cameraAt, pathOf, plantWorld } from './world';
import { placeFinds } from './finds';
import { setupFindNote } from './findnote';

export async function boot() {
  const world = document.getElementById('world');
  if (!world || shared.forest) return true;
  const q = new URLSearchParams(location.search), root = document.documentElement;
  const asked = q.get('place') as Place | null;
  const place: Place = asked && PLACES.includes(asked) ? asked : ((root.dataset.place as Place) || 'home');
  if (q.has('bare')) root.classList.add('bare');
  if (q.has('still')) root.classList.add('shoot');           // scripts/stills.mjs: the forest alone, laid out as on the real page
  const narrow = () => innerWidth <= 1020;
  const small = narrow() || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  const opts = small ? { maxTier: 1, res: 0.72, maxLines: 620, lodPx: 1.3 } : { maxTier: 2, res: 0.8, maxLines: 760, lodPx: 1.15 };
  for (const k of ['res', 'maxLines', 'lodPx', 'maxTier'] as const) if (q.has(k)) (opts as any)[k] = +q.get(k)!;
  const found = FIND_AT[place]; (opts as any).finds = found ? FIND_FILES[found] : [];

  const canvas = document.createElement('canvas');
  world.append(canvas);
  let forest: any;
  try { forest = new Forest(canvas, opts); } catch { canvas.remove(); return false; }
  let dead = false;
  const giveUp = () => { if (dead) return; dead = true; canvas.classList.remove('on'); root.classList.remove('live'); root.classList.add('stays'); shared.forest = null; for (const f of shared.onGone) f(); setTimeout(() => { canvas.remove(); try { forest.dispose(); } catch {} }, 950); };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); giveUp(); });

  // ---- where the picture sits: in the middle of the part of the window the page leaves free
  const sheet = document.getElementById('sheet');
  function layout(atTop = false) {
    const W = innerWidth, H = innerHeight;
    if (!sheet || root.classList.contains('bare')) return forest.setView(0.5, 0.5, 0);
    // atTop: the view as it is when the page is scrolled to its top, wherever the page is scrolled to now
    const r = sheet.getBoundingClientRect(), sy = atTop ? scrollY : 0, top = r.top + sy, bottom = r.bottom + sy;
    if (narrow()) {
      // On a phone the forest shows in the band above the sheet, so the horizon sits up there.
      // Once the sheet has covered the window the view is free to move, and it comes down to meet the end of the sheet.
      // It glides there over the next stretch of scrolling: a window wider than the sheet still shows forest at the sides.
      const band = sheet.offsetTop / H, above = Math.min(band * 0.62, 0.5), free = Math.min(Math.max(bottom / H + 0.1, 0.5), 0.86);
      const u = Math.min(Math.max(-top / (H * 0.6), 0), 1), k = u * u * (3 - 2 * u);
      return forest.setView(0.5, above + (free - above) * k, 0);
    }
    // Beside the sheet the forest has a tall, narrow part of the window, and a wide lens to fit the same trees into it.
    // When the sheet has been scrolled away, the forest has the whole window: the view comes to the middle and the lens narrows.
    const from = Math.min(sheet.offsetTop + sheet.offsetHeight, H * 0.9), to = H * 0.2;
    const u = Math.min(Math.max((from - bottom) / Math.max(from - to, 1), 0), 1), k = u * u * (3 - 2 * u);
    forest.setView((r.right + W) / 2 / W * (1 - k) + 0.5 * k, 0.5, (W - r.right) / H * (1 - k) + (W / H) * k);
  }
  // ---- scrolling moves the camera along this page's rail
  const st = STATIONS[place], path = pathOf(place);
  const span = () => Math.max(document.documentElement.scrollHeight - innerHeight, 1);
  const target = () => (q.has('t') ? +q.get('t')! : Math.min(scrollY / Math.max(span(), path.length / (st.pace ?? 0.022)), 1));
  let t = target(), last = 0, stale = false, seenY = -1;
  shared.cameraAtTop = () => { layout(true); cameraAt(forest, place, 0); stale = true; seenY = -1; };      // the next frame puts both back

  await forest.load();
  if (dead) return false;
  plantWorld(forest, place);
  const finds = placeFinds(forest, place); shared.finds = finds;
  layout(); cameraAt(forest, place, t);
  shared.forest = forest;

  // ---- if frames come slowly while moving, lower the detail once, then give the still back
  let slow = 0, moving = 0, stage = 0;
  function watch(dt: number) {
    if (dt > 200) return;                                   // a tab switch, not a slow frame
    moving++; if (dt > (small ? 40 : 24)) slow++;
    if (moving < 45) return;
    if (slow > moving * 0.4) {
      if (stage++ === 0) { forest.opts.res *= 0.72; forest.opts.maxLines = Math.round(forest.opts.maxLines * 0.72); forest.opts.lodPx *= 1.5; forest.resize(); }
      else giveUp();
    }
    slow = moving = 0;
  }
  function frame(now: number) {
    if (dead) return;
    const goal = target(), d = goal - t, dt = now - last; last = now;
    if (scrollY !== seenY) { seenY = scrollY; layout(); }
    finds.tick(now);
    if (stale || Math.abs(d) > 1e-5) { if (Math.abs(d) > 1e-5) watch(dt); t += Math.abs(d) < 2e-4 ? d : d * Math.min(1, dt / 140); stale = false; cameraAt(forest, place, t); }
    if (forest.render()) for (const f of shared.afterFrame) f();
    requestAnimationFrame(frame);
  }
  addEventListener('resize', () => { forest.resize(); layout(); seenY = scrollY; });
  requestAnimationFrame((n) => { last = n; frame(n); });

  // the live picture takes over once it has enough detail to match the still
  await forest.ready;
  if (dead) return false;
  forest.render(true);
  canvas.classList.add('on'); root.classList.add('live');          // 'live' also lets the page run on past its end, into the trees
  setupFindNote();
  for (const f of shared.onLive) f();
  (window as any).__forest = forest; (window as any).__forestReady = true;
  return true;
}
