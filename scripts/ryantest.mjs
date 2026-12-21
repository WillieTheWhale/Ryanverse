#!/usr/bin/env node
// Does what Ryan would do, with a browser, on the built site: opens the invitation, chooses a password, changes the
// home page, writes a post with a photo, adds a page, changes a role and a heading, reads the message board, looks at
// the visitors, undoes a change, signs out. After every save it looks at the site as a visitor who is not signed in.
//
//   npm run build && node scripts/ryantest.mjs [folder for pictures]
//
// It starts its own server with an empty database of its own, and removes both at the end. Nothing in the project changes.
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const PORT = 4337, base = `http://127.0.0.1:${PORT}`;
const shots = process.argv[2]; if (shots) mkdirSync(shots, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'ryantest-'));
const env = { ...process.env, SITE_DB: join(dir, 'site.db'), HOST: '127.0.0.1', PORT: String(PORT) };
delete env.TURSO_DATABASE_URL; delete env.VERCEL;
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${extra ? '  -> ' + String(extra).slice(0, 300) : ''}`); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 6000) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(100); } return false; }

const invite = () => { execFileSync('node', ['scripts/invite.mjs', 'tester', 'Tester', base], { env, stdio: 'pipe' }); const link = readFileSync('private/invite-tester.txt', 'utf8').trim(); rmSync('private/invite-tester.txt'); return link; };
const firstLink = invite();
const server = spawn('node', ['dist/server/entry.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
process.on('exit', () => server.kill());
let log = ''; server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));
await until(() => fetch(base + '/robots.txt').then((r) => r.ok, () => false), 10000);

const browser = await chromium.launch();
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const ryan = await browser.newContext({ viewport: { width: 1280, height: 860 }, userAgent: UA, deviceScaleFactor: shots ? 2 : 1 });
const visitor = await browser.newContext({ viewport: { width: 1280, height: 860 }, userAgent: UA });
for (const c of [ryan, visitor]) c.setDefaultTimeout(7000);
const page = await ryan.newPage(), out = await visitor.newPage();
const errors = [];
for (const p of [page, out]) p.on('pageerror', (e) => errors.push(`${e.message} (at ${new URL(p.url()).pathname})`));
const picture = async (name, p = page) => { if (shots) await p.screenshot({ path: join(shots, name + '.png') }); };
/** what a visitor reads on a page */
const plain = async (path) => { const r = await fetch(base + path); return { status: r.status, html: await r.text().then((t) => t), get text() { return this.html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' '); } }; };
const pdf = async () => { writeFileSync(join(dir, 'cv.pdf'), Buffer.from(await (await fetch(base + '/cv.pdf')).arrayBuffer())); return execFileSync('pdftotext', ['-layout', join(dir, 'cv.pdf'), '-'], { encoding: 'utf8' }); };
const box = (name) => page.getByRole('textbox', { name, exact: true });
const press = async (name) => {
  const answer = page.waitForResponse((r) => r.url().endsWith('/api/keystatic/update'), { timeout: 15000 }); answer.catch(() => {});
  await page.getByRole('button', { name, exact: true }).first().click();
  const r = await answer; await wait(300); return r;
};
const desk = async (row, link) => { await page.goto(base + '/edit/'); await page.locator('.rows > li', { hasText: row }).getByRole('link', { name: link, exact: true }).first().click(); await page.waitForURL('**/keystatic/**'); };

try {
  console.log('\ngetting in');
  ok((await fetch(base + '/edit/', { redirect: 'manual' })).status === 303, 'the desk sends a stranger to the sign-in page');
  ok((await fetch(base + '/api/keystatic/update', { method: 'POST', headers: { 'no-cors': '1', Origin: base, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' }, body: '{"additions":[],"deletions":[]}' })).status === 401, 'a stranger cannot save');
  ok((await fetch(base + '/api/keystatic/tree')).status === 401, 'a stranger cannot read the files behind the site');
  await page.goto(firstLink);
  await page.getByText('Hello, Tester').waitFor();
  await picture('1-invite');
  const secret = randomBytes(9).toString('base64url');
  await page.locator('#password').fill('short'); await page.locator('#password').evaluate((e) => e.removeAttribute('minlength')); await page.getByRole('button').click();
  ok(await page.locator('#say').getByText('at least 10 characters').waitFor().then(() => true, () => false), 'a short password is refused in words');
  await page.locator('#password').fill(secret); await page.getByRole('button').click();
  await page.waitForURL('**/edit/?hello');
  ok(await page.getByText('Your password is saved.').isVisible(), 'the invitation leads to a password, and in');
  const cookie = (await ryan.cookies()).find((c) => c.name === 'desk');
  ok(cookie?.httpOnly && cookie.sameSite === 'Lax', 'the sign-in cookie cannot be read by scripts');
  const again = await browser.newContext(); const p2 = await again.newPage(); await p2.goto(firstLink);
  ok(await p2.getByText('does not work any more').waitFor({ timeout: 4000 }).then(() => true, () => false), 'the same invitation does not work twice'); await again.close();

  console.log('\nthe home page');
  await picture('2-desk');
  await desk('the line under your name', 'Edit');
  await box('Line under the name').waitFor(); await wait(400);
  await box('Line under the name').fill('Neuroscience, health policy and testing');
  const bio = page.locator('.ProseMirror').first(); await bio.click(); await page.keyboard.press('ControlOrMeta+ArrowDown'); await page.keyboard.type(' This sentence is new.');
  await picture('3-home');
  let r = await press('Save'); ok(r.ok(), 'saving works', await r.text().catch(() => ''));
  let now = await plain('/'); ok(now.text.includes('Neuroscience, health policy and testing') && now.text.includes('This sentence is new.'), 'a visitor sees the new line and the new sentence at once');
  await page.reload(); await box('Line under the name').waitFor(); ok((await box('Line under the name').inputValue()).endsWith('testing'), 'the editor shows it too after a reload');

  console.log('\na new headshot, straight from a phone');
  const photo = join(dir, 'IMG_2041.JPG');
  writeFileSync(photo, await sharp({ create: { width: 4032, height: 3024, channels: 3, background: '#7a8f6b', noise: { type: 'gaussian', mean: 120, sigma: 40 } } }).withExif({ IFD0: { Make: 'Apple' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 54/1 0/1' } }).jpeg({ quality: 90 }).toBuffer());
  const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Choose file' }).first().click(); await (await chooser).setFiles(photo); await wait(500);
  r = await press('Save'); ok(r.ok(), 'a 12-megapixel photo is taken', `${r.status()} ${await r.text().catch(() => '')}`);
  now = await plain('/'); const src = /<img[^>]+src="(\/media\/[0-9a-f]{40}\.jpg)"/.exec(now.html)?.[1];
  ok(src, 'the home page shows it');
  if (src) { const b = Buffer.from(await (await fetch(base + src)).arrayBuffer()), m = await sharp(b).metadata(); ok(Math.max(m.width, m.height) <= 1800 && !m.exif, `it was made smaller (${m.width}x${m.height}, ${Math.round(b.length / 1024)} KB) and no longer says where it was taken`, JSON.stringify({ exif: !!m.exif })); }

  console.log('\na blog post');
  await page.goto(base + '/edit/'); await page.getByRole('link', { name: 'Write a new post' }).click(); await page.waitForURL('**/create');
  await box('Title').waitFor(); await wait(400); await box('Title').fill('My first test');
  ok(await until(async () => (await box('Address').inputValue()) === 'my-first-test'), 'the address writes itself');
  await page.locator('.ProseMirror').first().click(); await page.keyboard.type('Hello from the test. '); await page.keyboard.press('ControlOrMeta+b'); await page.keyboard.type('Bold words.'); await page.keyboard.press('ControlOrMeta+b'); await page.keyboard.press('Enter');
  await page.locator('#keystatic-main-panel [role=toolbar] button[aria-haspopup], #keystatic-main-panel button[aria-haspopup]').last().click(); await page.getByRole('menuitem', { name: 'Photo' }).waitFor(); await picture('4-post-menu'); await page.getByRole('menuitem', { name: 'Photo' }).click(); await wait(500); await picture('4b-block');
  const inBlock = page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null);
  let pick = page.getByRole('dialog').getByRole('button', { name: 'Choose file' });
  if (!(await pick.count())) { await page.getByRole('button', { name: 'Edit' }).last().click().catch(() => {}); await wait(400); }
  await pick.first().click(); const fc = await inBlock; if (fc) await fc.setFiles(photo); await wait(500);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Caption' }).fill('A test photo'); await picture('5-post-photo');
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click(); await wait(300); await picture('6-post');
  r = await press('Create'); ok(r.ok(), 'the post is saved', await r.text().catch(() => ''));
  now = await plain('/heaven/posts/my-first-test/'); ok(now.status === 200 && now.text.includes('Hello from the test.') && now.html.includes('<strong>Bold words.</strong>') && now.text.includes('A test photo') && /\/media\/[0-9a-f]{40}\.jpg/.test(now.html), 'it is on the blog, with bold words, photo and caption', now.status);
  ok((await plain('/heaven/')).text.includes('My first test'), 'it is the first thing on the blog');
  ok((await plain('/heaven/archive/')).text.includes('My first test'), 'and in the archive');

  console.log('\nthe other words');
  await desk('Research', 'Edit the text'); await page.locator('.ProseMirror').first().waitFor(); await wait(400);
  await page.locator('.ProseMirror p').first().click(); await page.keyboard.press('Home'); await page.keyboard.type('Tested first. '); r = await press('Save');
  ok(r.ok() && (await plain('/research/')).text.includes('Tested first.'), 'the text of a page');
  await page.goto(base + '/edit/'); await page.getByText('The list of roles at the bottom (7)').click(); await picture('7-roles'); await page.locator('details[open] .also a').first().click(); await page.waitForURL('**/roles/item/**');
  await box('Place').waitFor(); await wait(400); await box('Place').fill('The Testing Lab'); r = await press('Save');
  ok(r.ok() && (await plain('/research/')).text.includes('The Testing Lab') && (await plain('/cv/')).text.includes('The Testing Lab') && (await pdf()).includes('The Testing Lab'), 'a role: on its page, on the CV, and in the CV as a PDF');
  await page.goto(base + '/edit/'); await page.locator('a[href="/keystatic/singleton/words"]').click(); await box('Heading at the bottom').waitFor(); await wait(400); await box('Heading at the bottom').fill('Write to me'); r = await press('Save');
  ok(r.ok() && (await plain('/')).text.includes('Write to me') && (await plain('/writing/')).text.includes('Write to me'), 'a heading, on every page');
  await page.goto(base + '/edit/'); await page.locator('a[href="/keystatic/singleton/machine"]').click(); await wait(1200);
  const inputs = page.locator('#keystatic-main-panel input[type=text]'); const first = await inputs.first().inputValue(); await inputs.first().fill(first + ' test'); r = await press('Save');
  ok(r.ok() && (await plain('/heaven/')).text.includes(first + ' test'), `a word on the blog's machine ("${first}")`);
  await desk('Your name, email and LinkedIn', 'Edit'); await box('Contact email').waitFor(); await wait(400); await box('Contact email').fill('tester@example.com'); r = await press('Save');
  ok(r.ok() && (await plain('/')).html.includes('mailto:tester@example.com'), 'a contact email');

  console.log('\na new page, and taking it away');
  await page.goto(base + '/edit/'); await page.locator('a[href="/keystatic/collection/pages/create"]').click(); await box('Title').waitFor(); await wait(400); await box('Title').fill('Cooking');
  await page.locator('.ProseMirror').first().click(); await page.keyboard.type('Bread.'); r = await press('Create');
  now = await plain('/cooking/'); ok(r.ok() && now.status === 200 && now.text.includes('Bread.') && (await plain('/')).html.includes('href="/cooking/"'), 'it exists and is in the menu');
  ok((await plain('/sitemap.xml')).html.includes('/cooking/'), 'search engines are told');
  await page.goto(base + '/keystatic/collection/pages/create'); await box('Title').waitFor(); await wait(400); await box('Title').fill('Heaven'); await page.locator('.ProseMirror').first().click(); await page.keyboard.type('x'); r = await press('Create');
  ok(r.status() === 422 && (await page.getByText('is used by the site itself').isVisible()), 'an address the site already uses is refused, in words', `${r.status()} ${await r.text().catch(() => '')}`); await picture('8-refused');
  await page.goto(base + '/keystatic/collection/pages/item/cooking'); page.once('dialog', (d) => d.accept()); await page.getByRole('button', { name: 'Delete entry…' }).click(); r = await press('Yes, delete');
  ok(r.ok() && (await plain('/cooking/')).status === 404 && !(await plain('/')).html.includes('href="/cooking/"'), 'deleted: gone from the site and the menu');

  console.log('\nthe message board');
  await out.goto(base + '/', { referer: 'https://www.linkedin.com/' }); await wait(700);
  await out.goto(base + '/heaven/guestbook/'); await out.locator('form [name=name]').fill('Ada'); await out.locator('form [name=message]').fill('I like the <b>forest</b>.'); await wait(4200); await out.locator('form [name=message]').press('Tab'); await out.locator('form.gb-form button[type=submit], form button[type=submit]').first().click(); await wait(800);
  ok(!(await plain('/api/guestbook/')).html.includes('Ada'), 'a new message does not show by itself');
  await page.goto(base + '/edit/'); ok(await page.getByText('1 new message is waiting for you.').isVisible(), 'the desk says one is waiting');
  await page.getByRole('link', { name: 'Read them' }).click(); await page.waitForURL('**/messages/'); await picture('9-messages');
  ok(await page.getByText('I like the <b>forest</b>.').isVisible(), 'it is shown as plain text');
  await page.getByRole('button', { name: 'Show it on the blog' }).click(); await page.getByText('That message is on the blog now.').waitFor();
  ok((await plain('/api/guestbook/')).html.includes('Ada'), 'after one press it is in the guest book');
  await page.goto(base + '/edit/messages/?status=approved'); await page.getByRole('button', { name: 'Delete it for good' }).click(); ok((await plain('/api/guestbook/')).html.includes('Ada'), 'deleting asks once more'); await page.getByRole('button', { name: 'Press again to delete it for good' }).click(); await page.getByText('That message is gone.').waitFor();
  ok(!(await plain('/api/guestbook/')).html.includes('Ada'), 'then it is gone');

  console.log('\nvisitors');
  await out.goto(base + '/research/'); await wait(700);
  await page.goto(base + '/'); await wait(500); await page.goto(base + '/edit/visitors/'); await picture('10-visitors');
  const sums = await page.locator('.sums li').first().innerText(); ok(/\b1\b/.test(sums) && /person/.test(sums), 'one person is counted, and the owner is not', sums);
  const all = await page.locator('main').innerText(); ok(/Research\s+1/.test(all) && /linkedin/i.test(all), 'the pages they opened and where they came from', all.slice(-400));
  await page.locator('#chart g').last().hover(); ok(/1 person/.test(await page.locator('#tip').innerText()), 'the chart says the number when pointed at');

  console.log('\nundo');
  await page.goto(base + '/edit/changes/'); await picture('11-undo');
  const homes = page.locator('.rows > li', { hasText: 'Home page' }); ok((await homes.count()) >= 2, 'the saves are listed', await page.locator('.rows').innerText());
  await homes.last().getByRole('button').click(); await page.getByText('Done.').waitFor();
  now = await plain('/'); ok(!now.text.includes('health policy and testing') && !now.text.includes('This sentence is new.'), 'the home page is what it was');
  await page.locator('.rows > li').first().getByRole('button').click(); await page.getByText('Done.').waitFor(); ok((await plain('/')).text.includes('health policy and testing'), 'and the undo can be undone');

  console.log('\non a phone');
  await page.setViewportSize({ width: 390, height: 800 });
  for (const p of ['/edit/', '/edit/messages/', '/edit/visitors/', '/edit/changes/', '/edit/help/']) { const res = await page.goto(base + p); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(res.ok() && over <= 0, `${p} fits`, `${res.status()} ${over}px too wide`); if (p === '/edit/') await picture('12-phone-desk'); }
  await page.goto(base + '/keystatic/collection/posts/create'); await box('Title').waitFor(); await wait(500); await picture('13-phone-post');
  ok(await page.getByRole('button', { name: 'Create' }).isVisible(), 'the post form can be used');
  await page.setViewportSize({ width: 1280, height: 860 });

  console.log('\nleaving');
  await page.goto(base + '/edit/'); await page.getByRole('button', { name: 'Sign out' }).click(); await page.waitForURL('**/edit/login/**');
  await page.goto(base + '/edit/visitors/'); ok(page.url().includes('/edit/login/'), 'signed out');
  await page.locator('#name').fill('Tester'); await page.locator('#password').fill('not the password'); await page.getByRole('button', { name: 'Sign in' }).click(); ok(await page.getByText('do not go together').isVisible(), 'a wrong password is refused'); await picture('14-login');
  await page.locator('#name').fill('Tester'); await page.locator('#password').fill(secret); await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL('**/edit/visitors/'); ok(true, 'the right one leads to the page that was asked for');
  const newLink = invite(); const c3 = await browser.newContext(); const p3 = await c3.newPage(); await p3.goto(newLink); await p3.locator('#password').fill(secret + '2'); await p3.getByRole('button').click(); await p3.waitForURL('**/edit/?hello');
  await page.goto(base + '/edit/'); ok(page.url().includes('/edit/login/'), 'a new password signs every other device out'); await c3.close();

  // After deleting an entry the editor (React) reports error 520, which means: it stumbled and put itself right.
  const real = errors.filter((e) => !/error #520/.test(e)); ok(real.length === 0, 'no script errors on any page', real.join(' | '));
  ok(!/error/i.test(log.replace(/refused a save.*/g, '')), 'nothing went wrong on the server', log.slice(-500));
} catch (e) { fail++; console.log('  STOPPED', String(e).slice(0, 900)); await page.screenshot({ path: join(shots ?? dir, 'stopped.png') }).catch(() => {}); console.log(log.slice(-600)); }
finally { await browser.close(); server.kill(); await wait(200); rmSync(dir, { recursive: true, force: true }); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
