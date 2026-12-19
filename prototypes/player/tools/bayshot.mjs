// Screenshot the prototype's right wing with the stand-in decks emptied, to see the bare bay.
import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:4500/prototypes/machine/index.html', { waitUntil: 'load' });
await p.waitForTimeout(800);
const r = await p.evaluate(() => {
  const bay = document.querySelector('.bay');
  const rc = bay.getBoundingClientRect();
  const m = document.getElementById('machine');
  return { bay: { x: rc.x, y: rc.y, w: rc.width, h: rc.height }, s: getComputedStyle(m).getPropertyValue('--s'), mw: getComputedStyle(m).getPropertyValue('--m-w'), mh: getComputedStyle(m).getPropertyValue('--m-h'), dpr: devicePixelRatio };
});
console.log(JSON.stringify(r));
await p.screenshot({ path: out + '/wing-with-standin.png', clip: { x: 1020, y: 60, width: 420, height: 780 } });
await p.evaluate(() => { for (const d of document.querySelectorAll('.bay .deck')) d.style.visibility = 'hidden'; });
await p.screenshot({ path: out + '/wing-bare.png', clip: { x: 1020, y: 60, width: 420, height: 780 } });
await b.close();
