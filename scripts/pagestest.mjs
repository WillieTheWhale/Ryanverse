#!/usr/bin/env node
// Checks the GitHub Pages copy: opens every page in pages-dist/ at laptop and phone size, and a missing address.
//
//   node scripts/pages.mjs --serve 4600                                  (in another terminal)
//   node scripts/pagestest.mjs http://127.0.0.1:4600/Ryanverse
//   node scripts/pagestest.mjs https://williethewhale.github.io/Ryanverse     (the live preview)
//
// A page fails if a script throws, the console shows an error, a file is missing or fails, a picture is broken,
// anything is asked of another site or of an address outside the base path, a link starts at the root, the page
// lacks the copy's data-static mark, or it calls /api/ (the copy has no server).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const origin = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(origin)) { console.error('usage: pagestest.mjs <address of the copy, with its base path>'); process.exit(2); }
const base = new URL(origin + '/').pathname;
const host = new URL(origin).origin;
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pages-dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('pagestest: no pages-dist/ to read the page list from. Run "npm run build" and "npm run pages" first.'); process.exit(2); }
const pages = [];
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && e.name !== '_astro') walk(path.join(dir, e.name), rel + e.name + '/');
    else if (e.name === 'index.html') pages.push(rel);
  }
})(DIST, '');
pages.sort(); pages.push('no-such-page/');

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0, passed = 0;
for (const [size, viewport] of [['laptop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('rp-readme', '1'); } catch {} });
  for (const p of pages) {
    const missing = p === 'no-such-page/';
    const page = await ctx.newPage(); const problems = []; let forest = 0;
    page.on('pageerror', (e) => problems.push('script error: ' + String(e).slice(0, 120)));
    page.on('console', (m) => { if (m.type() === 'error' && !missing) problems.push('console: ' + m.text().slice(0, 140)); });
    page.on('requestfailed', (r) => { if (!/\.(mp3|ogg)$/.test(r.url())) problems.push('failed: ' + r.url().replace(host, '').slice(0, 100)); });
    page.on('response', (r) => {
      const u = new URL(r.url());
      if (u.origin !== host) return void problems.push('asked of another site: ' + r.url().slice(0, 100));
      if (!u.pathname.startsWith(base)) problems.push('outside the base: ' + u.pathname.slice(0, 100));
      else if (/\/api\//.test(u.pathname)) problems.push('called ' + u.pathname.slice(0, 60));
      else if (r.status() >= 400 && !(missing && u.pathname === base + p)) problems.push(r.status() + ' ' + u.pathname.slice(0, 100));
      if (/\/forest\/data\//.test(u.pathname) && r.status() === 200) forest++;
    });
    const res = await page.goto(origin + '/' + p, { waitUntil: 'load' });
    await page.waitForTimeout(p === '' ? 2600 : 1500);
    const info = await page.evaluate(() => ({
      title: document.title,
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.getAttribute('src').slice(0, 80)),
      rootLinks: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')),
      isStatic: document.documentElement.hasAttribute('data-static'),
      portrait: document.querySelector('img.head')?.naturalWidth ?? null,
    }));
    for (const s of info.broken) problems.push('broken picture: ' + s);
    for (const h of info.rootLinks.filter((h) => !(h + '/').startsWith(base)).slice(0, 3)) problems.push('link outside the base: ' + h);
    if (!info.isStatic) problems.push('no data-static mark');
    if (missing ? res.status() !== 404 : res.status() !== 200) problems.push('answered ' + res.status());
    if (missing && !/not found/i.test(info.title)) problems.push('a missing address does not get the missing-page page');
    if (p === '' && !info.portrait) problems.push('the portrait did not load');
    const extra = [forest ? `${forest} forest files` : '', p === '' ? 'portrait loaded' : ''].filter(Boolean).join(', ');
    if (problems.length) { failed++; console.log(`  FAIL ${size} /${p}  ${[...new Set(problems)].slice(0, 6).join(' | ')}`); }
    else { passed++; console.log(`  ok   ${size} /${p}  ${res.status()} "${info.title.slice(0, 44)}"${extra ? '  ' + extra : ''}`); }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
