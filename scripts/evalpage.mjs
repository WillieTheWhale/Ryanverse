#!/usr/bin/env node
// Run a JS expression in a page and print the JSON result:  node scripts/evalpage.mjs <url> "<expression>" [--w 1440 --h 900 --wait 3000]
import { chromium } from 'playwright';
const a = process.argv.slice(2); const flag = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +flag('w', 1440), height: +flag('h', 900) } });
p.on('pageerror', e => console.error('pageerror:', e.message)); p.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
await p.goto(a[0], { waitUntil: 'load' }); await p.waitForTimeout(+flag('wait', 3000));
console.log(JSON.stringify(await p.evaluate(a[1]), null, 1)); await b.close();
