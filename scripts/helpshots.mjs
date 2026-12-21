#!/usr/bin/env node
// Takes the pictures for the How to page (src/pages/edit/help.astro) from the built site, with a ring around the thing to
// press. Run it again when the forms change:   npm run build && node scripts/helpshots.mjs && npm run build
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const PORT = 4338, base = `http://127.0.0.1:${PORT}`, dir = mkdtempSync(join(tmpdir(), 'helpshots-'));
const env = { ...process.env, SITE_DB: join(dir, 'site.db'), HOST: '127.0.0.1', PORT: String(PORT) };
delete env.TURSO_DATABASE_URL;
execFileSync('node', ['scripts/invite.mjs', 'pictures', 'Ryan', base], { env });
const link = readFileSync('private/invite-pictures.txt', 'utf8').trim(); rmSync('private/invite-pictures.txt');
const server = spawn('node', ['dist/server/entry.mjs'], { env, stdio: 'ignore' }); process.on('exit', () => server.kill());
for (let i = 0; i < 80 && !(await fetch(base + '/robots.txt').then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 2 }), page = await ctx.newPage();
ctx.setDefaultTimeout(7000);
const wait = (ms) => page.waitForTimeout(ms);
async function shot(name, ring, clip) {
  if (ring) { const b = await ring.boundingBox(); await page.evaluate(([x, y, w, h]) => { const r = document.createElement('div'); r.id = 'ring'; r.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;left:${x - 9}px;top:${y - 7}px;width:${w + 18}px;height:${h + 14}px;border:4px solid #D6249F;border-radius:14px;box-sizing:border-box`; document.documentElement.append(r); }, [b.x, b.y, b.width, b.height]); }
  await sharp(await page.screenshot({ clip })).webp({ quality: 82 }).toFile(`src/desk/help/${name}.webp`);
  await page.evaluate(() => document.getElementById('ring')?.remove());
}
try {
  await fetch(base + '/api/guestbook/', { method: 'POST', headers: { Origin: base, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' }, body: '{}' });
  const guest = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36' }), g = await guest.newPage();
  await g.goto(base + '/heaven/guestbook/'); await g.locator('form [name=name]').fill('A visitor'); await g.locator('form [name=message]').fill('Example message. It took me a while to find the door.'); await g.waitForTimeout(4200); await g.locator('form button[type=submit]').first().click(); await g.waitForTimeout(700); await guest.close();
  await page.goto(link); await page.locator('#password').fill(randomBytes(12).toString('hex')); await page.getByRole('button').click(); await page.waitForURL('**/edit/?hello');
  await page.goto(base + '/edit/messages/'); await shot('board', null, { x: 0, y: 0, width: 1100, height: 400 });
  await page.goto(base + '/edit/'); await page.evaluate(() => [...document.querySelectorAll('h2')].find((h) => h.textContent === 'The main pages').scrollIntoView()); await wait(100);
  await shot('desk', page.locator('a[href="/keystatic/singleton/home"]'), { x: 60, y: 0, width: 980, height: 330 });
  await page.locator('a[href="/keystatic/singleton/home"]').click(); await page.getByRole('textbox', { name: 'Line under the name' }).waitFor(); await wait(700);
  await page.getByRole('textbox', { name: 'Line under the name' }).press('End'); await page.keyboard.type(' '); await page.keyboard.press('Backspace'); await wait(200);
  await page.evaluate(() => { for (const e of document.querySelectorAll('.room *')) if (e.scrollTop) e.scrollTop = 0; }); await wait(200);
  await shot('text', page.getByRole('button', { name: 'Save', exact: true }), { x: 0, y: 0, width: 1100, height: 480 });
  await page.goto(base + '/keystatic/collection/posts/create'); await page.getByRole('textbox', { name: 'Title', exact: true }).waitFor(); await wait(500);
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('An example'); await page.locator('.ProseMirror').first().click(); await page.keyboard.type('This is what a post looks like while you write it.'); await page.keyboard.press('Enter');
  const plus = page.locator('#keystatic-main-panel button[aria-haspopup]').last(); await plus.click(); await page.getByRole('menuitem', { name: 'Photo' }).waitFor(); await wait(500);
  await shot('plus', plus, { x: 0, y: 0, width: 1100, height: 520 });
  await page.getByRole('menuitem', { name: 'Photo' }).click(); await page.getByRole('button', { name: 'Edit' }).last().click(); await wait(300);
  const fc = page.waitForEvent('filechooser'); await page.getByRole('dialog').getByRole('button', { name: 'Choose file' }).click(); await (await fc).setFiles('public/heaven/photos/demo-everything-a-post-can-do/desk-at-night.jpg');
  await page.getByRole('dialog').getByRole('textbox', { name: 'Caption' }).fill('my desk, late'); await wait(500);
  await shot('photo', page.getByRole('dialog').getByRole('button', { name: 'Done' }), { x: 0, y: 0, width: 1100, height: 700 });
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click(); await wait(400);
  await shot('create', page.getByRole('button', { name: 'Create', exact: true }), { x: 0, y: 0, width: 1100, height: 400 });
  console.log('[helpshots] 6 pictures in src/desk/help/');
} finally { await browser.close(); server.kill(); rmSync(dir, { recursive: true, force: true }); }
