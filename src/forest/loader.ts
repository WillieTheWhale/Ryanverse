// Runs on every page of the quiet half, after the text is on screen. It is all the script a page needs.
// The forest itself (and the door's light) are fetched only when the browser is idle and able.
import { seen } from '../lib/seen';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saving = (navigator as any).connection?.saveData === true;
const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 250));
const able = !still && !saving && 'WebGL2RenderingContext' in window;
const stays = () => document.documentElement.classList.add('stays');       // the still picture is all there will be
if (!able) stays();
const start = () => {
  if (document.getElementById('door') && !still) import('./door').then((m) => m.setupDoor()).catch(() => {});
  if (able) import('./boot').then((m) => m.boot()).then((ok) => { if (ok === false) stays(); }).catch(stays);
};
// a note left at something in the trees. Opened from the line at the end of the page, it sits just above that line.
{
  const note = document.getElementById('find-note'), line = document.querySelector<HTMLElement>('.left button');
  if (note && line) note.addEventListener('beforetoggle', (e: any) => {
    if (e.newState !== 'open' || !document.documentElement.classList.contains('stays')) return;
    const r = line.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
    note.classList.add('by');
    note.style.left = Math.min(Math.max(r.left, 8), innerWidth - 8 - w).toFixed(0) + 'px';
    note.style.top = 'auto'; note.style.bottom = Math.max(innerHeight - r.top + 8, 8).toFixed(0) + 'px';
  });
}
// where the browser has no popovers, open it by hand
if (!('popover' in HTMLElement.prototype)) {
  const note = document.getElementById('find-note');
  if (note) addEventListener('click', (e) => {
    const b = (e.target as Element).closest?.('[popovertarget="find-note"]');
    if (b) note.classList.toggle('open'); else if (!note.contains(e.target as Node)) note.classList.remove('open');
  });
}
// Pages of the quiet half cross-fade into each other. The blog is not one of them: going there is a plain page change.
addEventListener('pageswap', (e: any) => {
  const v = e.viewTransition; if (!v) return;
  for (const k of ['ready', 'finished', 'updateCallbackDone']) v[k]?.catch?.(() => {});
  let to = ''; try { to = new URL(e.activation.entry.url).pathname; } catch {}
  if (to.startsWith('/heaven')) v.skipTransition();
});
if (document.readyState === 'complete') { idle(start); seen(document.referrer); }
else addEventListener('load', () => { idle(start); seen(document.referrer); }, { once: true });
