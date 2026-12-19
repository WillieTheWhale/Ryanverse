// shots.mjs: the player's screenshots, from the running dev server.
//   node prototypes/player/tools/shots.mjs [outdir]        default: prototypes/player/shots
// The pictures are kept in memory and written when the browser work is over, because the dev server reloads
// open pages when a file lands in the repo. Look at every picture afterwards: a script cannot judge a look.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, pickSkin, SITE, PAGE } from './lib.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = resolve(process.argv[2] || resolve(repo, 'prototypes/player/shots'));
const PROTO = process.env.PROTO || 'http://127.0.0.1:4500/prototypes/machine/index.html';   // the frozen prototype, served as it is
const BAY = '[data-player="bay"]', COMPACT = '[data-player="compact"]';
const pictures = [], notes = [];
const keep = (name, buffer) => { pictures.push([name, buffer]); console.log(`  ${name}`); };
const settle = async (page) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250); };
const around = async (page, selector, pad = 8) => {
  const b = await page.locator(selector).first().boundingBox();
  return { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 };
};
/** Runs one group of pictures in its own browser; a failure is noted and the rest goes on. */
async function group(title, options, fn) {
  console.log(title);
  let s;
  try { s = await open(options); await settle(s.page); await fn(s.page, s); }
  catch (err) { notes.push(`${title}: ${String(err.message).split('\n')[0]}`); console.log(`  !! ${String(err.message).split('\n')[0]}`); }
  finally { await s?.browser.close(); }
}
const playing = (page) => page.waitForFunction(() => { const a = document.getElementById('rp-audio'); return !!a && !a.paused && a.currentTime > 2; }, null, { timeout: 20000 });

/* ------------------------------------------------------------------ the bay player, at the size it has in a 1440 x 900 window */
const S = 1.2017;
await group('bay player', { width: 760, height: 520, dpr: 2, url: `${PAGE}?only=bay&s=${S}` }, async (page) => {
  keep('01-bay-idle.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
  await page.focus(`${BAY} [data-act="winamp"]`);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  keep('03-bay-focus-play-key.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
  keep('04-bay-focus-position.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
  for (let i = 0; i < 9; i++) await page.keyboard.press('Tab');
  keep('05-bay-focus-playlist-row.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
  await page.keyboard.press('Enter');                  // row 3, from the keyboard
  await playing(page);
  await page.mouse.move(700, 500);
  await page.evaluate(() => document.activeElement.blur());
  keep('02-bay-playing.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
});
await group('bay player, smallest and largest machine', { width: 760, height: 620, dpr: 1, url: `${PAGE}?only=bay&s=0.72` }, async (page) => {
  await page.click(`${BAY} [data-act="play"]`);
  await playing(page);
  keep('07-bay-scale-0.72-at-1x.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
  await page.goto(`${PAGE}?only=bay&s=1.5`, { waitUntil: 'load' });
  await settle(page);
  // the page was loaded afresh while a track played: the deck shows the place it remembers and waits for Play
  keep('08-bay-scale-1.5-after-reload-paused.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
});
await group('bay player, reduced motion', { width: 760, height: 520, dpr: 2, reduced: true, url: `${PAGE}?only=bay&s=${S}` }, async (page) => {
  await page.click(`${BAY} [data-act="play"]`);
  await playing(page);
  keep('09-bay-playing-reduced-motion.png', await page.screenshot({ clip: await around(page, '.wingbox') }));
});

/* ------------------------------------------------------------------ the one-row player on a 390 px phone */
await group('one-row player at 390', { width: 390, height: 240, dpr: 2, url: `${PAGE}?only=compact` }, async (page) => {
  const clip = { x: 0, y: 0, width: 390, height: 80 };
  keep('10-compact-390-idle.png', await page.screenshot({ clip }));
  await page.click(`${COMPACT} [data-act="toggle"]`);
  await playing(page);
  await page.mouse.move(200, 200);
  await page.evaluate(() => document.activeElement.blur());
  keep('11-compact-390-playing.png', await page.screenshot({ clip }));
  await page.focus(`${COMPACT} [data-act="toggle"]`);
  await page.keyboard.press('Tab');
  keep('12-compact-390-focus-next-key.png', await page.screenshot({ clip }));
});

/* ------------------------------------------------------------------ Winamp */
let bayAway;
await group('winamp on the test page', { width: 1280, height: 860, dpr: 2, url: `${PAGE}?s=${S}` }, async (page, s) => {
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.dismiss(); });
  await page.click(`${BAY} .list2 button[data-i="3"]`);
  await playing(page);
  await page.click(`${BAY} [data-act="winamp"]`);
  await page.waitForSelector('#webamp #main-window', { timeout: 40000 });
  await page.waitForTimeout(2500);
  await page.mouse.move(640, 840);
  keep('20-winamp-dark-blue-test-page.png', await page.screenshot());
  bayAway = await page.screenshot({ clip: await around(page, '.wingbox') });
  keep('06-bay-while-winamp-plays.png', bayAway);
  const names = await page.evaluate(async () => (await window.__winamp()).skins.map((k) => k.name));
  const stack = async () => { const b = await page.locator('#webamp #main-window').boundingBox(); return { x: b.x - 6, y: b.y - 6, width: 287, height: 360 }; };
  keep('21-skin-1-dark-blue.png', await page.screenshot({ clip: await stack() }));
  for (let i = 1; i < names.length; i++) {
    await pickSkin(page, names[i]);
    await page.mouse.move(640, 840);
    keep(`2${i + 1}-skin-${i + 1}-${names[i].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.png`, await page.screenshot({ clip: await stack() }));
  }
  if (dialogs.length) notes.push(`winamp raised ${dialogs.length} alert(s): ${dialogs.join(' / ')}`);
  if (s.errors.length) notes.push(`winamp page errors: ${s.errors.join(' / ')}`);
});

/* ------------------------------------------------------------------ the bay player in the prototype, at its real place */
await group('bay player over the prototype', { width: 1440, height: 900, dpr: 2, url: PROTO }, async (page) => {
  // where the frozen prototype keeps its bay, and the frame around it with the stand-in decks taken out of the picture
  const bay = await page.evaluate(() => { const r = document.querySelector('.bay').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await page.addStyleTag({ content: '.bay .deck{visibility:hidden}' });      // on the page in the test browser only; the files are not touched
  const frame = await page.screenshot();
  const shot1x = readFileSync(resolve(repo, 'prototypes/machine/shots/machine-1440x900.png'));
  // the bay player alone, at the prototype's scale
  const s2 = await open({ width: 760, height: 520, dpr: 2, url: `${PAGE}?only=bay&s=${(bay.width / 275).toFixed(4)}` });
  await settle(s2.page);
  await s2.page.click(`${BAY} [data-act="play"]`);
  await playing(s2.page);
  await s2.page.mouse.move(700, 500);
  await s2.page.evaluate(() => document.activeElement.blur());
  const mine = await s2.page.locator(`.wingbox .bay`).screenshot();
  await s2.browser.close();
  const img = (b) => `data:image/png;base64,${b.toString('base64')}`;
  const place = `position:absolute;left:${bay.x}px;top:${bay.y}px;width:${bay.width}px;height:${bay.height}px`;
  await page.setContent(`<body style="margin:0;background:#000"><img src="${img(shot1x)}" style="position:absolute;left:0;top:0;width:1440px;height:900px"><img src="${img(mine)}" style="${place}"></body>`);
  await page.waitForTimeout(300);
  keep('30-bay-over-prototype-screenshot-1440x900.png', await page.screenshot());
  await page.setContent(`<body style="margin:0;background:#000"><img src="${img(frame)}" style="position:absolute;left:0;top:0;width:1440px;height:900px"><img src="${img(mine)}" style="${place}"></body>`);
  await page.waitForTimeout(300);
  keep('31-bay-in-prototype-frame-right-wing.png', await page.screenshot({ clip: { x: 1020, y: 60, width: 420, height: 780 } }));
  notes.push(`prototype bay at 1440 x 900: x ${bay.x.toFixed(2)}, y ${bay.y.toFixed(2)}, ${bay.width.toFixed(2)} x ${bay.height.toFixed(2)} px (scale ${(bay.width / 275).toFixed(4)})`);
});

/* ------------------------------------------------------------------ the plain version, and scripting off */
await group('plain version at 390', { width: 390, height: 700, dpr: 2, url: `${PAGE}?only=bay&lr` }, async (page) => {
  await page.click(`${BAY} [data-act="play"]`);
  await playing(page);
  keep('40-plain-version-390.png', await page.screenshot());
});
await group('scripting off at 390', { width: 390, height: 480, dpr: 2, js: false, url: `${PAGE}?only=bay` }, async (page) => {
  keep('41-scripting-off-390.png', await page.screenshot());
});

/* ------------------------------------------------------------------ in the machine itself (the lead's pages; skipped if they are not there) */
await group('machine at 1440 x 900', { width: 1440, height: 900, dpr: 1, url: `${SITE}/heaven/` }, async (page) => {
  await page.waitForSelector(`${BAY} [data-act="play"]:not([disabled])`, { timeout: 15000 });
  await page.click(`${BAY} [data-act="play"]`);
  await playing(page);
  keep('50-machine-1440x900-playing.png', await page.screenshot());
  keep('51-machine-1440x900-bay.png', await page.screenshot({ clip: await around(page, '.bay', 26) }));
  await page.click(`${BAY} [data-act="winamp"]`);
  await page.waitForSelector('#webamp #main-window', { timeout: 40000 });
  await page.waitForTimeout(2500);
  keep('52-machine-1440x900-winamp.png', await page.screenshot());
});
await group('machine at 1024 x 640', { width: 1024, height: 640, dpr: 2, url: `${SITE}/heaven/music/` }, async (page) => {
  await page.waitForSelector(`${BAY} [data-act="play"]:not([disabled])`, { timeout: 15000 });
  await page.click(`${BAY} [data-act="play"]`);
  await playing(page);
  keep('53-machine-1024x640-bay.png', await page.screenshot({ clip: await around(page, '.bay', 22) }));
});
await group('machine on a 390 px phone', { width: 390, height: 844, dpr: 2, url: `${SITE}/heaven/music/` }, async (page) => {
  await page.waitForSelector(`${COMPACT} [data-act="toggle"]:not([disabled])`, { timeout: 15000 });
  await page.click(`${COMPACT} [data-act="toggle"]`);
  await playing(page);
  keep('54-machine-390x844-music-playing.png', await page.screenshot());
});

mkdirSync(out, { recursive: true });
for (const [name, buffer] of pictures) writeFileSync(resolve(out, name), buffer);
console.log(`\n${pictures.length} pictures written to ${out}`);
for (const n of notes) console.log(`note: ${n}`);
