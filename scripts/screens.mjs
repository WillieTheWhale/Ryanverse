#!/usr/bin/env node
// Takes the hand-back screenshots: every page at four widths, into screenshots/pages/<width>/.
//
//   node scripts/screens.mjs http://127.0.0.1:4330 [--only 390,1440] [--out screenshots/pages]
//
// Front pages are taken twice where the page is longer than the window: at the top, and at the very end (where the
// forest opens up and a find may stand). Blog pages fill the window, so one picture each.
// The door's light is a sequence of its own: scripts/doorseq.mjs.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) || '').replace(/\/$/, '');
if (!base) { console.error('usage: screens.mjs <base url> [--only 390,1440] [--out dir]'); process.exit(2); }
const flag = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = flag('out', 'screenshots/pages');
const SIZES = [
  { name: '390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: '768', viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: '1440', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: '2560', viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 },
].filter((s) => !flag('only') || flag('only').split(',').includes(s.name));

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
// the pages, as the site itself lists them
let FRONT, BLOG;
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  FRONT = [...new Set(['/', ...await page.evaluate(() => [...document.querySelectorAll('nav a[href^="/"], footer a[href^="/"]')].map((a) => new URL(a.href).pathname).filter((p) => !/^\/heaven|\.[a-z0-9]+$/i.test(p)))]), '/no-such-page/'];
  await page.goto(base + '/heaven/', { waitUntil: 'load' });
  BLOG = [...new Set(['/heaven/', ...await page.evaluate(() => [...document.querySelectorAll('a[href^="/heaven/"]')].map((a) => new URL(a.href).pathname).filter((p) => !/\.[a-z0-9]+$/i.test(p)))])];
  await ctx.close();
}
const nameOf = (p) => (p === '/' ? 'home' : p.replace(/^\/|\/$/g, '').replace(/^heaven$/, 'heaven-home').replace(/^heaven\/posts\//, 'heaven-post-').replace(/\//g, '-').replace('no-such-page', 'not-found'));
const save = async (page, file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await sharp(await page.screenshot({ type: 'png' })).jpeg({ quality: 84, mozjpeg: true }).toFile(file); };

let n = 0;
for (const size of SIZES) {
  const { name, ...opts } = size;
  const ctx = await browser.newContext(opts);
  // the Notepad window that rests on the blog's frame is shown on the blog's first page only
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const p of FRONT) {
    await page.goto(base + p, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.classList.contains('live') || document.documentElement.classList.contains('stays'), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1800);
    await save(page, `${out}/${name}/front-${nameOf(p)}.jpg`); n++;
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    if (end > 80) {
      await page.evaluate(async (end) => { for (let y = 0; y <= end; y += Math.max(200, innerHeight / 2)) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, end); }, end);
      await page.waitForTimeout(2600);
      await save(page, `${out}/${name}/front-${nameOf(p)}-end.jpg`); n++;
    }
  }
  for (const p of BLOG) {
    if (p !== '/heaven/') await page.evaluate(() => { try { sessionStorage.setItem('rp-readme', '1'); } catch {} }).catch(() => {});
    await page.goto(base + p, { waitUntil: 'load' });
    await page.waitForTimeout(2200);
    await save(page, `${out}/${name}/blog-${nameOf(p)}.jpg`); n++;
    if (p === '/heaven/') {                                   // and once more with the window put away
      await page.evaluate(() => { try { sessionStorage.setItem('rp-readme', '1'); } catch {} });
      await page.goto(base + p, { waitUntil: 'load' });
      await page.waitForTimeout(2200);
      await save(page, `${out}/${name}/blog-heaven-home-window-closed.jpg`); n++;
    }
  }
  if (errors.length) console.log(`${name}: script errors: ${[...new Set(errors)].slice(0, 4).join(' | ')}`);
  console.log(`${name}: done`);
  await ctx.close();
}
await browser.close();
console.log(`${n} pictures in ${out}`);
