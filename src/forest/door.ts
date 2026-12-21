// The door, and the light that comes through it.
// One number p from 0 to 1 drives everything: the forest's light, the overexposure of the page, and the added white.
import { shared } from './shared';

export function setupDoor() {
  const door = document.getElementById('door') as HTMLAnchorElement | null;
  const bloomA = document.getElementById('bloomA'), bloomB = document.getElementById('bloomB'), light = document.getElementById('light');
  if (!door || !bloomA || !bloomB || !light) return;
  const box = door.querySelector('.box') as HTMLElement, root = document.documentElement;
  const hangs = root.dataset.place !== 'lost' && !root.classList.contains('bare') && !root.classList.contains('shoot');        // on Home the box hangs at a fixed place among the trees
  const q = new URLSearchParams(location.search);

  // ---- beside the sheet, the box hangs at a place in the world, so it moves with the trees as the camera moves.
  // In a narrow window (a phone) the forest is a band at the top of the page that scrolls away. There the box is part
  // of the page and the browser scrolls it with the band: a box that script moved each frame slid across the text,
  // and lost its place whenever the address bar came or went.
  const narrow = matchMedia('(max-width: 1020px)');
  let anchor: any = null, lightAt: any = null, drawn: any = null;
  // d: how deep in the trees it hangs, in metres. The nearest firs on Home stand at 14 and 17, so their branches pass
  // in front of the box, and at 19 the fog has taken two thirds of its blue.
  const home = { x: 0, y: 0, d: 19 };
  /** back to the place the style sheet gives it */
  function unhang() { anchor = null; shared.forest?.drop(drawn); drawn = null; door!.classList.remove('live', 'within'); door!.style.transform = ''; door!.style.visibility = ''; }
  /** the light starts at the middle of the box, where it stands on the screen now */
  function aim() { const f = shared.forest; if (!f) return; const b = box.getBoundingClientRect(); lightAt = f.rayPoint(b.left + b.width / 2, b.top + b.height / 2, home.d); }
  function hang() {
    const f = shared.forest; if (!f) return;
    unhang();
    if (!hangs || narrow.matches) return aim();
    const r = door!.getBoundingClientRect(), b = box.getBoundingClientRect(), oy = scrollY;
    home.x = r.left; home.y = r.top + oy;
    shared.cameraAtTop?.();                 // measured as the page stands at its top, wherever it is scrolled to now
    lightAt = f.rayPoint(b.left + b.width / 2, b.top + oy + b.height / 2, home.d);
    anchor = f.rayPoint(home.x, home.y, home.d);
    // the outline itself is drawn by the forest; the link over it shows its own only under the pointer or the keyboard
    const line = parseFloat(getComputedStyle(box).borderLeftWidth) || 2;
    const ring = (inset: number) => [[b.left + inset, b.top + inset], [b.right - inset, b.top + inset], [b.right - inset, b.bottom - inset], [b.left + inset, b.bottom - inset]].map(([x, y]) => f.rayPoint(x, y + oy, home.d));
    drawn = f.addOutline(ring(0), ring(line), [0, 0, 0.93]);
    door!.classList.add('live', 'within'); f.dirty = true;
    if (oy < 1) follow(); else door!.style.visibility = 'hidden';       // never drawn unplaced: the next frame places it
  }
  shared.onGone.push(unhang);              // the forest gave up: the box must not stay pinned to the window
  function follow() {
    const f = shared.forest; if (!f || !anchor) return;
    const s = f.project(anchor), d = f.camera.position.distanceTo(anchor), k = Math.min(Math.max(home.d / d, 0.5), 2.2);
    door!.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) scale(${k.toFixed(3)})`;
    door!.style.visibility = s.behind ? 'hidden' : '';
  }
  shared.afterFrame.push(follow);
  shared.onLive.push(hang);
  if (shared.forest) hang();
  addEventListener('resize', () => { if (shared.forest) requestAnimationFrame(hang); });

  // ---- the light
  let P = 0, run: { id: number } | null = null;
  const rg = (x: number, y: number, stops: [string, number][]) => `radial-gradient(circle at ${x.toFixed(0)}px ${y.toFixed(0)}px, ${stops.map(([c, r]) => `${c} ${Math.max(r, 0).toFixed(0)}px`).join(', ')})`;
  const wh = (a: number) => `rgba(255,255,255,${Math.min(Math.max(a, 0), 1).toFixed(3)})`;
  const set = (el: HTMLElement, mask: string, f: string) => { el.style.maskImage = mask; (el.style as any).webkitMaskImage = mask; (el.style as any).backdropFilter = f; (el.style as any).webkitBackdropFilter = f; };
  function setLight(p: number) {
    P = p; root.classList.toggle('lit', p > 0); root.style.setProperty('--p', p.toFixed(4));
    shared.forest?.setLight(p, lightAt);
    if (p <= 0) return;
    const b = box.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const reach = 30 + far * 1.25 * Math.pow(p, 1.5);                       // how far the light has got, in px
    // light added on top: a glow at the box that floods the window at the end
    const a = Math.min(1, p * 3), flood = Math.pow(Math.max(0, (p - 0.68) / 0.24), 1.5);
    light!.style.background = rg(x, y, [[wh(a), 0], [wh(a * 0.5), reach * 0.1], [wh(a * 0.2), reach * 0.3], [wh(a * 0.07), reach * 0.6], [wh(0), reach]]) + ', ' + wh(flood);
    // what is behind is overexposed: blurred, brightened and pushed to white, so thin dark things are eaten first
    set(bloomA!, rg(x, y, [['#000', 0], ['#000', reach * 0.8], ['transparent', reach * 1.35]]), `blur(${(p * 1.3).toFixed(2)}px) brightness(${(1 + p * 0.5).toFixed(3)}) contrast(${(1 + p * 0.6).toFixed(3)})`);
    set(bloomB!, rg(x, y, [['#000', 0], ['#000', reach * 0.32], ['transparent', reach * 0.8]]), `blur(${(1 + p * 7).toFixed(2)}px) brightness(${(1 + p * 2.2).toFixed(3)}) contrast(${(1 + p * 2.5).toFixed(3)})`);
  }
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  // the page is white by now and the blog develops out of white, so this page change takes no cross-fade
  const plain = document.createElement('style'); plain.textContent = '@view-transition{navigation:none}';
  const go = () => { try { sessionStorage.setItem('rp-door', String(Date.now())); } catch {} document.head.append(plain); location.href = door.href; };
  function open() {
    if (run) { cancelAnimationFrame(run.id); run = null; setLight(1); go(); return; }        // a second press skips to the end
    if (!anchor) aim();
    const t0 = performance.now(), from = P, dur = +(q.get('dur') || 1500);
    const step = (now: number) => { const x = Math.min((now - t0) / dur, 1); setLight(from + (1 - from) * ease(x)); if (x < 1) run!.id = requestAnimationFrame(step); else { run = null; go(); } };
    run = { id: requestAnimationFrame(step) };
  }
  function close() {                                                                       // Escape takes the light back
    if (run) cancelAnimationFrame(run.id);
    const t0 = performance.now(), from = P;
    const step = (now: number) => { const x = Math.min((now - t0) / 350, 1); setLight(from * (1 - x)); if (x < 1) run!.id = requestAnimationFrame(step); else run = null; };
    run = { id: requestAnimationFrame(step) };
  }
  door.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); open(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && P > 0) close(); });
  addEventListener('pageshow', () => { if (run) cancelAnimationFrame(run.id); run = null; plain.remove(); setLight(0); });
  // fetch the blog as soon as the pointer or the keyboard reaches the box
  let warmed = false;
  const warm = () => { if (warmed) return; warmed = true; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = door.href; document.head.append(l); };
  door.addEventListener('pointerenter', warm); door.addEventListener('focus', warm);
  (window as any).__setLight = setLight;
  if (q.has('light')) { const p = +q.get('light')!; const apply = () => setTimeout(() => setLight(p), 60); shared.onLive.push(apply); if (shared.forest) apply(); }
}
