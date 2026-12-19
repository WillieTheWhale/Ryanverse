#!/usr/bin/env node
// Opens a page and prints what went wrong while it loaded: failed requests, 4xx/5xx responses, console errors.
//   node scripts/heaven/probe.mjs <url> [--w 1440] [--h 900] [--eval "js"] [--wait 1200]
import { chromium } from 'playwright';
const a = process.argv.slice(2), url = a[0];
const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: +flag('w', 1440), height: +flag('h', 900) } })).newPage();
const bad = [];
page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
page.on('requestfailed', (r) => bad.push(`failed ${r.url()} ${r.failure()?.errorText ?? ''}`));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bad.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => bad.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(+flag('wait', 1200));
const ev = flag('eval', null);
if (ev) console.log(JSON.stringify(await page.evaluate(ev), null, 1));
console.log(bad.length ? bad.join('\n') : 'clean');
await browser.close();
