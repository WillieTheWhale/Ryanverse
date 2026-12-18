// Opens the "hello" post, edits the sticker block (size → Small, uploads an image), saves, prints the file.
//   node prototypes/hosting-check/drive-sticker.mjs [baseUrl] [imageToUpload]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const base = process.argv[2] || 'http://127.0.0.1:4401';
const here = fileURLToPath(new URL('.', import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
await page.goto(base + '/keystatic/collection/posts/item/hello', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Edit' }).first().click();
const dlg = page.getByRole('dialog');
await dlg.waitFor();
await page.screenshot({ path: here + 'shots/sticker-dialog.png' });
const upload = process.argv[3];
if (upload) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), dlg.getByRole('button', { name: 'Choose file' }).click()]);
  await chooser.setFiles(upload);
  await page.waitForTimeout(800);
}
await dlg.getByRole('button', { name: /Size|Large|Small/ }).first().click().catch(() => {});
await page.getByRole('option', { name: 'Small' }).click().catch((e) => console.log('select:', e.message));
await page.screenshot({ path: here + 'shots/sticker-dialog-2.png' });
await dlg.getByRole('button', { name: /Done|Save|Update/ }).click();
await page.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(2000);
console.log(readFileSync(here + 'src/content/posts/hello.mdoc', 'utf8'));
await browser.close();
