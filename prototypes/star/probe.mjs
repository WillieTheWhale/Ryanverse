#!/usr/bin/env node
// Real mouse and touch input against the star on /dev/star/ (scripts/evalpage.mjs can only run expressions).
//   node prototypes/star/probe.mjs [--webkit]
// Prints one line per check: ok / FAIL, what was expected and what happened. Exit code 1 if anything failed.
import { chromium, webkit } from 'playwright';

const useWebkit = process.argv.includes('--webkit');
const BASE = 'http://127.0.0.1:4321/dev/star/';
const browser = useWebkit ? await webkit.launch() : await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log((ok ? 'ok    ' : 'FAIL  ') + name + (detail ? '   [' + detail + ']' : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(query, { w = 1440, h = 900, touch = false, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && !useWebkit, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const far = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== '127.0.0.1' && u.protocol !== 'data:' && u.protocol !== 'blob:') far.push(r.url()); });
  await page.goto(BASE + '?' + query, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__star && window.__star.state() && window.__star.state().bg, null, { timeout: 15000, polling: 100 });
  return { ctx, page, errs, far };
}
const S = (page) => page.evaluate(() => { const s = window.__star.state(); return { ...s, said: [...window.__star.said], clicks: { ...window.__star.clicks } }; });
// (polling by timer: the test page owns requestAnimationFrame and stops it when it freezes the clock)
const frozen = (page) => page.waitForFunction(() => document.documentElement.dataset.frozen === '1', null, { timeout: 15000, polling: 100 });
const topAt = (page, x, y) => page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? (el.id || (el.closest('#layer') ? 'STAR' : el.tagName)) + ':' + getComputedStyle(el).cursor : null; }, [x, y]);

// ---- 1. mouse, nothing under the star: it takes the press ------------------------------------------------------
{
  const { ctx, page, errs, far } = await open('fresh=1&new=0&edge=bottom&at=0.2&freeze=300');
  await frozen(page);
  let s = await S(page);
  check('1a before the mouse comes, the body takes no presses', s.hit === 'none', 'hit=' + s.hit);
  await page.mouse.move(s.x, s.y - 4);
  s = await S(page);
  check('1b mouse on the star, nothing under it: body takes presses, cursor is a hand', s.hit === 'auto' && (await topAt(page, s.x, s.y - 4)) === 'STAR:pointer', 'hit=' + s.hit + ' top=' + (await topAt(page, s.x, s.y - 4)));
  await page.mouse.click(s.x, s.y - 4);
  s = await S(page);
  check('1c a click on it says one line', s.said.length === 1, JSON.stringify(s.said));
  check('1d the points and shoes let the mouse through', (await topAt(page, s.x + 26, s.y - 4)).startsWith('back') || !(await topAt(page, s.x + 26, s.y - 4)).startsWith('STAR'), await topAt(page, s.x + 26, s.y - 4));
  await page.mouse.click(s.x, s.y - 4, { button: 'right' });
  s = await S(page);
  check('1e a right click does nothing', s.said.length === 1, JSON.stringify(s.said));
  await page.mouse.move(s.x + 200, s.y - 200);
  s = await S(page);
  check('1f mouse gone: the body stops taking presses', s.hit === 'none', 'hit=' + s.hit);
  check('1g no errors, nothing fetched from another host', errs.length === 0 && far.length === 0, [...errs, ...far].join(' | '));
  await ctx.close();
}

// ---- 2. mouse, the star over a key: the key gets the click -------------------------------------------------------
{
  const { ctx, page } = await open('fresh=1&new=0&edge=left&at=0.345&freeze=300');
  await frozen(page);
  let s = await S(page);
  const key = await page.evaluate(() => document.querySelector('#new-posts').getBoundingClientRect().toJSON());
  const onKey = [key.left + 6, s.y], offKey = [key.left - 14, s.y];
  await page.mouse.move(...onKey);
  s = await S(page);
  check('2a mouse on the star where a key is under it: body takes no presses', s.hit === 'none' && (await topAt(page, ...onKey)).startsWith('new-posts'), 'hit=' + s.hit + ' top=' + (await topAt(page, ...onKey)));
  await page.mouse.click(...onKey);
  s = await S(page);
  check('2b the key got the click and the star said nothing', s.clicks['new-posts'] === 1 && s.said.length === 0, JSON.stringify([s.clicks, s.said]));
  await page.mouse.move(...offKey);
  s = await S(page);
  check('2c same star, mouse beside the key: body takes presses', s.hit === 'auto', 'hit=' + s.hit + ' at ' + offKey + ' star ' + s.x + ',' + s.y);
  await page.mouse.click(...offKey);
  s = await S(page);
  check('2d that click went to the star, not the key', s.clicks['new-posts'] === 1 && s.said.length === 1, JSON.stringify([s.clicks, s.said]));
  await ctx.close();
}

// ---- 3. the star walks under a mouse that is not moving ---------------------------------------------------------------
{
  const { ctx, page } = await open('fresh=1&new=0&edge=bottom&at=0.2');
  let s = await S(page);
  const px = s.x + 70, py = s.y - 4;
  await page.mouse.move(px, py);
  let got = false, t0 = Date.now();
  while (Date.now() - t0 < 4000) { s = await S(page); if (s.hit === 'auto') { got = true; break; } await sleep(40); }
  check('3a it walks under a resting mouse: body starts taking presses with no mouse move', got, 'star x=' + s.x + ' mouse x=' + px);
  await page.mouse.down(); await page.mouse.up();
  await sleep(200);
  s = await S(page);
  check('3b pressed there: it jumps and says a line', s.said.length === 1 && s.pose === 'jump', s.pose + ' ' + JSON.stringify(s.said));
  await sleep(1500);
  s = await S(page);
  check('3c and once it has walked on, the body is closed again', s.hit === 'none', 'hit=' + s.hit);
  await ctx.close();
}

// ---- 4. something in front of the star (a window): presses on that are not the star's -------------------------------
{
  const { ctx, page } = await open('fresh=1&new=0&edge=bottom&at=0.2&freeze=300');
  await frozen(page);
  let s = await S(page);
  await page.evaluate(([x, y]) => { const w = document.createElement('div'); w.id = 'cover'; w.style.cssText = `position:fixed;z-index:70;left:${x - 60}px;top:${y - 60}px;width:120px;height:120px;background:#c0c0c0`; document.body.append(w); }, [s.x, s.y]);
  await page.mouse.click(s.x, s.y - 4);
  s = await S(page);
  check('4a a click on a window that covers the star is not a press', s.said.length === 0, JSON.stringify(s.said));
  await ctx.close();
}

// ---- 5. a finger (phone): a tap on the star counts, a tap on a key under the star is the key's -----------------------
{
  const { ctx, page } = await open('fresh=1&new=0&edge=bottom&at=0.3', { w: 390, h: 844, touch: true });
  await sleep(400);
  await page.evaluate(() => window.__star.star.stop());
  let s = await S(page);
  // along the bottom of the band the star's head is over the lower row of keys and the rest of it is over bare
  // frame: find a point on its body with a key under it and one without
  const pts = await page.evaluate(([x, y]) => {
    const out = { key: null, free: null };
    for (let dy = -16; dy <= 16; dy += 4) for (let dx = -12; dx <= 12; dx += 4) {
      if (Math.hypot(dx, dy) > 17) continue;               // well inside the round middle that counts as the star
      const el = document.elementFromPoint(x + dx, y - 4 + dy); if (!el) continue;
      const k = el.closest('button,a');
      if (k && !out.key) out.key = [x + dx, y - 4 + dy, k.id]; if (!k && !out.free) out.free = [x + dx, y - 4 + dy];
    }
    return out;
  }, [s.x, s.y]);
  check('5a (set-up) the star is over a key and over bare frame', !!pts.key && !!pts.free, JSON.stringify(pts) + ' star ' + s.x + ',' + s.y);
  if (pts.key && pts.free) {
    await page.evaluate(() => window.__star.star.start());
    await page.touchscreen.tap(pts.key[0], pts.key[1]);
    await sleep(150);
    s = await S(page);
    check('5b tap on the star where a key is under it: the key gets it, the star only hops', s.clicks[pts.key[2]] === 1 && s.said.length === 0 && s.pose === 'jump', JSON.stringify([s.clicks, s.said, s.pose]));
    check('5c the body never took presses', s.hit === 'none', 'hit=' + s.hit);
    await sleep(700);
    s = await S(page);
    const now = await page.evaluate(() => { const s = window.__star.state(); for (let dy = 16; dy >= -16; dy -= 4) for (let dx = -12; dx <= 12; dx += 4) { if (Math.hypot(dx, dy) > 17) continue; const el = document.elementFromPoint(s.x + dx, s.y - 4 + dy); if (el && !el.closest('button,a')) return [s.x + dx, s.y - 4 + dy]; } return null; });
    if (now) {
      const sum = (c) => Object.values(c).reduce((a, b) => a + b, 0);
      const before = sum(s.clicks);
      await page.touchscreen.tap(now[0], now[1]);
      await sleep(150);
      s = await S(page);
      check('5d tap on the star with no key under the finger: it jumps and says a line', s.said.length === 1 && s.pose === 'jump', JSON.stringify([s.said, s.pose]));
      // (a phone hands a tap that lands on nothing to the nearest button: the star has to take its own)
      check('5e and the click of that tap went to no key nearby', sum(s.clicks) === before, JSON.stringify(s.clicks));
      await sleep(1100);
      s = await S(page);
      check('5f a second later the body is closed again', s.hit === 'none', 'hit=' + s.hit);
    } else check('5d (no free point found)', false);
  }
  await ctx.close();
}

// ---- 6. a finger goes down on the star and slides away (no click follows), then taps a key under the star -------------
if (!useWebkit) {
  const { ctx, page, errs, far } = await open('fresh=1&new=0&edge=bottom&at=0.3', { w: 390, h: 844, touch: true });
  await sleep(400);
  await page.evaluate(() => window.__star.star.stop());
  let s = await S(page);
  const pts = await page.evaluate(([x, y]) => {
    const out = { key: null, free: null };
    for (let dy = -16; dy <= 16; dy += 4) for (let dx = -12; dx <= 12; dx += 4) {
      if (Math.hypot(dx, dy) > 17) continue;
      const el = document.elementFromPoint(x + dx, y - 4 + dy); if (!el) continue;
      const k = el.closest('button,a');
      if (k && !out.key) out.key = [x + dx, y - 4 + dy, k.id]; if (!k && !out.free) out.free = [x + dx, y - 4 + dy];
    }
    return out;
  }, [s.x, s.y]);
  if (pts.key && pts.free) {
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
    await touch('touchStart', [pts.free]);
    s = await S(page);
    check('6a finger down on the bare star: one line, and the body waits for the click', s.said.length === 1 && s.hit === 'auto', JSON.stringify([s.said, s.hit]));
    for (let i = 1; i <= 6; i++) await touch('touchMove', [[pts.free[0] - i * 12, pts.free[1] - i * 12]]);
    await touch('touchEnd', []);
    await sleep(60);
    s = await S(page);
    const held = s.hit;
    await page.touchscreen.tap(pts.key[0], pts.key[1]);
    await sleep(150);
    s = await S(page);
    check('6b no click came; a tap on the key under the star straight after still goes to the key', s.clicks[pts.key[2]] === 1 && s.said.length === 1, JSON.stringify([s.clicks, s.said]) + ' body was ' + held + ' before the tap, ' + s.hit + ' after');
    await sleep(1000);
    s = await S(page);
    check('6c and the body is closed again', s.hit === 'none', 'hit=' + s.hit);
  } else check('6 (set-up) the star is over a key and over bare frame', false, JSON.stringify(pts));
  check('6d no errors, nothing fetched from another host', errs.length === 0 && far.length === 0, [...errs, ...far].join(' | '));
  await ctx.close();
}

await browser.close();
console.log(failed ? failed + ' check(s) failed' : 'all checks passed' + (useWebkit ? ' (webkit)' : ' (chromium)'));
process.exit(failed ? 1 : 0);
