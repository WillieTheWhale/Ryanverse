#!/usr/bin/env node
// Takes the still picture of every place in the forest: what a page shows before, or instead of, the live forest.
// The pictures are taken from the real pages, so the live forest lines up with them when it takes over.
//   node scripts/stills.mjs [base url]        (needs the dev server or a preview running; default http://127.0.0.1:4321)
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
const base = process.argv.find((a) => /^https?:/.test(a)) || 'http://127.0.0.1:4321';
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);   // --only=home,lost
const out = 'public/forest/stills';
fs.mkdirSync(out, { recursive: true });
const PAGES = { home: '/', research: '/research/', medicine: '/medicine/', advocacy: '/advocacy/', urc: '/urc/', writing: '/writing/', cv: '/cv/', lost: '/404/', 'spare-a': '/cv/?place=spare-a', 'spare-b': '/cv/?place=spare-b', 'spare-c': '/cv/?place=spare-c' };
const SIZES = { desk: { width: 1440, height: 900, dpr: 1 }, wide: { width: 2560, height: 1440, dpr: 1 }, narrow: { width: 390, height: 844, dpr: 2 } };
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let total = 0;
for (const [size, v] of Object.entries(SIZES)) {
  const ctx = await b.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, isMobile: size === 'narrow', hasTouch: size === 'narrow' });
  const jobs = Object.entries(PAGES).filter(([place]) => !only.length || only.includes(place));
  const one = async ([place, path]) => {
    const p = await ctx.newPage();
    try {
      await p.goto(base + path + (path.includes('?') ? '&' : '?') + 'still', { waitUntil: 'load' });
      await p.waitForFunction('window.__forestReady === true', null, { timeout: 60000 });
      await p.waitForTimeout(700);
      const png = await p.locator('#world canvas').screenshot();
      const file = `${out}/${place}-${size}.webp`;
      await sharp(png).webp({ quality: size === 'wide' ? 58 : 64, effort: 6, smartSubsample: true }).toFile(file);
      total += fs.statSync(file).size;
    } catch (e) { console.error('FAILED', place, size, String(e).split('\n')[0]); process.exitCode = 1; }
    await p.close();
  };
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(one));
  await ctx.close();
  console.log(size, 'done');
}
// the card that link previews show: the opening picture
await sharp(`${out}/home-desk.webp`).resize(1200, 630, { fit: 'cover', position: 'top' }).jpeg({ quality: 78 }).toFile('public/forest/card.jpg');
console.log(`stills written: ${(total / 1024).toFixed(0)} KB`);
await b.close();
