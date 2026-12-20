#!/usr/bin/env node
// Checks the door and its light in a real browser, one situation at a time.
//   node scripts/doortest.mjs <base url> [--webkit] [--mobile] [--page /no-such-page/] [--shots dir]
// Prints one line per check and exits with 1 if any failed.
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const a = process.argv.slice(2), base = a[0].replace(/\/$/, '');
const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : (a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true); };
const wk = !!flag('webkit', false), mobile = !!flag('mobile', false), asked = flag('page', '/'), shots = flag('shots', null);
let path = asked;      // a host may answer /404/ by sending the browser to /404: the checks compare with where the page really is
if (shots) fs.mkdirSync(shots, { recursive: true });
const b = wk ? await webkit.launch() : await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const results = [];
const note = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); };
const state = (p) => p.evaluate(() => ({ path: location.pathname, lit: document.documentElement.classList.contains('lit'), p: +(document.documentElement.style.getPropertyValue('--p') || 0), fromDoor: document.documentElement.classList.contains('from-door') }));
async function open(opts = {}) {
  const ctx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile && !wk, hasTouch: mobile, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errs.push('console: ' + m.text()); });
  // a missing file counts; the not-found page answering 404 for itself does not
  p.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).pathname !== path) errs.push(`${r.status()} ${r.url()}`); });
  await p.goto(base + asked, { waitUntil: 'load' });
  path = new URL(p.url()).pathname;
  if (!opts.reduced) await p.waitForFunction('window.__setLight !== undefined', null, { timeout: 30000 });
  if (opts.live) await p.waitForFunction('window.__forestReady === true', null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(400);
  return { ctx, p, errs };
}
const until = async (p, fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return Date.now() - t0; await p.waitForTimeout(25); } return -1; };
const root = new URL(base).pathname.replace(/\/$/, '');      // '' at a domain's root; '/Ryanverse' for the GitHub Pages copy (scripts/pages.mjs)
const gone = (p) => async () => new URL(p.url()).pathname === root + '/heaven/';

// 1. a click: the light runs about 1.5 s, then the blog; Back gives a normal page
{ const { ctx, p, errs } = await open({ live: true });
  const t0 = Date.now(); await p.click('#door', { noWaitAfter: true });
  await p.waitForTimeout(500); const mid = await state(p);
  note('the light is running half a second after the click', mid.lit && mid.p > 0.02 && mid.p < 0.9 && mid.path === path, `p=${mid.p}`);
  if (shots) await p.screenshot({ path: `${shots}/mid.png` });
  const took = await until(p, gone(p), 4000); const total = Date.now() - t0;
  note('the click ends at /heaven/ after about 1.5 s', took >= 0 && total > 1300 && total < 2600, `${total} ms`);
  await p.waitForLoadState('load'); const arr = await state(p);
  note('the blog starts white and develops (arrives marked as coming from the door)', arr.fromDoor);
  if (shots) { await p.screenshot({ path: `${shots}/arrive-0.png` }); await p.waitForTimeout(1700); await p.screenshot({ path: `${shots}/arrive-1.png` }); }
  await p.goBack({ waitUntil: 'load' }); await p.waitForTimeout(900); const back = await state(p);
  note('Back returns to a normal page, not a white one', back.path === path && !back.lit && back.p === 0, JSON.stringify(back));
  if (shots) await p.screenshot({ path: `${shots}/back.png` });
  // after Back the door still works
  await p.click('#door', { noWaitAfter: true }); const again = await until(p, gone(p), 4000);
  note('after Back the door works again', again >= 0, `${again} ms`);
  note('no errors in the console during all of this', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close(); }
// 2. a second click skips to the end
{ const { ctx, p } = await open();
  await p.click('#door', { noWaitAfter: true }); await p.waitForTimeout(350);
  const t1 = Date.now(); await p.click('#door', { noWaitAfter: true, force: true }).catch(() => {});
  const took = await until(p, gone(p), 3000);
  note('a second click skips the light', took >= 0 && Date.now() - t1 < 900, `${Date.now() - t1} ms after the second click`);
  await ctx.close(); }
// 3. Escape takes the light back and stays on the page
{ const { ctx, p } = await open();
  await p.click('#door', { noWaitAfter: true }); await p.waitForTimeout(600); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
  const s = await state(p);
  note('Escape takes the light back and the page stays', s.path === path && !s.lit && s.p === 0, JSON.stringify(s));
  await p.waitForTimeout(1500); note('…and it does not leave later', (await state(p)).path === path);
  await ctx.close(); }
// 4. keyboard: Tab reaches the door, Enter opens it (Safari keeps plain Tab for form fields unless a setting is changed, so there it is Option+Tab)
{ const { ctx, p } = await open();
  let reached = false; for (let i = 0; i < 40 && !reached; i++) { await p.keyboard.press(wk ? 'Alt+Tab' : 'Tab'); reached = await p.evaluate(() => document.activeElement?.id === 'door'); }
  note('the keyboard reaches the door', reached);
  const name = await p.evaluate(() => { const d = document.getElementById('door'); return (d.getAttribute('aria-label') || d.textContent || '').trim(); });
  note('the door has a name a screen reader can say', name.length > 0, name);
  const seen = await p.evaluate(() => { const l = document.querySelector('#door .lbl'); const c = getComputedStyle(l); return c.visibility !== 'hidden' && +c.opacity > 0.5; });
  note('"< heaven!" shows when the keyboard is on the box', seen);
  if (shots) await p.screenshot({ path: `${shots}/focus.png` });
  await p.keyboard.press('Enter'); const took = await until(p, gone(p), 4000);
  note('Enter opens the door', took >= 0, `${took} ms`);
  await ctx.close(); }
// 5. refresh in the middle of the light
{ const { ctx, p } = await open();
  await p.click('#door', { noWaitAfter: true }); await p.waitForTimeout(500); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(700);
  const s = await state(p);
  note('a refresh during the light gives a normal page', s.path === path && !s.lit, JSON.stringify(s));
  await p.waitForTimeout(2000); note('…which stays', (await state(p)).path === path);
  await ctx.close(); }
// 6. reduced motion: a plain link, no light
{ const { ctx, p, errs } = await open({ reduced: true });
  await p.waitForTimeout(1500);
  const before = await p.evaluate(() => ({ canvas: !!document.querySelector('#world canvas'), still: !!document.querySelector('#still')?.complete }));
  note('with reduced motion the forest is a still picture', !before.canvas && before.still, JSON.stringify(before));
  const t0 = Date.now(); await p.click('#door', { noWaitAfter: true }); const took = await until(p, gone(p), 3000);
  await p.waitForLoadState('load'); const arr = await state(p);
  note('with reduced motion the door is a plain link', took >= 0 && Date.now() - t0 < 1200 && !arr.fromDoor, `${Date.now() - t0} ms`);
  note('…with no errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close(); }
// 7. a direct visit to the blog does not play the arrival
{ const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto(base + '/heaven/', { waitUntil: 'load' });
  note('a direct link to /heaven/ opens it plainly', !(await state(p)).fromDoor);
  await ctx.close(); }
// 8. scrolling: the box keeps its place. On a phone it is part of the page and scrolls away with the band of forest;
//    beside the sheet it hangs among the trees. Either way a change of the window's height while the page is scrolled
//    (on a phone: the address bar hiding) must not move it.
if (asked === '/') { const { ctx, p } = await open({ live: true });
  const at = () => p.evaluate(() => { const d = document.getElementById('door'), r = d.querySelector('.box').getBoundingClientRect(), s = document.getElementById('sheet').getBoundingClientRect();
    return { y: scrollY, left: r.left, top: r.top, bottom: r.bottom, sheetTop: s.top, pinned: getComputedStyle(d).position === 'fixed' }; });
  const scrollTo = async (y) => { await p.evaluate((to) => window.scrollTo(0, to), y); await p.waitForTimeout(500); };
  const a0 = await at();
  if (mobile) {
    await scrollTo(120); const a1 = await at();
    note('on a phone the box scrolls with the page, moved by the browser', !a1.pinned && Math.abs(a0.top - a1.top - a1.y) < 1.5 && Math.abs(a1.left - a0.left) < 1.5, `moved ${Math.round(a0.top - a1.top)} px up for ${Math.round(a1.y)} px of scrolling`);
    note('…and does not lie over the sheet', a1.bottom <= a1.sheetTop + 1, `the box ends at ${Math.round(a1.bottom)}, the sheet starts at ${Math.round(a1.sheetTop)}`);
  }
  await scrollTo(700); const vp = p.viewportSize();
  await p.setViewportSize({ width: vp.width, height: vp.height + 56 }); await p.waitForTimeout(350);
  await p.setViewportSize(vp); await p.waitForTimeout(350);
  await scrollTo(0); await p.waitForTimeout(900); const a2 = await at();
  note('after the window changed height while scrolled, the box is back in its place at the top', Math.abs(a2.left - a0.left) < 2 && Math.abs(a2.top - a0.top) < 2, `off by ${Math.round(a2.left - a0.left)},${Math.round(a2.top - a0.top)} px`);
  await ctx.close(); }
await b.close();
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
