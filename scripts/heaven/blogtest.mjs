#!/usr/bin/env node
// Checks the blog's machine in a real browser: page swapping, the keys, the windows, the plain version,
// the phone layout, reduced motion, scripting off and arrival through the door.
//   node scripts/heaven/blogtest.mjs <base url> [--webkit] [--static] [--allow-missing "substring,substring"]
// The base may carry a path (http://127.0.0.1:4600/Ryanverse for the GitHub Pages copy). --static is for a copy with
// no server code: the guest book's admin page is not expected there.
// Exits 1 if any check fails. It changes nothing on the server (it never signs the guest book).
import { chromium, webkit } from 'playwright';

const args = process.argv.slice(2);
const base = (args[0] || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('usage: blogtest.mjs <base url> [--webkit] [--allow-missing a,b]'); process.exit(2); }
const useWebkit = args.includes('--webkit');
const isStatic = args.includes('--static');
const root = new URL(base).pathname.replace(/\/$/, '');      // '' at a domain's root, '/Ryanverse' under a path
const allow = (args[args.indexOf('--allow-missing') + 1] || '').split(',').filter(Boolean);
const engine = useWebkit ? webkit : chromium;
// Chromium joins the system's media controls. With several test browsers playing at once on one machine, one can
// be paused from outside; the test browser therefore stays out of them.
const browser = await engine.launch(engine === chromium ? { args: ['--disable-features=HardwareMediaKeyHandling,MediaSessionService'] } : {});
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${extra ? '  -> ' + extra : ''}`); } };
const section = (name) => console.log(`\n${name}`);

async function open(path, { readme = false, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  if (/\/\/(127\.0\.0\.1|localhost)[:/]/.test(base)) await ctx.routeWebSocket(/.*/, () => {});   // a dev server's reload channel: someone else's save must not reload a page mid-check
  // the Notepad window that rests on the frame would get in the way of the other window checks
  if (!readme && opts.javaScriptEnabled !== false) await ctx.addInitScript(() => { try { sessionStorage.setItem('rp-readme', '1'); } catch {} });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && !allow.some((a) => r.url().includes(a))) problems.push(`${r.status()} ${r.url()}`); });
  if (path !== null) await page.goto(base + path, { waitUntil: 'load' });
  return { ctx, page, problems };
}
const settle = (page, ms = 350) => page.waitForTimeout(ms);
const sec = (page) => page.evaluate(() => document.getElementById('machine').dataset.section);

/* ------------------------------------------------------------------ every page answers and is hidden from search */
section('pages');
const PAGES = ['/heaven/', '/heaven/links/', '/heaven/profile/', '/heaven/guestbook/', '/heaven/archive/', '/heaven/music/', '/heaven/credits/', '/heaven/admin/', '/heaven/posts/demo-everything-a-post-can-do/'].filter((p) => !(isStatic && p === '/heaven/admin/'));
{
  const { ctx, page, problems } = await open(null);
  for (const p of PAGES) {
    const r = await page.goto(base + p, { waitUntil: 'load' });
    const info = await page.evaluate((home) => ({
      robots: document.querySelector('meta[name=robots]')?.content ?? '',
      h: document.querySelectorAll('#screen h2').length,
      exit: document.querySelector('a.exit')?.getAttribute('href') === home,
      js: document.documentElement.classList.contains('js'),
      title: document.title,
    }), root + '/');
    ok(r.status() === 200 && /noindex/.test(info.robots) && info.h >= 1 && info.exit && info.js && info.title.startsWith('heaven! / '), `${p} answers, noindex, has a heading and EXIT`, JSON.stringify(info));
  }
  ok(problems.length === 0, 'no errors or missing files on any page', problems.slice(0, 6).join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------ page swapping */
section('moving between pages');
{
  const { ctx, page, problems } = await open('/heaven/');
  await page.evaluate(() => { window.__same = true; document.getElementById('screen').scrollTo({ top: 300, behavior: 'instant' }); });
  await page.click('.key[data-key="links"]');
  await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'links');
  ok(new URL(page.url()).pathname === root + '/heaven/links/', 'the Links key changes the address');
  ok(await page.evaluate(() => window.__same === true), 'without loading a whole new page');
  ok(await page.title() === 'heaven! / links', 'the tab title follows', await page.title());
  ok(await page.evaluate(() => document.querySelector('.key[data-key="links"]').getAttribute('aria-current') === 'page' && !document.querySelector('.key[data-key="posts"]').hasAttribute('aria-current')), 'the lit key follows');
  ok(await page.evaluate(() => document.activeElement?.id === 'screen'), 'focus moves to the screen');
  ok(await page.evaluate(() => document.getElementById('screen').scrollTop === 0), 'the new page starts at its top');
  ok(await page.evaluate(() => document.querySelectorAll('#screen .shelf li').length >= 1), 'the link directory is on the screen');
  await page.goBack(); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'posts');
  await settle(page);
  ok(new URL(page.url()).pathname === root + '/heaven/', 'Back returns to the post');
  ok(await page.evaluate(() => Math.abs(document.getElementById('screen').scrollTop - 300) < 4), 'at the place where it was left', String(await page.evaluate(() => document.getElementById('screen').scrollTop)));
  await page.goForward(); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'links');
  ok(true, 'Forward works');
  // keyboard: a key is a link; Enter follows it
  await page.focus('.key[data-key="archive"]'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'archive');
  ok(await page.evaluate(() => window.__same === true), 'keys work from the keyboard');
  // a link inside the screen swaps too
  await page.click('#screen .list a');
  await page.waitForFunction((r) => location.pathname.startsWith(r + '/heaven/posts/'), root);
  ok(await sec(page) === 'posts' && await page.evaluate(() => window.__same === true), 'links inside the screen stay in the machine');
  // EXIT is an ordinary link to the front
  ok(await page.evaluate((home) => document.querySelector('a.exit').getAttribute('href') === home, root + '/'), 'EXIT leads to the front');
  // the link that will not say where it goes
  const from = new URL(page.url()).pathname;
  await page.evaluate(() => document.querySelector('.foot a').scrollIntoView());
  await page.click('.foot a[data-strange="door"]');
  await page.waitForFunction((f) => location.pathname !== f, from);
  ok(await page.evaluate((r) => window.__same === true && location.pathname.startsWith(r + '/heaven/'), root), '"do not press" goes to some other page of the blog', new URL(page.url()).pathname);
  // a missing page falls back to an ordinary load
  await page.evaluate((r) => { const a = document.createElement('a'); a.href = r + '/heaven/no-such-page/'; a.id = 'lost'; a.textContent = 'lost'; document.querySelector('#screen .col').prepend(a); }, root);
  await page.click('#lost'); await page.waitForLoadState('load'); await settle(page, 500);
  ok(await page.evaluate(() => !window.__same), 'a missing page is loaded the ordinary way (the not-found page)');
  ok(problems.filter((p) => !/no-such-page/.test(p)).length === 0, 'no errors while moving about', problems.join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------ ENTER */
section('ENTER');
{
  const { ctx, page } = await open('/heaven/');
  const h = await page.evaluate(() => document.getElementById('screen').clientHeight);
  await page.click('.enter');
  // smooth scrolling takes as long as the browser likes: wait until it has stopped
  const y = await page.evaluate(async () => { const s = document.getElementById('screen'); let last = -1, same = 0; for (let i = 0; i < 60 && same < 4; i++) { await new Promise((r) => setTimeout(r, 80)); same = s.scrollTop === last && last > 0 ? same + 1 : 0; last = s.scrollTop; } return last; });
  // 85% in Chromium; WebKit counts a zoomed box differently and lands near 70%
  ok(y > h * 0.6 && y < h * 0.9, 'ENTER scrolls most of a screen', `${y} of ${h}`);
  await page.evaluate(() => { const s = document.getElementById('screen'); s.scrollTo({ top: s.scrollHeight, behavior: 'instant' }); });
  await page.click('.enter'); await settle(page, 700);
  const said = await page.evaluate(() => document.getElementById('say').textContent);
  ok(/end of tape|before it/.test(said), 'at the end it says so (or goes to the post before)', said);
  await ctx.close();
}

/* ------------------------------------------------------------------ windows */
section('windows');
{
  const { ctx, page, problems } = await open('/heaven/');
  await page.click('.urgent');
  await page.waitForSelector('#windows .win');
  ok(await page.evaluate(() => /urgent message/.test(document.querySelector('#windows .win').textContent)), 'URGENT opens a window');
  ok(await page.evaluate(() => document.activeElement?.closest('.win') !== null), 'focus goes into the window');
  await page.click('#windows .win .title-bar-controls button');
  ok(await page.evaluate(() => !!document.querySelector('#windows .win') && /cannot be closed/.test(document.querySelector('#windows .win').textContent)), 'its X refuses once');
  await page.click('#windows .win .title-bar-controls button'); await settle(page, 150);
  ok(await page.evaluate(() => !document.querySelector('#windows .win')), 'and closes the second time');
  ok(await page.evaluate(() => document.activeElement?.classList.contains('urgent')), 'focus returns to the lamp');
  ok(await page.evaluate(() => document.querySelector('.urgent').classList.contains('seen')), 'the lamp stops asking');
  await page.click('.urgent'); await page.waitForSelector('#windows .win');
  await page.click('#windows .win .window-body button >> nth=0'); await settle(page, 150);
  ok(await page.evaluate(() => /Nothing is urgent/.test(document.querySelector('#windows .win')?.textContent ?? '')), 'a button answers back');
  await page.keyboard.press('Escape'); await settle(page, 150);
  ok(await page.evaluate(() => !document.querySelector('#windows .win')), 'Escape closes the window');
  // tray: Netscape
  await page.click('.slot.t3'); await page.waitForSelector('#windows .win');
  ok(await page.evaluate(() => /Netscape Navigator/.test(document.querySelector('#windows .win').textContent)), 'the Netscape button asks its question');
  // drag by the title bar
  const before = await page.evaluate(() => { const r = document.querySelector('#windows .win').getBoundingClientRect(); return [r.left, r.top]; });
  const bar = await page.locator('#windows .win .title-bar-text').boundingBox();
  await page.mouse.move(bar.x + 20, bar.y + 6); await page.mouse.down(); await page.mouse.move(bar.x + 140, bar.y + 96, { steps: 6 }); await page.mouse.up();
  const after = await page.evaluate(() => { const r = document.querySelector('#windows .win').getBoundingClientRect(); return [r.left, r.top]; });
  ok(Math.abs(after[0] - before[0] - 120) < 3 && Math.abs(after[1] - before[1] - 90) < 3, 'a window drags by its title bar', `${before} -> ${after}`);
  await page.mouse.move(after[0] + 30, after[1] + 8); await page.mouse.down(); await page.mouse.move(-400, -400, { steps: 4 }); await page.mouse.up();
  const kept = await page.evaluate(() => { const r = document.querySelector('#windows .win').getBoundingClientRect(); return r.right >= 38 && r.top >= 0; });
  ok(kept, 'and cannot be thrown off the screen');
  await page.keyboard.press('Escape'); await settle(page, 150);
  // pop-up inside the post
  await page.evaluate(() => document.querySelector('details.popup summary').scrollIntoView({ block: 'center' }));
  await page.click('details.popup summary'); await page.waitForSelector('#windows .win');
  ok(await page.evaluate(() => !document.querySelector('details.popup').open && /pop-up window/.test(document.querySelector('#windows .win').textContent)), 'a pop-up button in a post opens a window');
  ok(await page.evaluate(() => document.querySelector('#windows .win').classList.contains('wxp')), 'in the look it was given (XP)');
  await page.keyboard.press('Escape'); await settle(page, 150);
  // dialog set into the post
  await page.evaluate(() => document.querySelector('.dlg[data-dialog]').scrollIntoView({ block: 'center' }));
  await page.click('.dlg[data-dialog] .dlg-btns button >> nth=0'); await settle(page, 100);
  ok(await page.evaluate(() => /It is not\. It is a demo/.test(document.querySelector('.dlg[data-dialog] .dlg-msg').textContent)), 'a dialog in a post answers back');
  await page.click('.dlg[data-dialog] .dlg-btns button >> nth=0'); await settle(page, 100);
  ok(await page.evaluate(() => /Is this a real post/.test(document.querySelector('.dlg[data-dialog] .dlg-msg').textContent)), 'and OK puts the question back');
  ok(problems.length === 0, 'no errors while using windows', problems.join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------ the window that is there on arrival */
section('the Notepad window on the frame');
{
  const { ctx, page } = await open('/heaven/', { readme: true });
  await page.waitForSelector('#windows .win', { timeout: 8000 }).catch(() => {});
  ok(await page.evaluate(() => /Notepad/.test(document.querySelector('#windows .win .title-bar-text')?.textContent ?? '')), 'a Notepad window rests on the frame');
  ok(await page.evaluate(() => !document.activeElement?.closest('.win')), 'it does not take the focus');
  ok(await page.evaluate(() => { const w = document.querySelector('#windows .win').getBoundingClientRect(), c = document.querySelector('#screen .col').getBoundingClientRect(); return w.left >= c.right || w.top >= c.bottom; }), 'and does not cover the text');
  await page.click('#windows .win .title-bar-controls button'); await settle(page, 150);
  await page.reload({ waitUntil: 'load' }); await settle(page, 3200);
  ok(await page.evaluate(() => !document.querySelector('#windows .win')), 'once closed it stays closed for the visit');
  await ctx.close();
  const phone = await open('/heaven/', { readme: true, viewport: { width: 390, height: 844 } });
  await settle(phone.page, 3200);
  ok(await phone.page.evaluate(() => !document.querySelector('#windows .win')), 'it is not shown on a phone');
  await phone.ctx.close();
}

/* ------------------------------------------------------------------ switches: sound. No key switches to a plain version */
section('switches');
{
  const { ctx, page } = await open('/heaven/');
  ok(await page.evaluate(() => !document.querySelector('.lr, .lr2') && ![...document.querySelectorAll('#machine button, #machine a')].some((e) => /low road|plain version/i.test(e.textContent + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.dataset.say || '')))), 'no key and no menu entry switches to a plain version');
  // a browser that pressed the LR key the machine once had still holds its mark: it must not change anything now
  await page.evaluate(() => localStorage.setItem('rp-low-road', '1'));
  await page.reload({ waitUntil: 'load' }); await settle(page);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('low-road') && getComputedStyle(document.getElementById('grid')).display !== 'none'), 'a mark left by the old LR key no longer changes the page');
  await page.click('.snd'); await settle(page, 100);
  ok(await page.evaluate(() => document.querySelector('.snd').getAttribute('aria-pressed') === 'false' && document.querySelector('.snd span').textContent === 'off'), 'the sound switch turns off');
  await page.click('.snd'); await settle(page, 100);
  ok(await page.evaluate(() => document.querySelector('.snd').getAttribute('aria-pressed') === 'true'), 'and on again');
  await ctx.close();
}

/* ------------------------------------------------------------------ the plain version, as scripting off gets it (?lr) */
section('the plain version (?lr)');
{
  const { ctx, page } = await open('/heaven/?lr');
  await settle(page);
  ok(await page.evaluate(() => document.documentElement.classList.contains('low-road') && getComputedStyle(document.getElementById('grid')).display === 'none' && getComputedStyle(document.querySelector('.gif .anim')).display === 'none' && getComputedStyle(document.querySelector('.gif .still')).display !== 'none'), 'nothing moves there: no grid, GIFs stand still');
  ok(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), 'it is an ordinary scrolling page');
  ok(await page.evaluate(() => localStorage.getItem('rp-low-road') === null), 'nothing is stored');
  await page.goto(base + '/heaven/', { waitUntil: 'load' }); await settle(page);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('low-road') && getComputedStyle(document.getElementById('grid')).display !== 'none'), 'and the next visit is the machine again');
  await ctx.close();
}

/* ------------------------------------------------------------------ music and interface sounds */
section('music and sounds');
{
  // Hands off the page until the count is read: a script the test runs in the page counts as a press to the
  // browser, and the machine would then be right to let the counter's tick sound through.
  const { ctx, page, problems } = await open(null);
  const fetched = [];
  page.on('request', (r) => { if (r.url().includes('/heaven/audio/')) fetched.push(new URL(r.url()).pathname); });
  await page.goto(base + '/heaven/', { waitUntil: 'load' });
  await settle(page, 2500);
  const early = fetched.slice();
  ok(early.length === 0 && await page.evaluate(() => !document.querySelector('#rp-audio')?.getAttribute('src')), 'nothing is fetched or played before a press', early.join(' '));
  await page.waitForSelector('.rp-bay [data-act="play"]:not([disabled])', { timeout: 15000 });
  const state = () => page.evaluate(() => document.querySelector('.rp-bay').dataset.state);
  const at = () => page.evaluate(() => document.getElementById('rp-audio').currentTime);
  await page.click('.rp-bay [data-act="play"]');
  await page.waitForFunction(() => document.querySelector('.rp-bay').dataset.state === 'playing', null, { timeout: 15000 }).catch(() => {});
  ok(await state() === 'playing', 'Play starts the first track', await state());
  ok(fetched.some((f) => f.startsWith(root + '/heaven/audio/ui/')), 'and the key makes its click', fetched.join(' '));
  const t0 = await at(); await settle(page, 1200); const t1 = await at();
  ok(t1 > t0, 'the music is moving', `${t0} -> ${t1}`);
  await page.evaluate(() => { window.__audio = document.getElementById('rp-audio'); });
  await page.click('.key[data-key="music"]'); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'music');
  await settle(page, 500);
  ok(await page.evaluate(() => window.__audio === document.getElementById('rp-audio') && !window.__audio.paused) && await at() > t1, 'it keeps playing while the page changes');
  ok(await page.evaluate(() => { const rows = [...document.querySelectorAll('.tapelist button[data-i]')]; return rows.length >= 8 && rows[0].getAttribute('aria-current') === 'true' && document.querySelector('.tapelist').dataset.state === 'playing'; }), 'the tape list on the music page shows what is playing');
  await page.click('.tapelist button[data-i="2"]');
  await page.waitForFunction(() => document.querySelector('.rp-bay .trk .no').textContent === '03' && document.querySelector('.rp-bay').dataset.state === 'playing', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelector('.rp-bay .trk .no').textContent === '03' && document.querySelector('.tapelist button[data-i="2"]').getAttribute('aria-current') === 'true'), 'pressing a title there plays it on the deck');
  await page.click('.rp-bay [data-act="pause"]'); await settle(page, 300);
  ok(await state() === 'paused' && await page.evaluate(() => window.__audio.paused), 'Pause pauses', await state());
  await page.click('.rp-bay [data-act="stop"]'); await settle(page, 300);
  ok(await state() === 'stopped' && await page.evaluate(() => !window.__audio.getAttribute('src')), 'Stop stops and lets go of the file', await state());
  // keyboard: the keys are buttons, the position is a slider
  await page.focus('.rp-bay [data-act="play"]'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.rp-bay').dataset.state === 'playing', null, { timeout: 15000 }).catch(() => {});
  await page.focus('.rp-bay .seek'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await settle(page, 400);
  ok(await state() === 'playing' && await at() >= 9, 'the keyboard works the deck: Enter plays, arrows move 5 s', `${await state()} ${await at()}`);
  await page.click('.rp-bay [data-act="stop"]'); await settle(page, 200);
  // sound switch off: keys are silent
  await page.click('.snd'); await settle(page, 200);
  const before = fetched.length, played = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('/heaven/audio/ui/')).length);
  await page.click('.key[data-key="links"]'); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'links');
  await settle(page, 400);
  ok(fetched.length === before && played >= 1, 'with snd off a key fetches no new sound');
  ok(problems.length === 0, 'no errors while playing', problems.join(' | '));
  await ctx.close();
}
{
  // Winamp: the real thing, in its own windows, with the same tape
  const { ctx, page, problems } = await open('/heaven/music/');
  await page.waitForSelector('.rp-bay [data-act="winamp"]:not([disabled])', { timeout: 15000 });
  await page.click('.winamp .pbtn');
  const up = await page.waitForSelector('#webamp #main-window', { timeout: 30000 }).then(() => true, () => false);
  ok(up, 'Open in Winamp opens Winamp');
  await page.waitForFunction(() => document.querySelector('.rp-bay').dataset.state === 'away', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelector('.rp-bay').dataset.state === 'away' && document.querySelectorAll('#webamp #playlist-window .track-cell, #webamp .playlist-track-titles > div').length >= 8), 'the decks hand over, and Winamp has the eight tracks', await page.evaluate(() => document.querySelector('.rp-bay').dataset.state));
  ok(await page.evaluate(() => { const r = document.querySelector('#webamp #main-window').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'its windows are inside the browser window');
  await page.click('#webamp #close').catch(() => {});
  await page.waitForFunction(() => document.querySelector('.rp-bay').dataset.state !== 'away', null, { timeout: 10000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelector('.rp-bay').dataset.state === 'stopped' && !document.querySelector('.rp-bay [data-act="play"]').disabled), 'closing it gives the music back to the decks', await page.evaluate(() => document.querySelector('.rp-bay').dataset.state));
  ok(problems.length === 0, 'no errors with Winamp open', problems.join(' | '));
  await ctx.close();
}
{
  // phone: one row docked under the screen
  const { ctx, page, problems } = await open('/heaven/', { viewport: { width: 390, height: 844 }, isMobile: !useWebkit, hasTouch: true });
  const shown = () => page.evaluate(() => getComputedStyle(document.querySelector('.hh-player')).display !== 'none');
  await page.waitForSelector('.hh-player [data-act="toggle"]:not([disabled])', { state: 'attached', timeout: 15000 });
  ok(!(await shown()), 'phone: no player row until it is wanted');
  await page.click('.hk4'); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'music');
  ok(await shown(), 'the Music key brings the player row');
  ok(await page.evaluate(() => { const k = document.querySelector('.hh-player [data-act="toggle"]').getBoundingClientRect(); return k.width >= 44 && k.height >= 44; }), 'its keys are at least 44 px');
  await page.click('.hh-player [data-act="toggle"]');
  await page.waitForFunction(() => document.querySelector('.hh-player .rp-player').dataset.state === 'playing', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelector('.hh-player .rp-player').dataset.state === 'playing' && document.documentElement.hasAttribute('data-music')), 'its key plays');
  await page.click('.hk1'); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'posts');
  await settle(page, 300);
  ok(await shown() && await page.evaluate(() => !document.getElementById('rp-audio').paused), 'on other pages the row stays while there is music, so it can be paused');
  ok(await page.evaluate(() => { const s = document.getElementById('screen'), p = document.querySelector('.hh-player').getBoundingClientRect(), last = s.querySelector('.page').lastElementChild; s.scrollTo({ top: s.scrollHeight, behavior: 'instant' }); return last.getBoundingClientRect().bottom <= p.top + 1; }), 'and the end of the page can be read above it');
  await page.click('.hh-player [data-act="toggle"]'); await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('rp-audio').paused), 'its key pauses');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the phone');
  ok(problems.length === 0, 'no errors', problems.join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------ phone */
section('phone (390 x 844)');
{
  const { ctx, page, problems } = await open('/heaven/', { viewport: { width: 390, height: 844 }, isMobile: !useWebkit, hasTouch: true });
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.hh-pad')).display !== 'none' && getComputedStyle(document.querySelector('.wing-l')).display === 'none'), 'the handheld replaces the desk machine');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the phone');
  ok(await page.evaluate(() => { const s = document.getElementById('screen'); return s.scrollHeight > s.clientHeight && parseFloat(getComputedStyle(s).fontSize) * parseFloat(getComputedStyle(document.getElementById('machine')).zoom || 1) >= 14.5; }), 'the screen scrolls and its text is at least 15 px');
  ok(await page.evaluate(() => [...document.querySelectorAll('.hh-pad .hk')].every((k) => { const r = k.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })), 'every key is at least 44 px');
  await page.click('.hk-menu'); await settle(page, 150);
  ok(await page.evaluate(() => !document.getElementById('hh-menu').hidden && document.querySelector('.hk-menu').getAttribute('aria-expanded') === 'true'), 'MENU opens the menu');
  await page.click(`#hh-menu a[href="${root}/heaven/profile/"]`); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'profile');
  ok(await page.evaluate(() => document.getElementById('hh-menu').hidden), 'choosing from it goes there and closes it');
  await page.click('.hk2'); await page.waitForFunction(() => document.getElementById('machine').dataset.section === 'links');
  ok(await page.evaluate(() => document.querySelector('.hk2').getAttribute('aria-current') === 'page'), 'the keypad moves between pages');
  ok(await page.evaluate((home) => document.querySelector('.hk-exit').getAttribute('href') === home, root + '/'), 'EXIT is on the keypad');
  await page.click('.hk-menu'); await settle(page, 100); await page.click('#hh-menu [data-strange="urgent"]'); await page.waitForSelector('#windows .win');
  ok(await page.evaluate(() => { const r = document.querySelector('#windows .win').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'a window fits on the phone');
  ok(problems.length === 0, 'no errors on the phone', problems.join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------------ reduced motion */
section('reduced motion');
{
  const { ctx, page } = await open('/heaven/', { reducedMotion: 'reduce' });
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.gif .anim')).display === 'none' && getComputedStyle(document.querySelector('.gif .still')).display !== 'none'), 'GIFs show a still frame');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.marquee .run')).animationName === 'none'), 'scrolling text stands still');
  ok(await page.evaluate(() => [...document.querySelectorAll('.machine *')].filter((e) => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running' && e.getClientRects().length).length === 0), 'nothing in the machine is animated');
  await page.evaluate(() => sessionStorage.setItem('rp-door', String(Date.now()))); await page.reload({ waitUntil: 'load' });
  ok(await page.evaluate(() => !document.documentElement.classList.contains('from-door')), 'no white-out on arrival');
  await ctx.close();
}

/* ------------------------------------------------------------------ arrival through the door */
section('arrival through the door');
{
  const { ctx, page } = await open(null);
  await page.addInitScript(() => { if (!sessionStorage.getItem('rp-door-test')) { sessionStorage.setItem('rp-door-test', '1'); sessionStorage.setItem('rp-door', String(Date.now())); } addEventListener('DOMContentLoaded', () => { window.__door = document.documentElement.classList.contains('from-door'); }); });
  await page.goto(base + '/heaven/', { waitUntil: 'load' });
  ok(await page.evaluate(() => window.__door === true), 'the page develops from white when the door was used');
  ok(await page.evaluate(() => sessionStorage.getItem('rp-door') === null), 'the mark is used once');
  await page.waitForFunction(() => !document.documentElement.classList.contains('from-door'), null, { timeout: 5000 }).catch(() => {});
  ok(await page.evaluate(() => !document.documentElement.classList.contains('from-door')), 'and the white is gone within two seconds');
  await page.reload({ waitUntil: 'load' });
  ok(await page.evaluate(() => !document.documentElement.classList.contains('from-door')), 'a reload does not repeat it');
  await ctx.close();
}

/* ------------------------------------------------------------------ scripting off */
section('scripting off');
{
  const { ctx, page } = await open('/heaven/', { javaScriptEnabled: false });
  ok(await page.locator('#screen h2').first().isVisible(), 'the post is readable');
  const plain = await page.locator('#grid').evaluate((e) => getComputedStyle(e).display === 'none').catch(() => false);
  ok(plain, 'as a plain page (no frame that needs fitting)');
  await page.click('.key[data-key="links"]'); await page.waitForLoadState('load');
  ok(new URL(page.url()).pathname === root + '/heaven/links/' && await page.locator('#screen .shelf li').count() >= 1, 'the menu works as ordinary links');
  await page.goto(base + '/heaven/', { waitUntil: 'load' });
  await page.click('details.popup summary');
  ok(await page.locator('details.popup .fallback').first().isVisible(), 'a pop-up opens in place');
  ok(await page.locator('a.exit').isVisible(), 'EXIT is there');
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed (${useWebkit ? 'WebKit' : 'Chromium'})`);
process.exit(fail ? 1 : 0);
