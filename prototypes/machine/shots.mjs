#!/usr/bin/env node
// Screenshots and measurements for the machine prototype (needs the repo's playwright; the static server on :4500).
//   source scripts/env.sh && node prototypes/machine/shots.mjs [name ...] [--out dir] [--url base] [--plain] [--css file]
// With no names it takes every shot below. A name of the form 900x520 (desktop) or 844x390m (phone) takes that
// size even if it is not in the list. For each shot it prints: zoom, frame size, characters per line in the post
// (full lines only), whether the page scrolls, and which controls are outside the window (`cropped`) or cannot
// be reached even by scrolling (`unreachable`).
//
// index.html is frozen and does not link polish.css. So this script first writes index-polish.html: the same
// file with one more line (the polish.css link, after the other style sheets), and takes the shots from it.
// --plain takes them from index.html as it is. --css adds the rules in a file to the page (to try something out).
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = n => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const OUT = opt('out', path.join(here, 'shots'));
const PLAIN = flag('plain');
const CSS = opt('css', null);
const extraCss = CSS ? fs.readFileSync(CSS, 'utf8') : '';

function writePolished() {
  const src = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
  const anchor = '<link rel="stylesheet" href="handheld.css">';
  if (!src.includes(anchor)) throw new Error('index.html: the handheld.css link was not found');
  const out = src.replace(anchor, anchor + '\n<link rel="stylesheet" href="polish.css">');
  fs.writeFileSync(path.join(here, 'index-polish.html'), out);
}
if (!PLAIN) writePolished();
const URL0 = opt('url', 'http://127.0.0.1:4500/prototypes/machine/' + (PLAIN ? 'index.html' : 'index-polish.html'));

const SHOTS = [
  { name: 'machine-1024x768', w: 1024, h: 768 },
  { name: 'machine-1440x900', w: 1440, h: 900 },
  { name: 'machine-2560x1440', w: 2560, h: 1440 },
  { name: 'machine-390x844', w: 390, h: 844, mobile: true },
  { name: 'machine-1280x720', w: 1280, h: 720 },
  { name: 'machine-1920x1080', w: 1920, h: 1080 },
  { name: 'machine-3440x1440', w: 3440, h: 1440 },
  { name: 'machine-1440x600', w: 1440, h: 600 },
  { name: 'machine-360x740', w: 360, h: 740, mobile: true },
  { name: 'machine-430x932', w: 430, h: 932, mobile: true },
  { name: 'hover', w: 1440, h: 900, hover: '.key.k4' },
  { name: 'focus', w: 1440, h: 900, keys: ['Tab', 'Tab', 'Tab'] },
  { name: 'pressed', w: 1440, h: 900, press: '.key.k4' },
  { name: 'pressed-enter', w: 1440, h: 900, press: '.enter' },
  { name: 'pressed-exit', w: 1440, h: 900, press: '.exit' },
  { name: 'window-open', w: 1440, h: 900, query: '?win' },
  { name: 'low-road', w: 1440, h: 900, query: '?lr' },
  { name: 'scrolled', w: 1440, h: 900, scroll: 620 },
  { name: 'handheld-menu', w: 390, h: 844, mobile: true, query: '?menu' },
  { name: 'handheld-scrolled', w: 390, h: 844, mobile: true, scroll: 700 },
  { name: 'handheld-pressed', w: 390, h: 844, mobile: true, press: '.hk2' },
  // the handheld in a narrow desktop window, with a mouse and a keyboard
  { name: 'handheld-hover', w: 700, h: 800, hover: '.hk3' },
  { name: 'handheld-focus', w: 700, h: 800, focus: '.hk-exit' },
  // small windows: the frame squeezes its stretch zones first, then the page scrolls (polish.css)
  { name: 'machine-900x520', w: 900, h: 520 },
  { name: 'machine-900x400', w: 900, h: 400 },
  { name: 'machine-900x400-bottom', w: 900, h: 400, pageScroll: 1e5 },
  { name: 'handheld-844x390', w: 844, h: 390, mobile: true },
  { name: 'handheld-844x390-bottom', w: 844, h: 390, mobile: true, pageScroll: 1e5 },
];

const MEASURE = () => {
  const lines = [];
  for (const p of document.querySelectorAll('.post > p:not(.stamp):not(.end)')) {
    const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), r = document.createRange(), rows = new Map();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      for (let i = 0; i < n.data.length; i++) {
        r.setStart(n, i); r.setEnd(n, i + 1);
        const b = r.getClientRects()[0]; if (!b) continue;
        const k = Math.round(b.top); rows.set(k, (rows.get(k) || 0) + 1);
      }
    }
    const c = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
    c.pop();                                   // the last line of a paragraph is short by nature
    lines.push(...c);
  }
  lines.sort((a, b) => a - b);
  const de = document.documentElement, vw = de.clientWidth, vh = innerHeight, off = [], lost = [];
  const sw = Math.max(de.scrollWidth, vw), sh = Math.max(de.scrollHeight, vh);
  for (const el of document.querySelectorAll('.machine a, .machine button, .machine .counter, .machine .status, .machine .screen, .machine .bay, .machine .conn')) {
    if (el.closest('.screen') && !el.matches('.screen')) continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const name = String(el.className || el.tagName).split(' ').slice(0, 2).join('.');
    if (b.left < -0.5 || b.top < -0.5 || b.right > vw + 0.5 || b.bottom > vh + 0.5) off.push(name);
    const x0 = b.left + scrollX, y0 = b.top + scrollY;
    if (x0 < -0.5 || y0 < -0.5 || x0 + b.width > sw + 0.5 || y0 + b.height > sh + 0.5) lost.push(name);
  }
  const m = document.getElementById('machine'), mb = m.getBoundingClientRect(), sc = document.getElementById('screen');
  const cs = getComputedStyle(sc), sb = sc.getBoundingClientRect();
  return {
    zoom: +(+getComputedStyle(m).zoom).toFixed(3),
    frame: [Math.round(mb.width), Math.round(mb.height)],
    screen: [Math.round(sb.width), Math.round(sb.height)],
    font: +(parseFloat(cs.fontSize) * (+getComputedStyle(m).zoom)).toFixed(2),
    chars: lines.length ? { min: lines[0], median: lines[lines.length >> 1], max: lines[lines.length - 1], n: lines.length } : null,
    pageScrolls: de.scrollWidth > vw + 1 ? 'x' : de.scrollHeight > vh + 1 ? 'y' : false,
    cropped: off,
    unreachable: lost,
  };
};

const want = args.filter(a => !a.startsWith('--'));
const list = SHOTS.filter(s => !want.length || want.includes(s.name));
for (const a of want) {
  const m = /^(\d+)x(\d+)(m?)$/.exec(a);
  if (m) list.push({ name: (m[3] ? 'handheld-' : 'machine-') + m[1] + 'x' + m[2], w: +m[1], h: +m[2], mobile: !!m[3] });
}
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const s of list) {
  const ctx = await browser.newContext({
    viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr || (s.mobile ? 2 : 1), isMobile: !!s.mobile, hasTouch: !!s.mobile,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errs.push('failed: ' + r.url()));
  await page.goto(URL0 + (s.query || ''), { waitUntil: 'load' });
  if (extraCss) await page.addStyleTag({ content: extraCss });
  await page.evaluate(() => document.fonts.ready);
  if (!s.mobile && !s.query) await page.mouse.move(Math.round(s.w * 0.07), Math.round(s.h * 0.1));   // bends the grid a little
  if (s.scroll) await page.evaluate(y => { const e = document.getElementById('screen'); e.style.scrollBehavior = 'auto'; e.scrollTop = y; }, s.scroll);
  if (s.pageScroll) await page.evaluate(y => scrollTo(0, y), s.pageScroll);
  if (s.hover) await page.hover(s.hover);
  for (const k of s.keys || []) await page.keyboard.press(k);
  if (s.focus) {                                // Tab until that control has the keyboard focus
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(sel => !!document.activeElement && document.activeElement.matches(sel), s.focus)) break;
    }
  }
  if (s.press) {                                // hold the mouse button down on a control: its :active state
    const b = await page.locator(s.press).boundingBox();
    await page.mouse.move(b.x + b.width * 0.6, b.y + b.height / 2);
    await page.mouse.down();
  }
  await page.waitForTimeout(1300);
  const info = await page.evaluate(MEASURE);
  await page.screenshot({ path: path.join(OUT, s.name + '.png') });
  if (s.press) { await page.mouse.move(2, 2); await page.mouse.up(); }
  console.log(s.name.padEnd(24), JSON.stringify(info), errs.length ? '\n   ' + errs.join('\n   ') : '');
  await ctx.close();
}
await browser.close();
