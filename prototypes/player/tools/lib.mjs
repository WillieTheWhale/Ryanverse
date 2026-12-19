// Shared by shots.mjs and check.mjs: one browser, a page that records what it asked the network for,
// and counters for every attempt to make sound (so "nothing plays before a press" is measured, not assumed).
//
// The site's dev server reloads every open page whenever any file in the repo is written (its own
// screenshots included). A reload in the middle of a check looks like a broken player, so the page's
// live-reload socket is held shut here; the page still loads everything else from the dev server.
import { chromium, webkit } from 'playwright';

export const SITE = process.env.SITE || 'http://127.0.0.1:4321';
export const PAGE = `${SITE}/dev/player/`;

// Headless Chromium is silent (Playwright starts it with --mute-audio), but it still tells macOS that it is
// the app now playing, so the Mac's media keys and anything else that sends "pause" to the app now playing
// reach the test browser: a check was seen paused that way, by nobody on the page. HardwareMediaKeyHandling
// off keeps the test browser out of that. A second --disable-features replaces Playwright's own, so its list
// is repeated here.
const FEATURES_OFF = ['HardwareMediaKeyHandling', 'AvoidUnnecessaryBeforeUnloadCheckSync', 'DestroyProfileOnBrowserClose', 'HttpsUpgrades', 'HttpsFirstBalancedModeAutoEnable',
  'LensOverlay', 'MediaRouter', 'PaintHolding', 'SuppressFullscreenFromUnfocusedView', 'ThirdPartyStoragePartitioning', 'AvoidCorsURLLoaderRestartOnRedirect',
  'OptimizationHints', 'NetworkTimeServiceQuerying', 'AimEnabled', 'PreconnectToSearch'];

export async function open({ width = 1280, height = 900, dpr = 1, reduced = false, js = true, url = PAGE, browserName = 'chromium' } = {}) {
  const browser = browserName === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--disable-features=${FEATURES_OFF.join(',')}`] });
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: dpr, javaScriptEnabled: js,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await ctx.routeWebSocket(/.*/, () => { /* the dev server's reload socket: opened, never answered */ });
  // counts calls that could make sound, from before any page script runs
  await ctx.addInitScript(() => {
    const n = (window.__sound = { play: 0, contexts: 0, starts: 0, log: [] });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { n.play++; n.log.push(`play ${performance.now() | 0}`); return play.apply(this, arguments); };
    for (const name of ['AudioContext', 'webkitAudioContext']) {
      const Real = window[name];
      if (!Real) continue;
      window[name] = class extends Real { constructor(...a) { super(...a); n.contexts++; n.log.push(`context ${performance.now() | 0}`); } };
    }
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function () { n.starts++; n.log.push(`start ${performance.now() | 0} ${(this.buffer?.duration ?? 0).toFixed(2)}`); return start.apply(this, arguments); };
    // a diary of the audio element, for when a check fails: what happened to it and who asked
    const diary = (window.__diary = []);
    const pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
      diary.push(`${performance.now() | 0} pause() by ${(new Error().stack || '').split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+/, '(').replace(/\?[^:)]*/, '')).join(' < ')}`);
      return pause.apply(this, arguments);
    };
    for (const type of ['play', 'playing', 'pause', 'waiting', 'stalled', 'emptied', 'error', 'ended', 'seeked']) {
      document.addEventListener(type, (e) => diary.push(`${performance.now() | 0} ${type} t=${(e.target.currentTime ?? 0).toFixed(2)}`), true);
    }
    for (const type of ['keydown', 'click']) {
      document.addEventListener(type, (e) => diary.push(`${performance.now() | 0} ${type} ${e.key || ''} on ${e.target?.getAttribute?.('aria-label') || e.target?.id || e.target?.tagName}${e.isTrusted ? '' : ' (untrusted)'}`), true);
    }
    document.addEventListener('visibilitychange', () => diary.push(`${performance.now() | 0} visibility ${document.visibilityState}`));
  });
  const page = await ctx.newPage();
  const requests = [], errors = [], counts = { loads: 0 };
  page.on('request', (r) => requests.push({ url: r.url(), type: r.resourceType(), at: Date.now() }));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText || ''; if (!/ERR_ABORTED|cancelled|Load cannot follow/i.test(why)) errors.push(`failed: ${r.url()} ${why}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  page.on('load', () => counts.loads++);
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(400);
  return { browser, ctx, page, requests, errors, counts };
}

/** Requests that left this site. */
export const foreign = (requests) => requests.filter((r) => /^(https?|wss?):/.test(r.url) && new URL(r.url).host !== new URL(SITE).host);
/** What the player's one audio element is doing. */
export const audioState = (page) => page.evaluate(() => {
  const a = document.getElementById('rp-audio');
  return a ? { paused: a.paused, t: +a.currentTime.toFixed(2), src: a.getAttribute('src'), ready: a.readyState, vol: a.volume, dur: +(+a.duration || 0).toFixed(1) } : null;
});
export const state = (page, which = 'bay') => page.evaluate((w) => document.querySelector(`[data-player="${w}"]`)?.dataset.state, which);
/** Calls that could have made sound since the document loaded. */
export const noise = (page) => page.evaluate(() => ({ play: window.__sound.play, contexts: window.__sound.contexts, starts: window.__sound.starts }));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The audio element's diary (see the init script above) and what the player said. */
export const diary = (page) => page.evaluate(() => ({ diary: window.__diary.slice(-60), said: (window.__said || []).slice(-12) })).catch(() => null);
/** Waits until an async test is true; polls from here, because the page cannot wait on a promise for us. */
export async function until(test, ms = 20000, every = 150) {
  const t0 = Date.now();
  for (;;) {
    const v = await test();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`timed out after ${ms} ms waiting for ${test.toString().slice(0, 120)}`);
    await sleep(every);
  }
}

/** What Winamp says it is doing (winamp.ts winampStatus), on the test page. */
export const ampState = (page) => page.evaluate(async () => (await window.__winamp()).winampStatus());

/** Picks a skin from Winamp's own menu, with the mouse, the way a visitor would. */
export async function pickSkin(page, name) {
  const main = await page.locator('#webamp #main-window').boundingBox();
  await page.mouse.click(main.x + 120, main.y + 8, { button: 'right' });
  await page.waitForTimeout(300);
  const skins = page.locator('#webamp-context-menu ul.context-menu > li.parent').filter({ hasText: /Skins$/ }).first();
  const row = await skins.boundingBox();
  const y = row.y + row.height / 2;
  await page.mouse.move(row.x + 20, y);
  await page.waitForTimeout(250);
  const item = await skins.locator('> ul > li', { hasText: name }).boundingBox();
  // along the Skins row into the submenu, then down to the item: the submenu stays open
  await page.mouse.move(item.x + 30, y, { steps: 5 });
  await page.mouse.move(item.x + 30, item.y + item.height / 2, { steps: 5 });
  await page.waitForTimeout(150);
  await page.mouse.click(item.x + 30, item.y + item.height / 2);
  await page.waitForTimeout(1500);
}
