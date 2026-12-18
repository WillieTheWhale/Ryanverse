// node prototypes/forest-layers/tools/measure.mjs [w h dpr]  -- frame cost on scroll changes
import { chromium } from 'playwright';
const [W, H, DPR] = [+(process.argv[2] || 1440), +(process.argv[3] || 900), +(process.argv[4] || 2)];
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR })).newPage();
const bytes = {}; page.on('response', async r => { if (/\.webp$/.test(r.url())) { try { bytes[r.url()] = (await r.body()).length; } catch {} } });
await page.goto('http://127.0.0.1:4500/prototypes/forest-layers/index.html?measure', { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready && window.__frames > 0, null, { timeout: 30000 });
const res = await page.evaluate(async () => {
  const max = document.documentElement.scrollHeight - innerHeight, draw = [], gaps = [];
  let last = performance.now();
  for (let i = 0; i <= 240; i++) {
    scrollTo(0, max * i / 240);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    draw.push(window.__ms); const now = performance.now(); gaps.push(now - last); last = now;
  }
  const s = a => { a = a.slice().sort((x, y) => x - y); return { median: a[a.length >> 1].toFixed(2), p95: a[Math.floor(a.length * 0.95)].toFixed(2), max: a[a.length - 1].toFixed(2) }; };
  const c = document.getElementById('f');
  return { canvas: c.width + 'x' + c.height, drawPlusFinishMs: s(draw), frameGapMs_2raf: s(gaps), renderer: (() => { const gl = window.__forest.gl; const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() };
});
const sync = await page.evaluate(() => {
  // forced-sync cost: render + 1-pixel readPixels, which waits for the GPU to finish the frame
  const f = window.__forest, gl = f.gl, px = new Uint8Array(4), out = {};
  for (const t of [0.05, 0.42]) {            // 0.42 = mid-transition, both scenes sampled (worst case)
    for (let i = 0; i < 5; i++) { f.dirty = true; f.render(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    const t0 = performance.now(); const N = 60;
    for (let i = 0; i < N; i++) { f.dirty = true; f.render(t + i * 1e-5); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    out['t' + t] = ((performance.now() - t0) / N).toFixed(2) + ' ms';
  }
  return out;
});
console.log('forced-sync frame cost', sync);
const tot = Object.values(bytes).reduce((a, b) => a + b, 0);
console.log(JSON.stringify({ viewport: `${W}x${H}@${DPR}`, ...res, webpFiles: Object.keys(bytes).length, webpBytes: tot }, null, 1));
await browser.close();
