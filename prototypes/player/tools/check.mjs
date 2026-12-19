// check.mjs: the player's promises, measured in a real browser against the running dev server.
//   node prototypes/player/tools/check.mjs                      every check, in Chromium
//   node prototypes/player/tools/check.mjs --only keyboard,reload
//   node prototypes/player/tools/check.mjs --browser webkit     the same in WebKit (Safari's engine)
// It presses real keys on /dev/player/ and reads what the audio element, Winamp and the network did.
// It cannot hear: it proves that sound was asked for, started and stopped, not what it sounded like.
// Exit code 1 if any check fails.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, foreign, audioState, state, noise, ampState, pickSkin, diary, until, SITE, PAGE } from './lib.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const only = opt('only')?.split(',');
const browserName = opt('browser') || 'chromium';

const BAY = '[data-player="bay"]', COMPACT = '[data-player="compact"]';
const KEY = (act, root = BAY) => `${root} [data-act="${act}"]`;
const ROW = (i) => `${BAY} .list2 button[data-i="${i}"]`;
// the eight files, in playlist order, read from the player's own list
const FILES = [...readFileSync(resolve(repo, 'src/heaven/player/tracks.ts'), 'utf8').matchAll(/file: at\('([^']+)'\)/g)].map((m) => m[1]);
if (FILES.length !== 8) throw new Error(`expected 8 tracks in tracks.ts, found ${FILES.length}`);
const short = (url) => (url || '').replace(SITE, '');
const mp3s = (requests, since = 0) => requests.filter((r) => r.at >= since && /\/heaven\/audio\/[^/]+\.mp3/.test(r.url)).map((r) => short(r.url));
const sounding = (page, more = 0.3) => page.waitForFunction((m) => { const a = document.getElementById('rp-audio'); return !!a && !a.paused && a.currentTime > m; }, more, { timeout: 20000 });
const said = (page) => page.evaluate(() => window.__said.slice());
const press = async (page, selector, key) => { await page.focus(selector); await page.keyboard.press(key); };

const results = [], everyRequest = [];
/** Runs one check. If the browser was paused from outside the page (see lib.mjs), the check is run again. */
async function check(name, fn) {
  if (only && !only.some((o) => name.includes(o))) return;
  let t, outside = 0;
  for (;;) {
    t = await attempt(name, fn);
    if (!t.fails.length || outside >= 2 || !t.diary?.diary.some((l) => /pause\(\) by MediaSession/.test(l))) break;
    outside++;
  }
  if (outside) t.facts['run again'] = `${outside} time(s): a "pause" from outside the page (the system's media controls) reached the test browser`;
  results.push(t);
  console.log(`${t.fails.length ? 'FAIL' : 'pass'}  ${name}  (${t.seconds} s)`);
  for (const [k, v] of Object.entries(t.facts)) console.log(`        ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  for (const f of t.fails) console.log(`     !! ${f}`);
  if (t.diary) console.log(`        said: ${JSON.stringify(t.diary.said)}\n        diary of the audio element:\n          ${t.diary.diary.join('\n          ')}`);
}
async function attempt(name, fn) {
  const sessions = [];
  const t = {
    name, facts: {}, fails: [],
    note(k, v) { this.facts[k] = v; },
    ok(cond, what, detail) { if (!cond) this.fails.push(detail === undefined ? what : `${what}: ${JSON.stringify(detail)}`); return !!cond; },
  };
  const start = async (o = {}) => { const s = await open({ browserName, ...o }); sessions.push(s); return s; };
  const t0 = Date.now();
  try { await fn(t, start); } catch (err) { t.fails.push(`stopped by an error: ${String(err.message).split('\n')[0]}`); }
  for (const s of sessions) {
    everyRequest.push(...s.requests);
    if (s.errors.length) t.fails.push(`page errors: ${JSON.stringify(s.errors)}`);
    if (t.fails.length) t.diary = await diary(s.page);        // what the audio element went through, for the report
    await s.browser.close();
  }
  t.seconds = +((Date.now() - t0) / 1000).toFixed(1);
  return t;
}

/* ------------------------------------------------------------------ 1 */
await check('nothing plays before a press', async (t, start) => {
  const { page, requests } = await start({ url: `${PAGE}?s=1.2` });
  await page.waitForTimeout(4000);                    // longer than the machine waits before it mounts the player
  await page.hover(KEY('play'));                       // looking is not pressing
  await page.hover(ROW(3));
  await page.waitForTimeout(800);
  const a = await audioState(page), n = await noise(page);
  t.note('audio element', a);
  t.note('calls that could make sound', n);
  t.note('audio files requested', mp3s(requests).length);
  t.note('ui sound, skin or webamp requests', requests.filter((r) => /audio\/ui\/|\.wsz|webamp/.test(r.url)).length);
  t.ok(a && a.paused && a.src === null && a.ready === 0, 'the audio element is idle and has no source', a);
  t.ok(await page.evaluate(() => document.getElementById('rp-audio').preload) === 'none', 'preload is "none"');
  t.ok(n.play === 0 && n.contexts === 0 && n.starts === 0, 'no play(), no AudioContext, no buffer started', n);
  t.ok(mp3s(requests).length === 0, 'no audio file was requested', mp3s(requests));
  t.ok(requests.every((r) => !/audio\/ui\/|\.wsz|webamp/.test(r.url)), 'no ui sound, skin or Webamp was requested');
  t.ok(await state(page) === 'stopped' && await state(page, 'compact') === 'stopped', 'both views say stopped');
});

/* ------------------------------------------------------------------ 2 */
await check('keyboard: play, pause, next, seek, volume', async (t, start) => {
  const { page } = await start({ url: `${PAGE}?s=1.2` });
  const label = () => page.evaluate(() => { const e = document.activeElement; return e?.getAttribute('aria-label') || e?.querySelector?.('.t')?.textContent || e?.tagName; });
  await page.focus(KEY('winamp'));
  const order = [await label()];
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); order.push(await label()); }
  t.note('tab order', order.map((o) => o.replace(/:.*/, '')).join(' > '));
  t.ok(order.join('|') === ['Winamp: the real player, in its own windows', 'Position in the track', 'Previous track', 'Play', 'Pause', 'Stop', 'Next track', 'Volume', 'Shifting Light', 'Back To The Cloud Factory'].join('|'), 'tab order', order);

  await press(page, KEY('play'), 'Enter');
  await sounding(page, 0.5);
  const p1 = await audioState(page); await page.waitForTimeout(1500); const p2 = await audioState(page);
  t.note('Enter on Play', `${short(p2.src)}, time ${p1.t} then ${p2.t} s`);
  t.ok(!p2.paused && p2.t > p1.t + 0.8 && p2.src === `/heaven/audio/${FILES[0]}.mp3`, 'Enter on Play starts track 1 and it runs', [p1, p2]);
  t.ok(await page.getAttribute(KEY('play'), 'aria-pressed') === 'true', 'Play says it is pressed');

  await press(page, KEY('pause'), 'Space');
  await page.waitForTimeout(400);
  const p3 = await audioState(page); await page.waitForTimeout(900); const p4 = await audioState(page);
  t.note('Space on Pause', `paused ${p3.paused}, time ${p3.t} then ${p4.t} s`);
  t.ok(p3.paused && p4.paused && p4.t === p3.t && await state(page) === 'paused', 'Space on Pause stops the sound and it stays stopped', [p3, p4]);
  t.ok(await page.getAttribute(KEY('pause'), 'aria-pressed') === 'true' && await page.getAttribute(KEY('play'), 'aria-pressed') === 'false', 'Pause says it is pressed, Play does not');

  await press(page, KEY('play'), 'Enter');
  await page.waitForTimeout(1300);
  const p5 = await audioState(page);
  t.ok(!p5.paused && p5.t > p3.t && p5.t < p3.t + 3, 'Enter on Play goes on from the same place', [p3.t, p5.t]);

  await press(page, KEY('next'), 'Enter');
  await page.waitForFunction((f) => { const a = document.getElementById('rp-audio'); return a.getAttribute('src') === f && !a.paused && a.currentTime > 0.3; }, `/heaven/audio/${FILES[1]}.mp3`, { timeout: 20000 });
  t.note('Enter on Next', short((await audioState(page)).src));
  t.ok(await page.textContent(`${BAY} .trk .no`) === '02', 'the display says track 02');
  t.ok(await page.evaluate((s) => document.querySelector(s).getAttribute('aria-current'), ROW(1)) === 'true', 'playlist row 2 is the current one');

  const s0 = (await audioState(page)).t;
  await page.focus(`${BAY} .seek`);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(120); }
  await page.waitForTimeout(700);
  const s1 = await audioState(page);
  t.note('3 x ArrowRight on the position slider', `${s0} s to ${s1.t} s`);
  t.ok(s1.t >= s0 + 14.5 && s1.t < s0 + 18 && !s1.paused, 'each ArrowRight seeks 5 s on and the music goes on', [s0, s1.t]);
  await page.keyboard.press('PageUp'); await page.waitForTimeout(600);
  const s2 = await audioState(page);
  t.ok(s2.t >= s1.t + 29 && s2.t < s1.t + 33, 'PageUp seeks 30 s on', [s1.t, s2.t]);
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500);
  const s3 = await audioState(page);
  t.ok(s3.t < s2.t - 3 && s3.t > s2.t - 6, 'ArrowLeft seeks 5 s back', [s2.t, s3.t]);
  await page.keyboard.press('Home'); await page.waitForTimeout(500);
  const s4 = await audioState(page);
  t.note('Home on the position slider', `${s4.t} s; slider says "${await page.getAttribute(`${BAY} .seek`, 'aria-valuetext')}"`);
  t.ok(s4.t < 2 && !s4.paused, 'Home goes back to the start', s4.t);

  await page.focus(`${BAY} .vol input`);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200);
  const v1 = (await audioState(page)).vol;
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
  const v2 = (await audioState(page)).vol;
  t.note('volume slider', `0.8, 2 x ArrowLeft ${v1}, ArrowRight ${v2}; slider says "${await page.getAttribute(`${BAY} .vol input`, 'aria-valuetext')}"`);
  t.ok(Math.abs(v1 - 0.7) < 1e-6 && Math.abs(v2 - 0.75) < 1e-6, 'the arrow keys move the volume 5 at a time', [v1, v2]);

  await press(page, KEY('stop'), 'Enter');
  await page.waitForTimeout(400);
  const st = await audioState(page);
  t.ok(st.paused && st.src === null && await state(page) === 'stopped', 'Enter on Stop stops and lets go of the file', st);

  await press(page, ROW(4), 'Enter');
  await sounding(page);
  t.ok((await audioState(page)).src === `/heaven/audio/${FILES[4]}.mp3`, 'Enter on playlist row 5 plays track 5');

  // the one-row player is the same player
  t.ok(await page.getAttribute(KEY('toggle', COMPACT), 'aria-label') === 'Pause', 'the one-row key reads Pause while it plays');
  await press(page, KEY('toggle', COMPACT), 'Enter');
  await page.waitForTimeout(400);
  t.ok((await audioState(page)).paused && await page.getAttribute(KEY('toggle', COMPACT), 'aria-label') === 'Play' && await state(page) === 'paused', 'Enter on it pauses; both views say paused');
  await press(page, KEY('next', COMPACT), 'Space');
  await page.waitForTimeout(500);
  t.ok(await page.textContent(`${BAY} .trk .no`) === '06' && (await audioState(page)).paused, 'Next while paused cues track 6 and stays silent');
  await press(page, KEY('toggle', COMPACT), 'Space');
  await sounding(page);
  t.note('one-row player', `toggle and next work from the keyboard; now ${short((await audioState(page)).src)}`);
  t.ok((await audioState(page)).src === `/heaven/audio/${FILES[5]}.mp3`, 'Space on the one-row key plays track 6');
});

/* ------------------------------------------------------------------ 3 */
await check('the next track starts when one ends', async (t, start) => {
  const { page } = await start({ url: `${PAGE}?s=1.2` });
  await page.click(ROW(5));
  await sounding(page);
  await press(page, `${BAY} .seek`, 'End');            // five seconds before the end
  const t0 = Date.now();
  await page.waitForFunction((f) => { const a = document.getElementById('rp-audio'); return a.getAttribute('src') === f && !a.paused && a.currentTime > 0.2; }, `/heaven/audio/${FILES[6]}.mp3`, { timeout: 20000 });
  t.note('track 6 ended', `track 7 was sounding ${((Date.now() - t0) / 1000).toFixed(1)} s after the End key (5 s before the end)`);
  t.ok(await page.textContent(`${BAY} .trk .no`) === '07', 'the display moved to track 07');

  await page.click(ROW(7));
  await page.waitForFunction((f) => { const a = document.getElementById('rp-audio'); return a.getAttribute('src') === f && !a.paused && a.currentTime > 0.2; }, `/heaven/audio/${FILES[7]}.mp3`, { timeout: 20000 });
  await press(page, `${BAY} .seek`, 'End');
  await page.waitForFunction(() => document.querySelector('[data-player="bay"]').dataset.state === 'stopped', null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const a = await audioState(page);
  t.note('after the last track', `state ${await state(page)}, track ${await page.textContent(`${BAY} .trk .no`)} cued, audio paused ${a.paused}; said "${(await said(page)).at(-1)}"`);
  t.ok(a.paused && a.src === null && await page.textContent(`${BAY} .trk .no`) === '01', 'the tape stops at the end and track 1 is cued', a);
});

/* ------------------------------------------------------------------ 4 */
await check('a reload keeps the place and does not play', async (t, start) => {
  const { page, requests } = await start({ url: `${PAGE}?s=1.2` });
  await page.click(ROW(2));
  await sounding(page);
  await page.focus(`${BAY} .vol input`);
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
  await press(page, `${BAY} .seek`, 'PageUp');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2600);
  const before = await audioState(page);
  const kept = JSON.parse(await page.evaluate(() => sessionStorage.getItem('rp-player')));
  t.note('before the reload', `track 3 playing at ${before.t} s, volume ${before.vol}; remembered ${JSON.stringify(kept)}`);

  let at = Date.now();
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(4000);
  const a = await audioState(page), n = await noise(page);
  const shown = await page.evaluate(() => ({ digits: [...document.querySelectorAll('[data-player="bay"] .dg')].map((d) => d.getAttribute('data-n')).join(''), track: document.querySelector('[data-player="bay"] .trk .no').textContent,
    seek: document.querySelector('[data-player="bay"] .seek').value, vol: document.querySelector('[data-player="bay"] .vol input').value, compact: document.querySelector('[data-player="compact"] .time').textContent }));
  t.note('4 s after the reload', `audio paused ${a.paused}, source ${a.src}; calls ${JSON.stringify(n)}; audio requests ${mp3s(requests, at).length}; display ${shown.digits.slice(0, 2)}:${shown.digits.slice(2)} track ${shown.track}, volume slider ${shown.vol}, state ${await state(page)}`);
  t.ok(a.paused && a.src === null && a.ready === 0, 'nothing is loaded after the reload', a);
  t.ok(n.play === 0 && n.contexts === 0 && n.starts === 0, 'nothing tried to sound after the reload', n);
  t.ok(mp3s(requests, at).length === 0, 'no audio file was requested after the reload', mp3s(requests, at));
  t.ok(await state(page) === 'paused' && shown.track === '03' && Number(shown.seek) === kept.t && shown.vol === '50', 'the display is where the music was', shown);
  t.ok(kept.i === 2 && kept.t >= 40 && kept.t <= before.t + 1 && kept.v === 0.5, 'track, position and volume were remembered', kept);

  await page.click(KEY('play'));
  await page.waitForFunction((from) => { const a = document.getElementById('rp-audio'); return !a.paused && a.currentTime > from; }, kept.t, { timeout: 20000 });
  const r = await audioState(page);
  t.note('Play after the reload', `${short(r.src)} from ${r.t} s at volume ${r.vol}`);
  t.ok(r.src === `/heaven/audio/${FILES[2]}.mp3` && r.t < kept.t + 4 && Math.abs(r.vol - 0.5) < 1e-6, 'Play goes on from the remembered place', r);

  await page.waitForTimeout(2600);
  at = Date.now();
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const a2 = await audioState(page), n2 = await noise(page);
  t.note('reload while it was playing', `audio paused ${a2.paused}, calls ${JSON.stringify(n2)}, audio requests ${mp3s(requests, at).length}, state ${await state(page)}`);
  t.ok(a2.paused && a2.src === null && n2.play === 0 && n2.contexts === 0 && mp3s(requests, at).length === 0 && await state(page) === 'paused', 'a reload in the middle of a track does not start it again', [a2, n2]);
});

/* ------------------------------------------------------------------ 5 */
await check('winamp opens, plays and hands back', async (t, start) => {
  const { page, requests } = await start({ width: 1280, height: 900, url: `${PAGE}?s=1.2` });
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.dismiss(); });
  const playing = () => until(async () => { const s = await ampState(page); return s.open && s.status === 'PLAYING'; }, 40000);

  await page.click(ROW(1));
  await sounding(page);
  await page.focus(`${BAY} .seek`);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(120); }
  await page.waitForTimeout(900);
  const deck = await audioState(page);
  t.ok(requests.every((r) => !/webamp|\.wsz/.test(r.url)), 'Webamp is not fetched before it is asked for');

  const t0 = Date.now();
  await press(page, KEY('winamp'), 'Enter');
  await playing();
  const took = Date.now() - t0;
  const w1 = await ampState(page); await page.waitForTimeout(1500); const w2 = await ampState(page);
  const bay = await audioState(page);
  const dom = await page.evaluate(() => { const w = document.getElementById('webamp'); const m = document.querySelector('#webamp #main-window').getBoundingClientRect();
    return { parent: w.parentElement.tagName, z: getComputedStyle(w).zIndex, windows: document.querySelectorAll('#webamp .window').length, main: [m.x, m.y, m.width, m.height].map(Math.round), focusInside: !!document.activeElement?.closest('#webamp') }; });
  t.note('opened', `${took} ms from the key to Winamp sounding; deck was at ${deck.t} s of track 2, Winamp took over at ${w1.time.toFixed(1)} s and was at ${w2.time.toFixed(1)} s 1.5 s later`);
  t.note('winamp', `${dom.windows} windows in <${dom.parent.toLowerCase()}> at z-index ${dom.z}, main window at ${dom.main.join(',')}, ${w1.tracks} tracks, volume ${w1.volume}, focus inside ${dom.focusInside}`);
  t.note('skins fetched on opening', requests.filter((r) => /\.wsz/.test(r.url)).map((r) => short(r.url)));
  t.ok(w1.index === 1 && w1.time >= deck.t - 0.5 && w1.time < deck.t + 6 && w2.time > w1.time + 0.8, 'Winamp plays the same track from the same place', [deck.t, w1, w2]);
  t.ok(w1.tracks === 8 && Math.abs(w1.volume - 0.8) < 0.011, 'same playlist, same volume', w1);
  t.ok(bay.paused && await state(page) === 'away' && await state(page, 'compact') === 'away', 'the decks have handed over', bay);
  t.ok(await page.textContent(`${BAY} .tape .txt`) === 'Playing in Winamp', 'the deck says "Playing in Winamp"');
  t.ok(await page.getAttribute(KEY('winamp'), 'aria-pressed') === 'true' && await page.isDisabled(KEY('play')) && await page.isDisabled(`${BAY} .seek`), 'the deck keys rest, the Winamp key is pressed');
  t.ok(dom.parent === 'BODY' && dom.z === '95' && dom.windows === 3 && dom.focusInside, 'three windows in body above the machine, with the focus', dom);
  t.ok(requests.filter((r) => /\.wsz/.test(r.url)).length === 1 && requests.some((r) => /skins\/dark-blue-eyup\.wsz/.test(r.url)), 'only the first skin was fetched');

  // typing in form fields stays typing
  const typed = 'zxcvb rs lazy fox ';
  const fields = {};
  for (const [id, read] of [['#f-text', (p) => p.inputValue('#f-text')], ['#f-area', (p) => p.inputValue('#f-area')], ['#f-edit', (p) => p.textContent('#f-edit')]]) {
    await page.click(id);
    await page.keyboard.type(typed);
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown');
    fields[id] = (await read(page)).replace(/\u00a0/g, ' ');      // an editable div keeps a trailing space as a no-break space
  }
  await page.click('h1'); await page.keyboard.press('c'); await page.keyboard.press('v'); await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const w3 = await ampState(page);
  t.note('typing while Winamp is open', `${JSON.stringify(fields)}; Winamp still ${w3.status}, track ${w3.index + 1}, volume ${w3.volume}, ${w3.time.toFixed(1)} s`);
  t.ok(Object.values(fields).every((v) => v === typed), 'every field got every letter', fields);
  t.ok(w3.status === 'PLAYING' && w3.index === 1 && Math.abs(w3.volume - 0.8) < 0.011 && w3.time > w2.time && w3.time < w2.time + 12, 'none of it reached Winamp', w3);

  // Winamp's keys work when Winamp has the focus
  await page.locator('#webamp #main-window').click({ position: { x: 100, y: 60 } });
  await page.keyboard.press('c'); await page.waitForTimeout(300);
  const k1 = await ampState(page);
  await page.keyboard.press('x'); await page.waitForTimeout(700);
  const k2 = await ampState(page);
  await page.keyboard.press('b'); await page.waitForTimeout(1600);
  const k3 = await ampState(page);
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500);
  const k4 = await ampState(page);
  t.note('keys with the focus in Winamp', `c ${k1.status}, x ${k2.status}, b track ${k3.index + 1}, ArrowUp volume ${k4.volume}, ArrowRight ${k3.time.toFixed(1)} to ${k4.time.toFixed(1)} s`);
  t.ok(k1.status === 'PAUSED' && k2.status === 'PLAYING' && k3.index === 2 && k4.volume > k3.volume && k4.time > k3.time + 4, 'c pauses, x plays, b is next, arrows seek and set the volume', [k1, k2, k3, k4]);
  await page.waitForTimeout(1200);
  t.ok(await page.evaluate((s) => document.querySelector(s).getAttribute('aria-current'), ROW(2)) === 'true', 'the deck playlist marks the track Winamp moved to');

  // the windows can be dragged
  const m0 = await page.locator('#webamp #main-window').boundingBox();
  await page.mouse.move(m0.x + 140, m0.y + 7); await page.mouse.down(); await page.mouse.move(m0.x + 80, m0.y + 47, { steps: 8 }); await page.mouse.up();
  const m1 = await page.locator('#webamp #main-window').boundingBox();
  t.note('dragging the title bar by -60, +40', `main window moved by ${Math.round(m1.x - m0.x)}, ${Math.round(m1.y - m0.y)}`);
  t.ok(Math.abs(m1.x - m0.x + 60) <= 16 && Math.abs(m1.y - m0.y - 40) <= 16, 'the main window follows the pointer', [m0, m1]);

  // Escape gives the keyboard back to the key that opened it; the same key closes Winamp
  await page.locator('#webamp #main-window').click({ position: { x: 100, y: 60 } });
  await page.keyboard.press('Escape');
  t.ok(await page.evaluate(() => document.activeElement?.dataset.act) === 'winamp', 'Escape returns the focus to the Winamp key');
  const last = await ampState(page);
  const plays = (await noise(page)).play;
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const closed = await ampState(page), back = await audioState(page);
  await page.waitForTimeout(1500);
  const later = await audioState(page);
  t.note('closed with the Winamp key', `Winamp was at ${last.time.toFixed(1)} s of track ${last.index + 1}; deck is ${await state(page)}, audio paused ${later.paused}, source ${later.src}; said "${(await said(page)).at(-1)}"`);
  t.ok(closed.open === false && await page.locator('#webamp #main-window').count() === 0, 'Winamp is gone');
  t.ok(await state(page) === 'paused' && back.paused && later.paused && later.src === null && (await noise(page)).play === plays, 'the decks have the music again, paused, and nothing started by itself', [back, later]);
  t.ok(await page.textContent(`${BAY} .trk .no`) === '03' && !(await page.isDisabled(KEY('play'))), 'the deck shows Winamp\'s track and its keys work again');

  await page.click(KEY('play'));
  await page.waitForFunction((from) => { const a = document.getElementById('rp-audio'); return !a.paused && a.currentTime > from; }, last.time - 1, { timeout: 20000 });
  const on = await audioState(page);
  t.note('Play on the deck', `${short(on.src)} from ${on.t} s`);
  t.ok(on.src === `/heaven/audio/${FILES[2]}.mp3` && on.t < last.time + 6, 'the deck goes on where Winamp stopped', on);

  // open again, close with Winamp's own button
  await page.click(KEY('winamp'));
  await playing();
  await page.waitForTimeout(800);
  const again = await ampState(page);
  await page.locator('#webamp #main-window #close').click();
  await page.waitForTimeout(900);
  t.note('opened a second time', `Winamp ${again.status} at ${again.time.toFixed(1)} s of track ${again.index + 1}; after its own close button the deck is ${await state(page)}`);
  t.ok(again.index === 2 && again.time >= on.t - 0.5 && (await ampState(page)).open === false && await state(page) === 'paused' && (await audioState(page)).paused, 'second opening and Winamp\'s close button work the same way', again);

  // a reload while Winamp plays: nothing starts, the place is kept
  await page.click(KEY('winamp'));
  await until(async () => (await ampState(page)).open, 40000);
  await page.waitForSelector('#webamp #main-window', { timeout: 40000 });
  await page.waitForTimeout(600);
  await page.locator('#webamp #main-window').click({ position: { x: 100, y: 60 } });
  await page.keyboard.press('x');
  await page.waitForTimeout(3200);
  const w9 = await ampState(page);
  const at = Date.now();
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const a9 = await audioState(page), n9 = await noise(page);
  const kept = JSON.parse(await page.evaluate(() => sessionStorage.getItem('rp-player')));
  t.note('reload while Winamp played', `Winamp was ${w9.status} at ${w9.time.toFixed(1)} s; after the reload: calls ${JSON.stringify(n9)}, Webamp requests ${requests.filter((r) => r.at >= at && /webamp|\.wsz/.test(r.url)).length}, deck ${await state(page)} with ${JSON.stringify(kept)}`);
  t.ok(w9.status === 'PLAYING' && a9.paused && n9.play === 0 && n9.contexts === 0 && await page.locator('#webamp').count() === 0 && requests.every((r) => r.at < at || !/webamp|\.wsz|\.mp3/.test(r.url)), 'after a reload Winamp is closed and nothing plays', [a9, n9]);
  t.ok(await state(page) === 'paused' && kept.i === 2 && Math.abs(kept.t - w9.time) < 4, 'the decks remember where Winamp was', kept);
  t.ok(dialogs.length === 0, 'no alert boxes', dialogs);
});

/* ------------------------------------------------------------------ 6 */
await check('no winamp under 860 px', async (t, start) => {
  const a = await start({ width: 800, height: 900 });
  await a.page.click('#amp-open');
  await a.page.waitForTimeout(2500);
  const fetched = a.requests.filter((r) => /webamp|\.wsz/.test(r.url)).length;
  t.note('800 px wide', `Webamp requests ${fetched}, windows ${await a.page.locator('#webamp').count()}; said "${(await said(a.page)).at(-1)}"`);
  t.ok(fetched === 0 && await a.page.locator('#webamp').count() === 0 && await state(a.page) === 'stopped', 'nothing was fetched and nothing opened');
  t.ok(/wider window/.test((await said(a.page)).at(-1) || ''), 'it says why');

  const b = await start({ width: 1280, height: 900 });
  await b.page.click('#amp-open');
  await b.page.waitForSelector('#webamp #main-window', { timeout: 40000 });
  await b.page.waitForTimeout(1200);
  const was = await state(b.page);
  await b.page.setViewportSize({ width: 800, height: 900 });
  await b.page.waitForTimeout(1200);
  t.note('1280 px narrowed to 800 px with Winamp open', `deck was ${was}, is ${await state(b.page)}; Winamp windows ${await b.page.locator('#webamp #main-window').count()}`);
  t.ok(was === 'away' && await state(b.page) === 'stopped' && await b.page.locator('#webamp #main-window').count() === 0, 'Winamp closes and the decks take the music back');
});

/* ------------------------------------------------------------------ 7 */
await check('six skins, all from this site', async (t, start) => {
  const { page, requests } = await start({ width: 1280, height: 900 });
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.dismiss(); });
  await page.click('#amp-open');
  await page.waitForSelector('#webamp #main-window', { timeout: 40000 });
  await page.waitForTimeout(1500);
  const names = await page.evaluate(async () => (await window.__winamp()).skins.map((s) => s.name));
  const look = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector('#webamp #main-window')).backgroundImage; let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; });
  const looks = [await look()];
  for (const name of names.slice(1)) { await pickSkin(page, name); looks.push(await look()); }
  const menu = await page.evaluate(() => [...document.querySelectorAll('#webamp-context-menu li')].length);
  const fetched = requests.filter((r) => /\.wsz/.test(r.url)).map((r) => short(r.url));
  t.note('skins in the menu', names.join(', '));
  t.note('skin files fetched', fetched);
  t.note('distinct looks of the main window', new Set(looks).size);
  t.ok(names.length === 6 && fetched.length === 6 && new Set(fetched).size === 6 && fetched.every((f) => f.startsWith('/heaven/skins/')), 'six skins fetched from /heaven/skins/', fetched);
  t.ok(new Set(looks).size === 6 && looks.every((l) => !l.startsWith('4:')), 'each one changed the look of the main window', looks);
  t.ok(dialogs.length === 0, 'no "failed to parse skin" alert', dialogs);
  void menu;
});

/* ------------------------------------------------------------------ 8 */
await check('interface sounds', async (t, start) => {
  const map = JSON.parse(readFileSync(resolve(repo, 'src/heaven/sounds.json'), 'utf8'));
  const names = Object.keys(map.sounds);
  const fileOf = (clip) => (typeof clip === 'string' ? clip : clip.file);
  const mapped = new Set(Object.values(map.sounds).flatMap((s) => [fileOf(s.period), fileOf(s.free)]).map((f) => (f.endsWith('.mp3') ? f : `${f}.mp3`)));
  const shipped = new Set(readdirSync(resolve(repo, 'public/heaven/audio/ui')).filter((f) => !f.startsWith('.')));
  t.note('mapping', `${names.length} names, set "${map.set}", ${mapped.size} files mapped, ${shipped.size} files in public/heaven/audio/ui`);
  t.ok(names.length === 15 && [...mapped].every((f) => shipped.has(f)) && [...shipped].every((f) => mapped.has(f)), 'every mapped file is shipped and nothing else is', { missing: [...mapped].filter((f) => !shipped.has(f)), extra: [...shipped].filter((f) => !mapped.has(f)) });
  t.ok(names.every((n) => map.sounds[n].period && map.sounds[n].free), 'every name has a period and a free sound');

  const { page, requests } = await start({ url: PAGE });
  const ui = () => requests.filter((r) => /audio\/ui\//.test(r.url)).map((r) => short(r.url));
  await page.waitForTimeout(1500);
  t.ok((await noise(page)).contexts === 0 && ui().length === 0, 'nothing is made or fetched before the first press');

  // each name once, slowly
  for (const n of names) { await page.click(`[data-sound="${n}"]`); await page.waitForTimeout(450); }
  await page.waitForTimeout(500);
  const slow = await noise(page);
  t.note('each of the 15 once, 450 ms apart', `${slow.starts} started, ${slow.contexts} AudioContext, ${new Set(ui()).size} files fetched`);
  t.ok(slow.starts === names.length && slow.contexts === 1, 'each one played, through one AudioContext', slow);
  t.ok(new Set(ui()).size === ui().length, 'each file was fetched once', ui());

  // a burst: twelve presses in under a second
  const mark = await page.evaluate(() => window.__sound.log.length);
  for (let i = 0; i < 12; i++) { await page.click(`[data-sound="${names[i]}"]`); await page.waitForTimeout(40); }
  await page.waitForTimeout(1500);
  const times = (await page.evaluate((m) => window.__sound.log.slice(m), mark)).filter((l) => l.startsWith('start')).map((l) => Number(l.split(' ')[1]));
  let most = 0;
  for (const a of times) most = Math.max(most, times.filter((b) => b >= a && b < a + 1000).length);
  t.note('12 presses in a burst', `${times.length} sounds started, at most ${most} within any one second`);
  t.ok(times.length >= 1 && most <= 3, 'never more than three a second', times);

  // off, and it stays off
  await page.click('#snd');
  const n0 = (await noise(page)).starts;
  for (const n of names.slice(0, 3)) { await page.click(`[data-sound="${n}"]`); await page.waitForTimeout(350); }
  const stored = await page.evaluate(() => localStorage.getItem('rp-sound'));
  t.ok((await noise(page)).starts === n0 && stored === 'off', 'switched off: silent, and rp-sound is "off"', stored);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  for (const n of names.slice(0, 3)) { await page.click(`[data-sound="${n}"]`); await page.waitForTimeout(350); }
  const off = await noise(page);
  t.note('switched off, then reloaded', `rp-sound "${await page.evaluate(() => localStorage.getItem('rp-sound'))}", switch reads "${await page.textContent('#snd')}", 3 presses: ${JSON.stringify(off)}`);
  t.ok(off.starts === 0 && off.contexts === 0 && await page.textContent('#snd') === 'snd:off', 'still off after a reload, and no AudioContext is made', off);
  await page.click('#snd');
  await page.click(`[data-sound="${names[0]}"]`);
  await page.waitForTimeout(900);
  t.ok((await noise(page)).starts === 1 && await page.evaluate(() => localStorage.getItem('rp-sound')) === 'on', 'switched on again: it sounds, and rp-sound is "on"');
});

/* ------------------------------------------------------------------ 9 */
await check('reduced motion: nothing scrolls or spins', async (t, start) => {
  const read = (page) => page.evaluate(() => {
    const cs = (s) => { const e = document.querySelector(s); const c = getComputedStyle(e); return { name: c.animationName, duration: c.animationDuration, state: c.animationPlayState, timing: c.animationTimingFunction, transform: c.transform }; };
    return { tape: cs('[data-player="bay"] .run'), disc: cs('[data-player="bay"] .disc i'), glyph: cs('[data-player="bay"] .glyph'), row: cs('[data-player="compact"] .run'), n: getComputedStyle(document.querySelector('[data-player="bay"] .run')).getPropertyValue('--n') };
  });
  const a = await start({ reduced: true, url: `${PAGE}?s=1.2` });
  await a.page.click(KEY('play'));
  await sounding(a.page, 1);
  const r1 = await read(a.page); await a.page.waitForTimeout(1200); const r2 = await read(a.page);
  await a.page.evaluate(() => { document.querySelector('[data-player="bay"]').dataset.state = 'loading'; });
  const r3 = await read(a.page);
  t.note('with reduce, while playing', `tape animation ${r1.tape.name} transform ${r1.tape.transform}; disc ${r1.disc.name} ${r1.disc.transform}; one-row tape ${r1.row.name}; loading mark ${r3.glyph.name}`);
  t.ok(r1.tape.name === 'none' && r1.disc.name === 'none' && r1.row.name === 'none' && r3.glyph.name === 'none', 'no animation runs', [r1, r3]);
  t.ok(r1.tape.transform === r2.tape.transform && r1.disc.transform === r2.disc.transform, 'nothing moved in 1.2 s', [r1, r2]);

  const b = await start({ reduced: false, url: `${PAGE}?s=1.2` });
  await b.page.click(KEY('play'));
  await sounding(b.page, 1);
  const m1 = await read(b.page);
  await b.page.evaluate(() => { document.querySelector('[data-player="bay"]').dataset.state = 'loading'; });
  const m2 = await read(b.page);
  const steps = Number(m1.n) / parseFloat(m1.tape.duration);
  t.note('with motion allowed', `tape ${m1.tape.name}: ${m1.n} steps in ${m1.tape.duration} = ${steps.toFixed(2)} steps a second; disc ${m1.disc.name} one turn in ${m1.disc.duration}; loading mark ${m2.glyph.name} every ${m2.glyph.duration}`);
  t.ok(m1.tape.name === 'rp-tape' && steps <= 3.001 && m1.disc.name === 'rp-spin' && m1.disc.state === 'running', 'the tape steps at most 3 times a second and the disc turns', m1);
  t.ok(m2.glyph.name === 'rp-blink' && parseFloat(m2.glyph.duration) >= 1, 'the loading mark blinks once a second', m2.glyph);
});

/* ------------------------------------------------------------------ 10 */
await check('names and states for assistive technology', async (t, start) => {
  const { page } = await start({ url: `${PAGE}?s=1.2` });
  const audit = () => page.evaluate(() => [...document.querySelectorAll('[data-player]')].map((root) => {
    const controls = [...root.querySelectorAll('button, input, a[href]')];
    const name = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ');
    return { view: root.dataset.player, controls: controls.length, unnamed: controls.filter((e) => !name(e)).length, notButtons: [...root.querySelectorAll('[data-act], [data-i]')].filter((e) => e.tagName !== 'BUTTON').length,
      groups: [root, ...root.querySelectorAll('[role="group"]')].filter((g) => g.getAttribute('role') === 'group').map((g) => g.getAttribute('aria-label')), current: root.querySelectorAll('[aria-current="true"]').length,
      pressed: [...root.querySelectorAll('[aria-pressed="true"]')].map(name), sizes: controls.filter((e) => root.dataset.player === 'compact').map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }) };
  }));
  const idle = await audit();
  await page.click(KEY('play'));
  await sounding(page);
  const playing = await audit();
  const live = await page.evaluate(() => { const l = document.getElementById('rp-player-says'); return { role: l?.getAttribute('role'), text: l?.textContent }; });
  t.note('bay', `${idle[0].controls} controls, ${idle[0].unnamed} without a name, groups ${JSON.stringify(idle[0].groups)}, current rows ${playing[0].current}, pressed while playing ${JSON.stringify(playing[0].pressed)}`);
  t.note('one-row', `${idle[1].controls} controls (${idle[1].sizes.join(', ')} px), ${idle[1].unnamed} without a name, group ${JSON.stringify(idle[1].groups)}`);
  t.note('status region', live);
  t.ok(idle.every((v) => v.unnamed === 0 && v.notButtons === 0), 'every control is a button or slider with a name', idle);
  t.ok(idle[0].controls === 16 && idle[0].groups.join() === 'Music player,Playlist' && idle[1].controls === 2 && idle[1].groups.join() === 'Music player', 'groups are labelled', idle);
  t.ok(playing[0].current === 1 && playing[0].pressed.join() === 'Play', 'one current row; Play is the pressed key while playing', playing[0]);
  t.ok(idle[1].sizes.every((s) => s.split('x').every((n) => Number(n) >= 44)), 'the phone keys are at least 44 px', idle[1].sizes);
  t.ok(live.role === 'status' && /now playing: Shifting Light by mystified/.test(live.text), 'the status region said what started', live);
});

/* ------------------------------------------------------------------ 11 */
await check('with scripting off the playlist is links to the files', async (t, start) => {
  const { page } = await start({ js: false, url: PAGE });
  const seen = await page.evaluate(() => {
    const shown = (e) => !!e && e.getClientRects().length > 0;
    return { links: [...document.querySelectorAll('[data-player="bay"] .list2 a[href$=".mp3"]')].filter(shown).map((a) => a.getAttribute('href')),
      keysShown: [...document.querySelectorAll('[data-player] .needs-script, [data-player] button, [data-player] input')].filter(shown).length,
      topDeck: shown(document.querySelector('[data-player="bay"] .deck')), compact: shown(document.querySelector('[data-player="compact"]')) };
  });
  const heads = [];
  for (const href of seen.links) {
    const res = await fetch(SITE + href, { method: 'HEAD' });
    heads.push({ href, status: res.status, type: res.headers.get('content-type'), bytes: Number(res.headers.get('content-length')), onDisk: statSync(resolve(repo, `public${href}`)).size });
  }
  t.note('scripting off', `${seen.links.length} links shown, ${seen.keysShown} keys shown, top deck shown ${seen.topDeck}, one-row player shown ${seen.compact}`);
  t.note('the files', `${heads.filter((h) => h.status === 200).length} of ${heads.length} answer 200 as ${[...new Set(heads.map((h) => h.type))].join(', ')}; ${heads.reduce((n, h) => n + h.onDisk, 0)} bytes in all`);
  t.ok(seen.links.length === 8 && seen.keysShown === 0 && !seen.topDeck && !seen.compact, 'eight links and no dead keys', seen);
  t.ok(heads.every((h) => h.status === 200 && /audio\/mpeg/.test(h.type || '') && (!h.bytes || h.bytes === h.onDisk)), 'each link is an MP3 the site serves', heads);
});

/* ------------------------------------------------------------------ the network, over every check above */
const away = foreign(everyRequest);
const hosts = [...new Set(everyRequest.filter((r) => /^https?:/.test(r.url)).map((r) => new URL(r.url).host))];
console.log(`\nrequests in all: ${everyRequest.length}, to ${JSON.stringify(hosts)}; to other hosts: ${away.length}${away.length ? ` ${JSON.stringify([...new Set(away.map((r) => r.url))].slice(0, 10))}` : ''}`);
const failed = results.filter((r) => r.fails.length);
console.log(`${results.length - failed.length} of ${results.length} checks passed in ${browserName}${failed.length ? `; failed: ${failed.map((f) => f.name).join('; ')}` : ''}`);
process.exit(failed.length || away.length ? 1 : 0);
