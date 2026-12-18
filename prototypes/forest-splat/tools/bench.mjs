// node prototypes/forest-splat/tools/bench.mjs <url> [w h]  -> scene bytes transferred, load time, per-scroll-step frame times
import { chromium } from 'playwright';
const [url, W = 1440, H = 900] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: +W, height: +H } })).newPage();
let bytes = 0; const files = [];
p.on('response', async r => { if (/\.sog$/.test(r.url())) { const body = await r.body().catch(() => null); const n = body ? body.length : 0; bytes += n; files.push([r.url().split('/').pop(), n]); } });
const t0 = Date.now();
await p.goto(url); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
const load = Date.now() - t0; await p.waitForTimeout(2000);
const res = await p.evaluate(() => window.__bench(120));
// real scroll path too: scroll in steps, read the ms of the render each step triggers
const scroll = await p.evaluate(async () => {
  const max = document.documentElement.scrollHeight - innerHeight, ms = [];
  for (let i = 0; i <= 60; i++) { scrollTo(0, max * i / 60); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); ms.push(parseFloat(window.__ms)); }
  ms.sort((a, b) => a - b); return { median: ms[30], p95: ms[57], max: ms[60] };
});
console.log(JSON.stringify({ url, load_ms: load, scene_bytes: bytes, files, bench: res, scroll }, null, 1));
await b.close();
