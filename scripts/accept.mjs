// The acceptance checks a machine can run, against a running production build (PLAN.md section 12).
//
//   npm run prod                                   (builds, then serves http://127.0.0.1:4330)
//   node scripts/accept.mjs http://127.0.0.1:4330 [--external] [--only crawl,budget,speed,frames]
//
//   crawl    every page reached from / and /heaven/: answers 200, no script errors, no failed or missing files,
//            nothing fetched from another site, every picture and link target exists
//   budget   script before the forest, and the forest itself, at a laptop and a phone size
//   speed    when the main text shows on a throttled phone (4x slower processor, slow 4G), and that nothing covers it
//   frames   how fast the forest draws while the page scrolls, and whether it kept the live picture or gave the still back
//   --external also asks every outside address for an answer (a refusal to robots is reported, not failed)
//
// One line per check, a count at the end, exit code 1 if anything failed.
import { chromium } from 'playwright';
import { gzipSync } from 'node:zlib';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) || '').replace(/\/$/, '');
if (!base) { console.error('usage: accept.mjs <base url> [--external] [--only crawl,budget,speed,frames]'); process.exit(2); }
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : ['crawl', 'budget', 'speed', 'frames'];
const origin = new URL(base).origin;
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}${extra ? '  (' + extra + ')' : ''}`); } else { fail++; console.log(`  FAIL ${name}${extra ? '  -> ' + extra : ''}`); } };
const note = (text) => console.log(`  note ${text}`);
const kb = (n) => (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Headless Chromium draws WebGL in software unless it is told to use the graphics chip. The forest checks need the chip.
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-features=HardwareMediaKeyHandling,MediaSessionService'] });
const LAPTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' };

/* ------------------------------------------------------------------ crawl */
const fronts = new Set(['/']);
if (only.includes('crawl')) {
  console.log('\nevery page, every link');
  const ctx = await browser.newContext(LAPTOP);
  const queue = ['/', '/heaven/'], seen = new Set(queue), files = new Map(), outside = new Map(), problems = [];
  let pages = 0;
  while (queue.length) {
    const path = queue.shift();
    const page = await ctx.newPage();
    const here = [];
    page.on('pageerror', (e) => here.push(`script error: ${e.message.slice(0, 140)}`));
    page.on('console', (m) => { if (m.type() === 'error') here.push(`console: ${m.text().slice(0, 140)}`); });
    page.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText || '')) here.push(`failed: ${r.url().replace(origin, '')} ${r.failure()?.errorText}`); });
    page.on('response', (r) => { if (r.status() >= 400 && r.url() !== base + path) here.push(`${r.status()}: ${r.url().replace(origin, '')}`); });
    page.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.origin !== origin) here.push(`fetched from another site: ${r.url().slice(0, 120)}`); });
    const res = await page.goto(base + path, { waitUntil: 'load' });
    await page.waitForTimeout(1800);
    if (res.status() !== 200) here.push(`answers ${res.status()}`);
    const found = await page.evaluate(() => ({
      links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
      files: [...document.querySelectorAll('img[src], source[src], audio[src], video[src], link[rel~="icon"][href], link[rel="alternate"][href]')].map((e) => e.src || e.href)
        .concat([...document.querySelectorAll('img[srcset], source[srcset]')].flatMap((e) => e.srcset.split(',').map((s) => new URL(s.trim().split(/\s+/)[0], location.href).href))),
      front: !location.pathname.startsWith('/heaven') && !!document.getElementById('sheet'),
    }));
    if (found.front) fronts.add(path);
    for (const href of found.links) {
      const u = new URL(href);
      if (!/^https?:$/.test(u.protocol)) continue;
      if (u.origin !== origin) { if (!outside.has(u.href)) outside.set(u.href, path); continue; }
      if (/^\/(keystatic|api)(\/|$)/.test(u.pathname)) continue;
      if (/\.[a-z0-9]{2,5}$/i.test(u.pathname)) { if (!files.has(u.pathname)) files.set(u.pathname, path); continue; }
      if (!seen.has(u.pathname)) { seen.add(u.pathname); queue.push(u.pathname); }
    }
    for (const f of found.files) { const u = new URL(f); if (u.origin === origin && !files.has(u.pathname)) files.set(u.pathname, path); }
    if (here.length) problems.push(`${path}: ${[...new Set(here)].join(' | ')}`);
    pages++;
    await page.close();
  }
  ok(problems.length === 0, `${pages} pages open clean: 200, no script errors, no failed or missing files, nothing from another site`, problems.length ? '\n         ' + problems.join('\n         ') : [...seen].join(' '));
  const missing = [];
  for (const [file, from] of files) { const r = await ctx.request.get(base + file, { maxRedirects: 0 }).catch(() => null); if (!r || r.status() !== 200) missing.push(`${file} (on ${from}): ${r ? r.status() : 'no answer'}`); }
  ok(missing.length === 0, `${files.size} pictures, sounds and files the pages point at all exist`, missing.join(' | '));
  // a missing page gets the not-found page with a 404, at both ends of the site
  for (const p of ['/no-such-page/', '/heaven/posts/no-such-post/']) {
    const r = await ctx.request.get(base + p);
    ok(r.status() === 404 && /<html/i.test(await r.text()), `${p} answers 404 with a page`, String(r.status()));
  }
  note(`${outside.size} addresses on other sites are linked (not opened unless --external)`);
  if (args.includes('--external')) {
    const bad = [], shut = [];
    for (const [url, from] of outside) {
      try {
        const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (link check)' }, signal: AbortSignal.timeout(20000) });
        if ([401, 403, 429, 999].includes(r.status)) shut.push(`${url} ${r.status}`);
        else if (r.status >= 400) bad.push(`${url} (on ${from}): ${r.status}`);
      } catch (e) { shut.push(`${url} ${e.name}`); }
    }
    ok(bad.length === 0, `no outside link is dead (${outside.size - shut.length} answered)`, bad.join(' | '));
    if (shut.length) note(`${shut.length} outside addresses refuse or time out for a script and need a look by hand:\n         ${shut.join('\n         ')}`);
  }
  await ctx.close();
}
if (!only.includes('crawl')) {      // no crawl this time: take the front pages from the home page's menu
  const ctx = await browser.newContext(LAPTOP), page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  for (const p of await page.evaluate(() => [...document.querySelectorAll('nav a[href^="/"], footer a[href^="/"]')].map((a) => new URL(a.href).pathname))) if (!/^\/heaven|\.[a-z0-9]+$/i.test(p)) fronts.add(p);
  await ctx.close();
}
const FRONT = [...fronts].sort();

/** Opens a page and records every response with its size, as sent and as a host would compress it. */
async function load(opts, path, { throttle = false, settle = 6000 } = {}) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (throttle) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const got = [];
  page.on('response', async (r) => {
    const url = r.url().replace(origin, ''); if (!url.startsWith('/')) return;
    const at = Date.now();
    let raw = 0, packed = 0;
    try { const b = await r.body(); raw = b.length; packed = /\.(js|css|html|json|svg|txt)(\?|$)/.test(url) || url.endsWith('/') ? gzipSync(b).length : b.length; } catch { /* a redirect, or the page went away */ }
    got.push({ url, raw, packed, at, type: r.request().resourceType() });
  });
  await page.addInitScript(() => {
    window.__paint = {};
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__paint.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__paint.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  const t0 = Date.now();
  await page.goto(base + path, { waitUntil: 'load', timeout: 90000 });
  const state = async () => page.evaluate(() => ({ live: document.documentElement.classList.contains('live'), stays: document.documentElement.classList.contains('stays') }));
  const until = Date.now() + (throttle ? 45000 : 20000);
  while (Date.now() < until) { const s = await state(); if (s.live || s.stays) break; await wait(250); }
  await wait(settle);
  return { ctx, page, cdp, got, t0, state: await state() };
}

/* ------------------------------------------------------------------ budgets */
if (only.includes('budget')) {
  console.log('\nsize budgets (as a host that compresses text would send them; the plain size is in brackets)');
  for (const [label, opts, limit] of [['laptop', LAPTOP, 8], ['phone', PHONE, 3]]) {
    let worstScript = 0, worstForest = 0, lines = [];
    for (const path of FRONT) {
      const { ctx, page, got, state } = await load(opts, path);
      // walk down the page and back, so that everything a page loads late (the figures' scripts) is counted too
      await page.evaluate(async () => { const end = document.documentElement.scrollHeight - innerHeight; for (let y = 0; y <= end; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 350)); } scrollTo(0, 0); });
      await wait(1500);
      // the forest is its pictures and data under /forest/ and its one script (boot, which holds the 3D library);
      // every other script the page loads, early or late, counts as "script before the forest"
      const isForest = (g) => /^\/forest\//.test(g.url) || /^\/_astro\/boot\./.test(g.url);
      const before = got.filter((g) => g.type === 'script' && !isForest(g));
      const script = before.reduce((n, g) => n + g.packed, 0), scriptRaw = before.reduce((n, g) => n + g.raw, 0);
      const inline = await page.evaluate(() => [...document.querySelectorAll('script:not([src]):not([type="application/ld+json"])')].reduce((n, s) => n + s.textContent.length, 0));
      const forest = got.filter(isForest), fBytes = forest.reduce((n, g) => n + g.packed, 0), fRaw = forest.reduce((n, g) => n + g.raw, 0);
      const all = got.reduce((n, g) => n + g.packed, 0);
      worstScript = Math.max(worstScript, script + inline); worstForest = Math.max(worstForest, fBytes);
      lines.push(`${path.padEnd(12)} script ${kb(script + inline)} [${kb(scriptRaw + inline)}] in ${before.length} files  forest ${mb(fBytes)} [${mb(fRaw)}] in ${forest.length} files  page in all ${mb(all)}  ${state.live ? 'live' : state.stays ? 'still' : 'undecided'}`);
      await ctx.close();
    }
    console.log(lines.map((l) => `       ${label}  ${l}`).join('\n'));
    ok(worstScript < 50 * 1024, `${label}: script before the forest is under 50 KB on every page`, `largest ${kb(worstScript)}`);
    ok(worstForest < limit * 1048576, `${label}: the forest is under ${limit} MB on every page`, `largest ${mb(worstForest)}`);
  }
}

/* ------------------------------------------------------------------ speed */
if (only.includes('speed')) {
  console.log('\nmain text on a throttled phone (processor 4x slower, 1.6 Mbit/s down, 150 ms delay)');
  let worst = 0;
  const posts = await (await browser.newContext()).request.get(base + '/heaven/').then((r) => r.text()).then((t) => [...new Set([...t.matchAll(/href="(\/heaven\/posts\/[^"]+)"/g)].map((m) => m[1]))].slice(0, 1));
  for (const path of [...FRONT, '/heaven/', ...posts]) {
    const { ctx, page } = await load(PHONE, path, { throttle: true, settle: 500 });
    const m = await page.evaluate(() => {
      const main = document.querySelector('#sheet h1, #sheet p, main h1, main p, #screen h2, #screen p');
      const r = main?.getBoundingClientRect();
      const top = main && r.width ? document.elementFromPoint(r.left + Math.min(r.width, innerWidth - r.left) / 2, Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1)) : null;
      return { fcp: window.__paint.fcp, lcp: window.__paint.lcp, text: main?.textContent.trim().slice(0, 30), covered: !!main && !!top && !(main === top || main.contains(top) || top.contains(main)), by: top && top !== main ? (top.id || top.className || top.tagName) : '' };
    });
    worst = Math.max(worst, m.fcp ?? 99999);
    ok(m.fcp !== undefined && m.fcp < 2000 && !m.covered, `${path}: text shows in ${(m.fcp / 1000).toFixed(2)} s and nothing covers it`, `largest paint at ${((m.lcp ?? 0) / 1000).toFixed(2)} s${m.covered ? ', covered by ' + m.by : ''}`);
    await ctx.close();
  }
  note(`slowest first text: ${(worst / 1000).toFixed(2)} s. This is an emulated phone on this machine, not a real one.`);
}

/* ------------------------------------------------------------------ frames */
if (only.includes('frames')) {
  console.log('\nthe forest while the page scrolls');
  for (const [label, opts, want, cpu] of [['laptop', LAPTOP, 60, 1], ['phone size, processor 4x slower', PHONE, 30, 4]]) {
    const { ctx, page, cdp, state } = await load(opts, '/research/', { settle: 1500 });
    const gl = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return c ? (e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown') : 'no WebGL2'; });
    if (!state.live) { ok(state.stays, `${label}: the forest did not start, and the still picture stands in`, gl); await ctx.close(); continue; }
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const m = await page.evaluate(async () => {
      const gaps = []; let last = 0, run = true;
      const tick = (now) => { if (last) gaps.push(now - last); last = now; if (run) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      const end = document.documentElement.scrollHeight - innerHeight, t0 = performance.now(), ms = 6000;
      await new Promise((done) => { const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); scrollTo(0, end * (k < 0.5 ? k * 2 : (1 - k) * 2)); if (k < 1) requestAnimationFrame(step); else done(); }; step(); });
      run = false;
      gaps.sort((a, b) => a - b);
      const at = (q) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * q))];
      return { frames: gaps.length, median: 1000 / at(0.5), slowest5: 1000 / at(0.95), live: document.documentElement.classList.contains('live'), stays: document.documentElement.classList.contains('stays') };
    });
    ok((m.live && m.median >= want * 0.92) || m.stays, `${label}: ${m.live ? `stays live at ${m.median.toFixed(0)} frames a second` : 'gave the still picture back'}`,
      `wanted ${want}; slowest 5% of frames ${m.slowest5.toFixed(0)}/s; drawn by ${gl}`);
    await ctx.close();
  }
  note('frame rates are from this machine. A real phone was not tested.');
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
