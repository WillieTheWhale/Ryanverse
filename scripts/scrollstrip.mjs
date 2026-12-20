#!/usr/bin/env node
// A page scrolled from top to bottom, as a row of pictures:  node scripts/scrollstrip.mjs <url> <out-prefix> [--w 1440 --h 900 --n 6 --mobile]
import { chromium } from 'playwright';
const a = process.argv.slice(2); const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const W = +flag('w', 1440), H = +flag('h', 900), N = +flag('n', 6), mobile = a.includes('--mobile');
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const p = await ctx.newPage();
p.on('pageerror', e => console.error('pageerror:', e.message)); p.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
await p.goto(a[0], { waitUntil: 'load' });
await p.waitForFunction('window.__forestReady === true', null, { timeout: 45000 }).catch(() => console.error('forest not ready'));
await p.waitForTimeout(600);
for (let i = 0; i < N; i++) {
  const info = await p.evaluate((f) => { const max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, max * f); return { max, y: scrollY }; }, i / (N - 1));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${a[1]}-${i}.png` });
  if (i === N - 1) console.log(JSON.stringify(info));
}
await b.close();
