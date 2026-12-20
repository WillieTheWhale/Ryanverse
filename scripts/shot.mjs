#!/usr/bin/env node
// Screenshot helper used by everyone on this project.
//   node scripts/shot.mjs <url> <out.png> [--w 1440] [--h 900] [--dpr 1] [--full] [--wait 800]
//        [--scroll 0.5] [--scrollpx 1200] [--webkit] [--reduced] [--eval "js"] [--sel "css"] [--mobile] [--quiet] [--nojs]
// --scroll is a fraction of the scrollable height. Console errors are printed to stderr.
import { chromium, webkit } from 'playwright';

const a = process.argv.slice(2);
const url = a[0], out = a[1];
if (!url || !out) { console.error('usage: shot.mjs <url> <out.png> [flags]'); process.exit(2); }
const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : (a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true); };
const W = +flag('w', 1440), H = +flag('h', 900), dpr = +flag('dpr', 1), wait = +flag('wait', 800);
const useWebkit = !!flag('webkit', false);
const browser = useWebkit
  ? await webkit.launch()
  : await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const ctx = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: dpr,
  reducedMotion: flag('reduced', false) ? 'reduce' : 'no-preference',
  isMobile: !!flag('mobile', false) && !useWebkit, hasTouch: !!flag('mobile', false),
  javaScriptEnabled: !flag('nojs', false),
});
const page = await ctx.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
page.on('requestfailed', r => errs.push('failed: ' + r.url() + ' ' + (r.failure()?.errorText || '')));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
const sel = flag('sel', null); if (sel) await page.waitForSelector(sel, { timeout: 30000 });
const sc = flag('scroll', null), scpx = flag('scrollpx', null);
if (sc !== null) await page.evaluate(f => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), +sc);
if (scpx !== null) await page.evaluate(y => window.scrollTo(0, y), +scpx);
const ev = flag('eval', null); if (ev) await page.evaluate(ev);
await page.waitForTimeout(wait);
await page.screenshot({ path: out, fullPage: !!flag('full', false) });
if (errs.length && !flag('quiet', false)) console.error(errs.slice(0, 20).join('\n'));
console.log(out);
await browser.close();
