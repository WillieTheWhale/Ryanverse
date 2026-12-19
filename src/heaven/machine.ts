// machine.ts: runs the live parts of the blog's frame. No framework and no dependencies.
// The frame is fitted to the window by a few lines in Machine.astro that run before first paint (window.__fit).
// Query flags for screenshots:  ?lr  plain version,  ?win  the Urgent window open,  ?menu  handheld menu open,
//                               ?px=..&py=..  a fixed pointer position for the grid.
import { initNav, go } from './nav';
import { initBlocks } from './blocks';
import { loadXp } from './windows';
import { sound, warmSound, isSoundOn, setSoundOn } from './sfx';
import { urgent, netscape, mystery, readme } from './strange';

declare global { interface Window { __fit(): number } }

const root = document.documentElement;
const screen = document.getElementById('screen') as HTMLElement;
const $ = <T extends HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector<T>(sel);
const $$ = <T extends HTMLElement>(sel: string, el: ParentNode = document) => [...el.querySelectorAll<T>(sel)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const lowRoadOn = () => root.classList.contains('low-road');
/** True when nothing on the page may move. */
const still = () => reduced.matches || lowRoadOn();
const q = new URLSearchParams(location.search);
const idleSoon = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 800));

/* ---------------------------------------------------------------- background grid
   Black with a green wireframe grid that bends toward the pointer. It is redrawn only when the pointer
   moves or the window changes size: there is no animation loop. */
const cv = $<HTMLCanvasElement>('#grid')!, g = cv.getContext('2d')!;
let px = -1e4, py = -1e4, queued = false;
function drawGrid() {
  queued = false;
  if (lowRoadOn()) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const cell = Math.max(26, Math.round(Math.min(w, h) / 24));
  const R = Math.max(180, Math.min(w, h) * 0.3), K = 0.42, step = 12;
  const warp = (x: number, y: number) => {
    const dx = px - x, dy = py - y, f = K * Math.exp(-(dx * dx + dy * dy) / (2 * R * R));
    return [x + dx * f, y + dy * f];
  };
  const ox = (w / 2) % cell, oy = (h / 2) % cell;
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(96,232,24,.42)';
  g.beginPath();
  for (let x = ox - cell; x <= w + cell; x += cell) {
    for (let y = -step; y <= h + step; y += step) { const p = warp(x, y); if (y < 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
  }
  for (let y = oy - cell; y <= h + cell; y += cell) {
    for (let x = -step; x <= w + step; x += step) { const p = warp(x, y); if (x < 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
  }
  g.stroke();
  g.fillStyle = 'rgba(216,248,72,.8)';                      // bright nodes where the lines cross
  for (let x = ox - cell; x <= w + cell; x += cell) {
    for (let y = oy - cell; y <= h + cell; y += cell) { const p = warp(x, y); g.fillRect(p[0] - 1, p[1] - 1, 2, 2); }
  }
}
const queueGrid = () => { if (!queued) { queued = true; requestAnimationFrame(drawGrid); } };
addEventListener('pointermove', (e) => { if (still() || e.pointerType === 'touch') return; px = e.clientX; py = e.clientY; queueGrid(); }, { passive: true });
addEventListener('resize', () => { window.__fit(); queueGrid(); });
if (q.has('px')) { px = +q.get('px')!; py = +q.get('py')!; }

/* ---------------------------------------------------------------- status line: typed, with a prompt
   It echoes what the control under the pointer or the keyboard does. Every control also has a real name,
   so the line is hidden from screen readers; things worth announcing go to the live region instead. */
const sayEl = $('#say'), say2 = $('#say2'), live = $('#announce');
let idle = '', typing = 0, back = 0;
const runs = new Map<HTMLElement, { wait: number; frame: number }>();
const TICK = 0.1;        // px of ticker travel per ms: about fourteen characters a second
const READ = 1000;       // a long line stands still this long before it runs on
/** A line too long for its display: after a moment it runs on to its end, like a ticker. Returns the time it takes. */
function runOn(el: HTMLElement): number {
  const run = runs.get(el) ?? { wait: 0, frame: 0 };
  runs.set(el, run);
  clearTimeout(run.wait); cancelAnimationFrame(run.frame);
  el.scrollLeft = 0;
  const over = el.scrollWidth - el.clientWidth;
  if (over < 3) return 0;
  if (still()) {                                           // nothing slides: the display changes once, to the end of the line
    run.wait = window.setTimeout(() => { el.scrollLeft = over; }, 2 * READ);
    return 4 * READ;
  }
  const ms = over / TICK;
  run.wait = window.setTimeout(() => {
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      el.scrollLeft = over * k;
      if (k < 1) run.frame = requestAnimationFrame(step);
    };
    run.frame = requestAnimationFrame(step);
  }, READ);
  return READ + ms + READ;
}
/** Writes a line on both displays. `after` gets the extra time a long line needs to be read to its end. */
function type(text: string, after?: (extra: number) => void) {
  clearInterval(typing); clearTimeout(back);
  let extra = 0;
  if (say2) { say2.textContent = text; extra = runOn(say2); }
  if (!sayEl) { after?.(extra); return; }
  if (still()) { sayEl.textContent = text; after?.(Math.max(extra, runOn(sayEl))); return; }
  let i = 0;
  sayEl.textContent = '';
  sayEl.scrollLeft = 0;
  typing = window.setInterval(() => {
    sayEl.textContent = text.slice(0, ++i);
    if (i >= text.length) { clearInterval(typing); after?.(Math.max(extra, runOn(sayEl))); }
  }, 18);
}
/** Shows a line for a while, then returns to the page's idle line. */
let sayUntil = 0;        // a line that was said stays until then, even if the pointer or the focus leaves a control meanwhile
function say(text: string, hold = 3200) {
  sayUntil = performance.now() + hold;
  type(text, (extra) => {
    const ms = Math.max(hold, extra + 600);
    sayUntil = performance.now() + ms;
    clearTimeout(back); back = window.setTimeout(() => type(idle), ms);
  });
}
/** Back to the idle line, but not before a line that is being said has had its time. */
function rest() {
  const left = sayUntil - performance.now();
  if (left > 50) back = window.setTimeout(rest, left); else type(idle);
}
const announce = (text: string) => { if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60); } };
let told: Element | null = null;
const tell = (target: EventTarget | null) => {
  const el = (target as Element | null)?.closest?.('[data-say]') ?? null;
  if (el === told) return;
  told = el;
  if (el) { sayUntil = 0; type((el as HTMLElement).dataset.say!); } else { clearTimeout(back); back = window.setTimeout(rest, 900); }
};
document.addEventListener('pointerover', (e) => tell(e.target));
document.addEventListener('focusin', (e) => tell(e.target));
document.addEventListener('focusout', () => tell(null));
document.addEventListener('rp:say', (e) => say(String((e as CustomEvent).detail ?? ''), 4500));

/* ---------------------------------------------------------------- the screen: what runs for every page shown */
type Mount = { mount(root: HTMLElement): void };
const mounts = import.meta.glob<Mount>('./guestbook/{guestbook,admin}.ts');
const NEW_FOR = 30 * 864e5;      // a post or a link counts as new for thirty days
function initScreen() {
  idle = $('.page', screen)?.dataset.idle || 'ready.';
  const now = Date.now();
  for (const el of $$('[data-date]', screen)) {
    const age = now - Date.parse(el.dataset.date!);
    if (age > -864e5 && age < NEW_FOR) el.setAttribute('data-new', '');
  }
  initBlocks(screen);
  for (const el of $$('[data-mount]', screen)) {
    const load = mounts[`./guestbook/${el.dataset.mount}.ts`];
    if (load) void load().then((m) => m.mount(el)).catch(() => {});
  }
  if ($('[data-look="xp"]', screen)) void loadXp();
  bindPlayers(screen);
}

/* ---------------------------------------------------------------- keys and switches */
// ENTER: read on; at the end of a page, on to the next one
$('.enter')?.addEventListener('click', () => {
  sound('enter');
  const end = screen.scrollHeight - screen.clientHeight;
  if (screen.scrollTop >= end - 4) {
    const next = $<HTMLAnchorElement>('a[data-enter]', screen);
    if (next) { void go(new URL(next.href)).then(() => say('enter: the end of that one. this is the one before it.')); }
    else say('enter: end of tape. nothing further.');
    return;
  }
  screen.focus({ preventScroll: true });
  screen.scrollBy({ top: screen.clientHeight * 0.85, behavior: still() ? 'auto' : 'smooth' });
  say('enter: reading on');
});

// LR: the low road, remembered between visits
const lrBtn = $('.lr');
let star: { stop(): void; start(): void } | null = null;
function lowRoad(on: boolean) {
  root.classList.toggle('low-road', on);
  lrBtn?.setAttribute('aria-pressed', String(on));
  try { if (on) localStorage.setItem('rp-low-road', '1'); else localStorage.removeItem('rp-low-road'); } catch { /* private mode */ }
  window.__fit(); queueGrid();
  if (on) { star?.stop(); scrollTo(0, 0); } else star?.start();
  announce(on ? 'Plain version on. Nothing on this page moves.' : 'Machine version on.');
}
lrBtn?.setAttribute('aria-pressed', String(lowRoadOn()));
lrBtn?.addEventListener('click', () => { sound('key-press'); lowRoad(!lowRoadOn()); });
$('.lr2')?.addEventListener('click', () => { menu(false); lowRoad(true); });

// sound switch
const sndBtns = $$('.snd, .snd2');
const showSound = () => { for (const b of sndBtns) { const on = isSoundOn(); b.setAttribute('aria-pressed', String(on)); const t = $('span', b); if (t) t.textContent = on ? 'on' : 'off'; } };
for (const b of sndBtns) b.addEventListener('click', () => { setSoundOn(!isSoundOn()); showSound(); if (isSoundOn()) sound('key-press'); say(isSoundOn() ? 'sound: on' : 'sound: off'); });
showSound();

// machine keys click
document.addEventListener('click', (e) => {
  const t = e.target as Element;
  if (t.closest('.key, .hk, .exit')) sound(t.closest('.exit, .hk-exit') ? 'exit' : 'nav');
  const strange = t.closest<HTMLElement>('[data-strange]');
  if (!strange || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  switch (strange.dataset.strange) {
    case 'urgent': menu(false); urgent(strange); break;
    case 'netscape': e.preventDefault(); netscape(strange); break;
    case 'winamp': if (winamp(strange)) e.preventDefault(); break;
    case 'door': if (mystery(strange, say)) e.preventDefault(); break;
  }
});

// the Winamp button: the real thing on a desk-sized window, the music page on a phone
function winamp(from: HTMLElement) {
  if (root.clientWidth < 860 || lowRoadOn()) return false;
  say('winamp: loading the real thing.', 6000);
  void import('./player/winamp').then((m) => m.launchWinamp()).catch(() => { void go(new URL(from.getAttribute('href') || '/heaven/music/', location.origin)); });
  return true;
}

/* ---------------------------------------------------------------- visitor counter and connection trace */
const digits = $$('.counter span');
function showCount(n: number | null) {
  const text = n === null ? '------' : String(Math.min(n, 999999)).padStart(6, '0');
  text.split('').forEach((d, i) => { if (digits[i]) digits[i].textContent = d; });
  $('.counter')?.setAttribute('aria-label', n === null ? 'Visitor counter: not running here' : `Visitor counter: ${n}`);
  for (const el of $$('.cnt2')) el.textContent = text;
  if (n !== null) sound('counter-tick');
}
void import('./counter').then((m) => m.countVisit()).then(showCount, () => showCount(null));

const conn = $<HTMLCanvasElement>('#conn');
if (conn) {
  const c = conn.getContext('2d')!, w = conn.width, h = conn.height;
  let t = 0;
  const trace = () => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(166,242,85,.22)'; c.lineWidth = 1;
    c.beginPath(); for (let x = 20.5; x < w; x += 20) { c.moveTo(x, 6); c.lineTo(x, h - 6); } c.moveTo(6, h / 2 + .5); c.lineTo(w - 6, h / 2 + .5); c.stroke();
    c.strokeStyle = '#D8F848'; c.lineWidth = 2; c.shadowColor = 'rgba(200,255,60,.8)'; c.shadowBlur = 6;
    c.beginPath();
    for (let x = 6; x <= w - 6; x += 2) {
      const u = x / w * 9 + t;
      const y = h / 2 + Math.sin(u * 2.1) * 9 * Math.sin(u * 0.37 + 1) + Math.sin(u * 7.3 + t) * 3;
      if (x === 6) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke(); c.shadowBlur = 0;
  };
  trace();
  setInterval(() => { if (!document.hidden && !still()) { t += 0.35; trace(); } }, 110);
}

/* ---------------------------------------------------------------- handheld: MENU key */
const menuBtn = $('.hk-menu'), menuEl = $('#hh-menu');
function menu(on: boolean) {
  if (!menuEl) return;
  menuEl.hidden = !on;
  menuBtn?.setAttribute('aria-expanded', String(on));
}
menuBtn?.addEventListener('click', () => { sound('key-press'); menu(!!menuEl?.hidden); });
menuEl?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) menu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuEl && !menuEl.hidden) { menu(false); menuBtn?.focus(); } });

/* ---------------------------------------------------------------- the player and the star (each arrives when the page is idle) */
// One player, several views of it: the two decks in the bay, the one row docked under the phone's screen,
// and the tape list on the music page (its rows become play buttons).
let player: typeof import('./player/player') | null = null;
function bindPlayers(scope: ParentNode = document) {
  if (!player) return;
  for (const el of $$('[data-player]', scope)) player.initPlayer(el);
}
// the phone's docked row shows on the music page, and anywhere once the music has been started
const dock = $('.hh-player .rp-player');
if (dock) {
  const mark = () => root.toggleAttribute('data-music', (dock.dataset.state || 'stopped') !== 'stopped');
  new MutationObserver(mark).observe(dock, { attributes: true, attributeFilter: ['data-state'] });
}

function extras() {
  warmSound();
  void loadXp();
  if (!lowRoadOn() && !q.has('lr')) readme();
  void import('./player/player').then((m) => { player = m; bindPlayers(); }).catch(() => {});
  const layer = $('#star-layer');
  if (layer) {
    void import('./star/star').then((m) => {
      star = m.startStar({
        layer,
        // the whole window on a desk; on a phone the band of keys at the bottom, so it never walks over the text
        edge: () => {
          const pad = root.clientWidth < 860 ? $('.hh-pad')?.getBoundingClientRect() : null;
          return pad ? new DOMRect(pad.left, pad.top, pad.width, pad.height) : new DOMRect(0, 0, root.clientWidth, innerHeight);
        },
        targets: () => $$('[data-new][id]'),
        say: (t) => { say(t, 5000); sound('star'); },
      });
      if (lowRoadOn()) star.stop();
    }).catch(() => {});
  }
}

/* ---------------------------------------------------------------- go */
initNav(() => { initScreen(); announce(document.title); type(idle); });
initScreen();
if (q.has('lr')) lowRoad(true);
drawGrid();
type(idle);
root.classList.add('js');
addEventListener('animationend', (e) => { if ((e as AnimationEvent).animationName === 'develop') root.classList.remove('from-door'); });
if (q.has('win')) urgent(null);
if (q.has('menu')) menu(true);
idleSoon(extras);
