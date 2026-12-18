#!/usr/bin/env node
// Uses the editor at /keystatic the way Ryan would: adds a page, a role and a blog post, checks that each one
// shows up on the site (menu, page, CV, CV PDF, blog), then removes them again and checks that they are gone.
//   node scripts/editortest.mjs http://127.0.0.1:4321      (the edit-mode dev server: npm run edit)
// It writes screenshots for EDITING.md into screenshots/editor/. It leaves content/ as it found it.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const base = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('usage: editortest.mjs <base url of the edit-mode dev server>'); process.exit(2); }
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(root, 'screenshots/editor');
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${extra ? '  -> ' + extra : ''}`); } };
const text = async (path) => { const r = await fetch(base + path); return { status: r.status, body: await r.text() }; };
const plain = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
async function cvPdfText() {
  const dir = mkdtempSync(join(tmpdir(), 'cvpdf-'));
  try {
    const r = await fetch(base + '/cv.pdf');
    writeFileSync(join(dir, 'cv.pdf'), Buffer.from(await r.arrayBuffer()));
    return execFileSync('pdftotext', ['-layout', join(dir, 'cv.pdf'), '-'], { encoding: 'utf8' });
  } catch (e) { return `(could not read the PDF: ${e.message})`; } finally { rmSync(dir, { recursive: true, force: true }); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(200); } return false; }

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// A dev server reloads every open page when any file in the project is saved. Its channel for that is a WebSocket:
// answering it here keeps someone else's save (or a build step) from reloading the editor in the middle of a step.
await ctx.routeWebSocket(/.*/, () => {});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`${e.message} (at ${new URL(page.url()).pathname})`));
const field = (name) => page.getByRole('textbox', { name, exact: true });
async function create(collection) { await page.goto(`${base}/keystatic/collection/${collection}/create`, { waitUntil: 'load' }); await page.getByRole('button', { name: 'Create' }).waitFor(); }
async function save() { await page.getByRole('button', { name: 'Create' }).click(); await page.waitForURL(/\/item\//, { timeout: 15000 }); await wait(600); }
async function remove(collection, slug) {
  await page.goto(`${base}/keystatic/collection/${collection}/item/${slug}`, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Delete entry…' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await page.waitForURL((u) => !u.pathname.includes('/item/'), { timeout: 15000 });
  await wait(600);
}

/* ------------------------------------------------------------------ the editor opens */
console.log('\nthe editor');
await page.goto(`${base}/keystatic/`, { waitUntil: 'load' });
await page.getByText('Pages (tabs)').first().waitFor({ timeout: 20000 });
ok(await page.getByText('Blog posts').first().isVisible(), 'opens and lists the collections');
await page.screenshot({ path: join(shots, '1-dashboard.png') });

/* ------------------------------------------------------------------ a new tab */
console.log('\na new tab');
const PAGE = { title: 'Editor test tab', slug: 'editor-test-tab', file: join(root, 'content/pages/editor-test-tab.mdoc'), words: 'This page was made by the editor test.' };
if (existsSync(PAGE.file)) await remove('pages', PAGE.slug);          // left over from an interrupted run
await create('pages');
await field('Title').fill(PAGE.title);
await page.waitForFunction(() => document.querySelectorAll('input')[1]?.value === 'editor-test-tab', null, { timeout: 5000 }).catch(() => {});
await page.locator('.ProseMirror').first().click();
await page.keyboard.type(PAGE.words);
await page.screenshot({ path: join(shots, '2-new-page.png') });
await save();
ok(existsSync(PAGE.file), 'saving writes content/pages/editor-test-tab.mdoc');
ok(await until(async () => (await text('/editor-test-tab/')).status === 200), 'the page is on the site at once, without a restart');
const made = await text('/editor-test-tab/');
ok(plain(made.body).includes(PAGE.words), 'with the words that were typed');
ok(/<nav[\s\S]*Editor test tab[\s\S]*<\/nav>/.test((await text('/')).body), 'and the menu has the new tab');
const shot = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await shot.goto(base + '/editor-test-tab/', { waitUntil: 'load' }); await shot.waitForTimeout(2500);
await shot.screenshot({ path: join(shots, '3-new-page-on-site.png') }); await shot.close();
await remove('pages', PAGE.slug);
ok(!existsSync(PAGE.file), 'deleting it in the editor removes the file');
ok(await until(async () => (await text('/editor-test-tab/')).status === 404), 'the page is gone from the site');
ok(!/Editor test tab/.test((await text('/')).body), 'and from the menu');

/* ------------------------------------------------------------------ a new role */
console.log('\na new role');
const ROLE = { title: 'Editor Test Role', slug: 'editor-test-role', place: 'Editor Test Lab', file: join(root, 'content/roles/editor-test-role.yaml') };
if (existsSync(ROLE.file)) await remove('roles', ROLE.slug);
const before = await cvPdfText();
await create('roles');
await field('Title').fill(ROLE.title);
await field('Place').fill(ROLE.place);
await field('Started').fill('2026-01');
await field('Ended').fill('2026-03');
await field('Description').fill('Made by the editor test. It will be removed again.');
// "Also list on this page": a search box that lists the pages
const also = page.getByRole('combobox', { name: 'Also list on this page' });
await also.scrollIntoViewIfNeeded(); await also.click(); await wait(500); await also.pressSequentially('resea', { delay: 70 });   // the list matches the page's address
await page.getByRole('option').first().waitFor({ timeout: 10000 }); await page.getByRole('option').first().click();
await page.screenshot({ path: join(shots, '4-new-role.png'), fullPage: true });
await save();
ok(existsSync(ROLE.file), 'saving writes content/roles/editor-test-role.yaml');
ok(await until(async () => plain((await text('/cv/')).body).includes(ROLE.title)), 'the role is on the CV page');
ok(plain((await text('/research/')).body).includes(ROLE.title), 'and on the page it was filed under (Research)');
const withRole = await cvPdfText();
ok(withRole.includes(ROLE.title) && withRole.includes(ROLE.place), 'and in the CV PDF', withRole.slice(0, 120));
await remove('roles', ROLE.slug);
ok(!existsSync(ROLE.file), 'deleting it removes the file');
ok(await until(async () => !plain((await text('/cv/')).body).includes(ROLE.title)), 'the role is gone from the CV page');
const after = await cvPdfText();
ok(!after.includes(ROLE.title) && after === before, 'and the CV PDF reads exactly as before');

/* ------------------------------------------------------------------ a new blog post */
console.log('\na new blog post');
const POST = { title: 'Editor test post', slug: 'editor-test-post', file: join(root, 'content/posts/editor-test-post.mdoc'), words: 'A post made by the editor test, with a link.' };
if (existsSync(POST.file)) await remove('posts', POST.slug);
await create('posts');
await field('Title').fill(POST.title);
await page.locator('.ProseMirror').first().click();
await page.keyboard.type(POST.words);
await page.screenshot({ path: join(shots, '5-new-post.png') });
await save();
ok(existsSync(POST.file), 'saving writes content/posts/editor-test-post.mdoc');
ok(await until(async () => (await text('/heaven/posts/editor-test-post/')).status === 200), 'the post has its own page in the blog');
ok(plain((await text('/heaven/posts/editor-test-post/')).body).includes(POST.words), 'with the words that were typed');
ok(plain((await text('/heaven/archive/')).body).includes(POST.title), 'and it is in the archive');
ok(plain((await text('/heaven/')).body).includes(POST.title), 'and on the blog\'s first screen');
await remove('posts', POST.slug);
ok(!existsSync(POST.file), 'deleting it removes the file');
ok(await until(async () => (await text('/heaven/posts/editor-test-post/')).status === 404), 'the post is gone from the blog');

/* ------------------------------------------------------------------ the demo post opens in the editor with all its blocks */
console.log('\nthe demo post in the editor');
const demo = join(root, 'content/posts/demo-everything-a-post-can-do.mdoc');
const demoBefore = readFileSync(demo, 'utf8');
await page.goto(`${base}/keystatic/collection/posts/item/demo-everything-a-post-can-do`, { waitUntil: 'load' });
await page.locator('.ProseMirror').first().waitFor({ timeout: 20000 });
await wait(1500);
const editorText = await page.locator('.ProseMirror').first().innerText();
ok(/Ordinary text/.test(editorText) && /Mood and song/.test(editorText), 'it opens with its text');
await page.screenshot({ path: join(shots, '6-demo-post-in-editor.png') });
ok(readFileSync(demo, 'utf8') === demoBefore, 'and opening it changes nothing on disk');

// Saving it must lose nothing a reader sees. The editor rewrites the file in its own layout and drops any picture
// it cannot find in the post's own folder, so the test compares the post as the blog draws it, before and after.
const drawn = async () => {
  const p = await ctx.newPage();
  await p.goto(base + '/heaven/posts/demo-everything-a-post-can-do/', { waitUntil: 'load' });
  const html = (await p.locator('#screen .page').first().innerHTML()).replace(/\s+/g, ' ');
  await p.close();
  return html;
};
const drawnBefore = await drawn();
try {
  const mood = field('Mood');
  const was = await mood.inputValue();
  await mood.fill(was + ' (saved by the test)');
  await page.getByRole('button', { name: 'Save' }).click();
  ok(await until(() => readFileSync(demo, 'utf8').includes('(saved by the test)')), 'saving it writes the file');
  await wait(2500);   // the editor reloads the entry after a save; typing before that is thrown away
  await field('Mood').fill(was);
  await page.getByRole('button', { name: 'Save' }).click();
  ok(await until(() => !readFileSync(demo, 'utf8').includes('(saved by the test)')), 'saving it again puts the mood back');
  await wait(800);
  const drawnAfter = await drawn();
  let at = 0; while (at < drawnBefore.length && drawnBefore[at] === drawnAfter[at]) at++;
  ok(drawnBefore === drawnAfter, 'a save through the editor loses nothing: the post is drawn exactly as before',
    drawnBefore === drawnAfter ? '' : `first difference: ...${drawnAfter.slice(Math.max(0, at - 80), at + 120)}...`);
} finally {
  writeFileSync(demo, demoBefore);   // the file goes back exactly as it was, whatever happened
}

// the menu of blocks, for EDITING.md
await page.goto(`${base}/keystatic/collection/posts/create`, { waitUntil: 'load' });
await page.locator('.ProseMirror').first().waitFor({ timeout: 20000 });
await wait(600);
await page.locator('button[aria-haspopup="true"]:not([aria-label])').last().click();
await page.getByRole('menuitem').first().waitFor({ timeout: 5000 });
const blocks = await page.getByRole('menuitem').evaluateAll((els) => els.map((e) => e.textContent.trim()));
ok(['Sticker', 'Photo', 'Old web GIF', 'Scrolling text', 'Pop-up window', 'Dialog that talks back', 'Small web button', 'Rainbow text']
  .every((name) => blocks.some((b) => b.startsWith(name))), 'a new post offers all eight blocks', blocks.map((b) => b.slice(0, 18)).join(', '));
await page.screenshot({ path: join(shots, '7-post-blocks-menu.png') });
await page.keyboard.press('Escape');

// After a delete the editor's own list redraws once with the entry already gone; React reports that it recovered.
// It comes from the editor library, the list is right afterwards, and nothing is lost. Anything else is a failure.
const recovered = errors.filter((e) => /React was able to recover/.test(e));
const real = errors.filter((e) => !recovered.includes(e));
ok(real.length === 0, 'no script errors in the editor', real.slice(0, 3).join(' | '));
if (recovered.length) console.log(`  note ${recovered.length} "React was able to recover" messages from the editor's list after a delete (harmless)`);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
