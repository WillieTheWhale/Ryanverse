#!/usr/bin/env node
// The star on the real blog page (the lead's mount in src/heaven/machine.ts), not on the test page.
//   node prototypes/star/real.mjs [--webkit] [--path /heaven/] [--only 1440x900]
// For each window size: loads the page, waits for the star to point at the first new thing, takes a screenshot
// into prototypes/star/shots/, then presses the star with a real mouse (desk) or finger (phone) and reads the
// machine's status line. Prints what failed to load, anything asked of another host, and console errors.
import { chromium, webkit } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const a = process.argv.slice(2);
const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const useWebkit = a.includes('--webkit');
const PATH = flag('path', '/heaven/');
const only = flag('only', null);
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots');
const SIZES = [[1440, 900], [390, 844], [768, 1024], [2560, 1440]].filter(([w, h]) => !only || only === w + 'x' + h);
const browser = useWebkit ? await webkit.launch() : await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log((ok ? '  ok    ' : '  FAIL  ') + name + (detail ? '   [' + detail + ']' : '')); };

// what the page can tell about the star without knowing its insides: the one child of #star-layer, its body
// (first child, 72 x 72), its press area (the body's child) and its flag (the element whose text is "new!")
const look = () => {
  const L = document.querySelector('#star-layer'), r = L && L.firstElementChild, b = r && r.firstElementChild;
  if (!b) return null;
  const q = b.getBoundingClientRect(), hit = b.firstElementChild, hq = hit && hit.getBoundingClientRect();
  const f = [...r.querySelectorAll('*')].find((e) => e.textContent === 'new!' && !e.children.length);
  const fq = f && f.getBoundingClientRect();
  return {
    layers: L.children.length, x: Math.round(q.left + q.width / 2), y: Math.round(q.top + q.height / 2), w: Math.round(q.width), h: Math.round(q.height),
    transform: b.style.transform, frame: b.style.backgroundPosition, image: getComputedStyle(b).backgroundImage,
    hit: hq ? [Math.round(hq.left + hq.width / 2), Math.round(hq.top + hq.height / 2), getComputedStyle(hit).pointerEvents] : null,
    flag: f && getComputedStyle(f).visibility === 'visible' ? [Math.round(fq.left), Math.round(fq.top), Math.round(fq.width), Math.round(fq.height)] : null,
    hidden: getComputedStyle(L).display === 'none', aria: r.getAttribute('aria-hidden'),
    focusable: r.querySelectorAll('a,button,input,[tabindex]').length,
    line: (document.querySelector('#say2') || document.querySelector('#say') || {}).textContent || '',
    targets: [...document.querySelectorAll('[data-new][id]')].map((e) => { const t = e.getBoundingClientRect(); return e.tagName.toLowerCase() + '#' + e.id + ' ' + [Math.round(t.left), Math.round(t.top), Math.round(t.width), Math.round(t.height)].join(','); }),
  };
};

for (const [w, h] of SIZES) {
  const touch = w < 860;
  console.log(`\n== ${PATH} at ${w} x ${h}${touch ? ' (touch)' : ''}${useWebkit ? ' webkit' : ' chromium'}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w > 2000 ? 1 : 2, hasTouch: touch, isMobile: touch && !useWebkit });
  const page = await ctx.newPage();
  const errs = [], bad = [], far = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + new URL(r.url()).pathname); });
  page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== '127.0.0.1' && u.protocol !== 'data:' && u.protocol !== 'blob:') far.push(r.url()); });
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:4321' + PATH, { waitUntil: 'load' });
  await page.waitForFunction(() => { const L = document.querySelector('#star-layer'); return L && L.firstElementChild && L.firstElementChild.firstElementChild; }, null, { timeout: 20000, polling: 100 }).catch(() => {});
  let s = await page.evaluate(look);
  check('the star is on the page', !!s, s ? `arrived ${Date.now() - t0} ms after navigation, at ${s.x},${s.y}` : 'no star in #star-layer');
  if (!s) { await ctx.close(); continue; }
  console.log('  new things: ' + (s.targets.join(' | ') || 'none'));
  check('one decoration, hidden from readers, nothing focusable', s.layers === 1 && s.aria === 'true' && s.focusable === 0, `children ${s.layers}, aria-hidden ${s.aria}, focusable ${s.focusable}`);
  check('the sheet comes from this site', /127\.0\.0\.1:4321\/heaven\/star\/star\.webp/.test(s.image), s.image);
  // wait for it to point (flag up), at most 60 s
  let pointed = null;
  if (s.targets.length) {
    for (let i = 0; i < 600 && !pointed; i++) { const v = await page.evaluate(look); if (v && v.flag) pointed = v; else await sleep(100); }
    check('it points at the new thing with its flag', !!pointed, pointed ? `${((Date.now() - t0) / 1000).toFixed(1)} s after navigation; star ${pointed.x},${pointed.y} ${pointed.transform}; flag ${pointed.flag.join(',')}` : 'no flag within 60 s');
    await sleep(350);
  } else await sleep(2500);
  const file = path.join(SHOTS, `real-${PATH.replace(/\W+/g, '-').replace(/^-|-$/g, '')}-${w}x${h}${useWebkit ? '-webkit' : ''}.png`);
  await page.screenshot({ path: file });
  console.log('  shot ' + file);
  // is the star really drawn on top? compare the picture under it with and without the layer
  s = await page.evaluate(look);
  const clip = { x: Math.max(0, s.x - 36), y: Math.max(0, s.y - 36), width: 72, height: 72 };
  const withStar = await page.screenshot({ clip });
  await page.evaluate(() => { document.querySelector('#star-layer').style.visibility = 'hidden'; });
  const without = await page.screenshot({ clip });
  await page.evaluate(() => { document.querySelector('#star-layer').style.visibility = ''; });
  check('the star is drawn in front of the machine', !withStar.equals(without), 'the 72 px square at the star ' + (withStar.equals(without) ? 'looks the same with the layer hidden' : 'changes when the layer is hidden'));

  // press it
  const before = s.line;
  const under = async (x, y) => page.evaluate(([x, y]) => {
    const L = document.querySelector('#star-layer'); const hit = L.firstElementChild.firstElementChild.firstElementChild;
    const was = hit.style.pointerEvents; hit.style.pointerEvents = 'none';
    const el = document.elementFromPoint(x, y); hit.style.pointerEvents = was;
    const c = el && el.closest('a,button,input,select,textarea,summary,label,[role=button],[role=link]');
    return c ? c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (c.className && typeof c.className === 'string' ? '.' + c.className.split(' ')[0] : '') : null;
  }, [x, y]);
  // record what a click reaches, and stop the page from leaving so the next check still has it
  await page.evaluate(() => { window.__got = []; addEventListener('click', (e) => { const c = e.target.closest && e.target.closest('a,button'); const name = (n) => n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.split(' ')[0] : ''); window.__got.push((c ? name(c) : name(e.target)) + (c && c !== e.target ? '>' + name(e.target) : '') + '@' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + (e.isTrusted ? '' : ' synthetic') + (e.target.closest('#star-layer') ? ' (the star)' : '')); if (c) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); });
  // find a moment when the star is over no control, then one when it is over one (it keeps walking)
  let bare = null, over = null;
  let left = null;
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) left = f.url(); });
  try { for (let i = 0; i < 900 && !(bare && over); i++) {
    const v = await page.evaluate(look); if (!v || !v.hit) break;
    const u = await under(v.hit[0], v.hit[1]);
    if (!u && !bare) {
      bare = v;
      if (touch) await page.touchscreen.tap(v.hit[0], v.hit[1]); else { await page.mouse.move(v.hit[0], v.hit[1]); await sleep(60); await page.mouse.down(); await page.mouse.up(); }
      await sleep(700);
      const after = await page.evaluate(look);
      const got = await page.evaluate(() => window.__got.splice(0));
      check((touch ? 'a tap' : 'a mouse press') + ' on the star with nothing under it: the status line gets a line', after.line !== before && after.line.length > 0, `pressed at ${v.hit[0]},${v.hit[1]}; "${after.line}"; clicks reached: ${got.join(', ') || 'nothing'}`);
      if (!touch) await page.mouse.move(5, h / 2);
      await sleep(5200);                       // let the status line go back
    } else if (u && !over) {
      over = v;
      const line0 = (await page.evaluate(look)).line;
      if (touch) await page.touchscreen.tap(v.hit[0], v.hit[1]); else await page.mouse.click(v.hit[0], v.hit[1]);
      await sleep(300);
      const got = await page.evaluate(() => window.__got.splice(0));
      check((touch ? 'a tap' : 'a click') + ` on the star while it is over ${u}: the control gets it`, got.length === 1 && u.split(/[#.]/)[0] === got[0].split(/[#.@>]/)[0], `pressed at ${v.hit[0]},${v.hit[1]}; clicks reached: ${got.join(', ') || 'nothing'}; status line "${(await page.evaluate(look)).line}" (was "${line0}")`);
      if (!touch) await page.mouse.move(5, h / 2);
      await sleep(600);
    } else await sleep(100);
  } } catch (e) { console.log('  (the page was reloaded or left while pressing: ' + (left || String(e.message).split('\n')[0]) + ')'); }
  if (!bare) console.log('  (in 90 s the star was never clear of every control, so the bare press was not tried)');
  if (!over) console.log('  (in 90 s the star never stood over a control, so the click-through was not tried)');
  check('nothing failed to load because of the star', !bad.some((b) => /star/.test(b)), bad.length ? 'not found on this page: ' + [...new Set(bad)].join(', ') : 'no failed requests at all');
  check('nothing asked of another host', far.length === 0, far.join(' | '));
  check('no script errors', !errs.some((e) => e.startsWith('pageerror')), errs.join(' | '));
  await ctx.close();
}
await browser.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
