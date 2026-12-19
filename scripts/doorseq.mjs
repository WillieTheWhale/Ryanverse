#!/usr/bin/env node
// Records the door: the box at rest, under the pointer, the light, and the blog developing out of white.
//
//   node scripts/doorseq.mjs http://127.0.0.1:4330 [--out screenshots/door]
//
// Writes numbered frames (the file name carries the milliseconds since the click) and one sheet per size.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) || '').replace(/\/$/, '');
if (!base) { console.error('usage: doorseq.mjs <base url> [--out dir]'); process.exit(2); }
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'screenshots/door';
fs.mkdirSync(out, { recursive: true });
const SIZES = [
  { name: 'laptop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const { name, ...opts } of SIZES) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction('window.__setLight !== undefined', null, { timeout: 30000 });
  await page.waitForFunction('window.__forestReady === true', null, { timeout: 60000 }).catch(() => {});
  await page.locator('#door').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  const frames = [];
  const snap = async (label) => { const file = `${out}/${name}-${String(frames.length).padStart(2, '0')}-${label}.jpg`; await sharp(await page.screenshot({ type: 'png', timeout: 1200 })).jpeg({ quality: 82, mozjpeg: true }).toFile(file); frames.push({ file, label }); };   // the short limit: a screenshot begun just as the page changes would otherwise wait half a minute
  await snap('at-rest');
  if (!opts.isMobile) { await page.hover('#door'); await page.waitForTimeout(500); await snap('pointer-on-it'); }
  const t0 = Date.now();
  if (opts.isMobile) await page.tap('#door', { noWaitAfter: true }); else await page.click('#door', { noWaitAfter: true });
  // the light on the front, then the blog developing; a frame as often as the browser gives one
  // (a screenshot asked for while the page is changing waits for the new page, so the clock runs from arrival)
  let arrived = 0;
  while (arrived ? Date.now() - t0 - arrived < 3200 : Date.now() - t0 < 9000) {
    const ms = Date.now() - t0;
    try { await snap(`${String(ms).padStart(4, '0')}ms`); } catch { /* the page is changing: the next frame will do */ }
    if (!arrived && new URL(page.url()).pathname === '/heaven/') arrived = Date.now() - t0;
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1200); await snap('settled');
  // a sheet of up to twelve frames, evenly chosen
  const pick = frames.length <= 12 ? frames : Array.from({ length: 12 }, (_, i) => frames[Math.round(i * (frames.length - 1) / 11)]);
  const cols = opts.isMobile ? 6 : 4, tw = opts.isMobile ? 260 : 480, th = Math.round(tw * opts.viewport.height / opts.viewport.width), gap = 8, rows = Math.ceil(pick.length / cols);
  const tiles = await Promise.all(pick.map(async (f, i) => ({ input: await sharp(f.file).resize(tw, th).toBuffer(), left: gap + (i % cols) * (tw + gap), top: gap + Math.floor(i / cols) * (th + gap) })));
  await sharp({ create: { width: gap + cols * (tw + gap), height: gap + rows * (th + gap), channels: 3, background: '#1c1c1c' } }).composite(tiles).jpeg({ quality: 84 }).toFile(`${out}/sheet-${name}.jpg`);
  console.log(`${name}: ${frames.length} frames, the blog's address after ${arrived} ms, sheet-${name}.jpg`);
  await ctx.close();
}
await browser.close();
