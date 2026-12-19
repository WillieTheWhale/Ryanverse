#!/usr/bin/env node
// What the star costs a frame. Two measures over the same stretch of time on /dev/star/:
//   1. the time spent inside its requestAnimationFrame callback (the test page wraps rAF and times every call);
//   2. Chromium's own totals (script, style, layout, all main-thread tasks) for the page with the star and
//      for the same page without it (?nostar=1), so the difference is everything the star causes.
//   node prototypes/star/cost.mjs [seconds=15] [--w 1440 --h 900] [--url http://127.0.0.1:4321/dev/star/]
import { chromium } from 'playwright';

const a = process.argv.slice(2);
const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const secs = +(a[0] && !a[0].startsWith('--') ? a[0] : 15);
const W = +flag('w', 1440), H = +flag('h', 900), BASE = flag('url', 'http://127.0.0.1:4321/dev/star/');
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function run(query, tries = 3) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(BASE + '?' + query, { waitUntil: 'load' });
  await page.waitForTimeout(1500);                                     // let it load and settle
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await page.evaluate(() => { window.__mark = 1; if (window.__star) window.__star.resetCost(); });
  const m0 = await read(), t0 = Date.now();
  await page.waitForTimeout(secs * 1000);
  const m1 = await read(), dt = (Date.now() - t0) / 1000;
  const raf = await page.evaluate(() => (window.__star ? window.__star.cost() : null));
  const same = await page.evaluate(() => window.__mark === 1);       // the dev server reloads the page when a file changes
  await page.close();
  if (!same) { if (tries > 1) return run(query, tries - 1); throw new Error('the page kept reloading under the measurement'); }
  const per = (k) => +(((m1[k] - m0[k]) * 1000) / dt).toFixed(2);       // ms of work per second of wall time
  return { seconds: +dt.toFixed(1), raf, msPerSecond: { script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration'), allTasks: per('TaskDuration') } };
}

const withStar = await run('fresh=1');
const without = await run('fresh=1&nostar=1');
await browser.close();
const d = (k) => +(withStar.msPerSecond[k] - without.msPerSecond[k]).toFixed(2);
console.log(JSON.stringify({
  viewport: W + 'x' + H,
  withStar, without,
  starAdds_msPerSecond: { script: d('script'), style: d('style'), layout: d('layout'), allTasks: d('allTasks') },
  starAdds_msPerFrameAt60: +(d('allTasks') / 60).toFixed(4),
}, null, 1));
