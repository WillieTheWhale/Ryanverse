// Creates a post through the Keystatic UI and checks the file on disk.
//   node prototypes/hosting-check/drive.mjs [baseUrl]   (run from the repo root so it finds playwright)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] || 'http://127.0.0.1:4401';
const here = fileURLToPath(new URL('.', import.meta.url));
const title = 'Drive Test ' + Date.now().toString(36);
const slug = title.toLowerCase().replace(/\s+/g, '-');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.url().includes('/api/keystatic') && r.status() >= 400) errs.push(`api ${r.status()} ${r.url()}`); });
await page.goto(base + '/keystatic/collection/posts/create', { waitUntil: 'networkidle' });
await page.getByLabel('Title').first().fill(title);
await page.screenshot({ path: here + 'shots/create-form.png' });
await page.getByRole('button', { name: 'Create' }).click();
await page.waitForURL(/\/item\//, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.screenshot({ path: here + 'shots/after-create.png' });
const file = here + `src/content/posts/${slug}.mdoc`;
console.log('url after create:', page.url());
console.log('file exists:', existsSync(file), file.replace(here, ''));
if (existsSync(file)) console.log(readFileSync(file, 'utf8'));
if (errs.length) console.log('errors:\n' + errs.join('\n'));
await browser.close();
