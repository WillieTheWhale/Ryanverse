#!/usr/bin/env node
// Accessibility checks against a running build (WCAG 2.2 AA is the target).
//
//   node scripts/a11y.mjs http://127.0.0.1:4330 [--only axe,keys,targets,motion] [--page /research/]
//
//   axe      Deque's axe-core rules tagged WCAG 2.0, 2.1 and 2.2, levels A and AA, on every page at laptop and phone
//            size; on the blog also in two small desk windows, in its plain version and with a window open
//   keys     Tab through every page: each stop must be on screen, not covered, and look different with the focus
//   targets  every control takes presses over at least 24 x 24 px (2.5.8), measured as the area that really answers
//            a press; a link or button inside a line of text is exempt, and so is a small control with nothing
//            else within 24 px of its middle
//   motion   with "reduce motion" set, two pictures of the page taken 1.5 s apart are the same, and no animated
//            GIF is on show
//
// A machine can check only part of WCAG. This does not replace reading the pages with a screen reader.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) || '').replace(/\/$/, '');
if (!base) { console.error('usage: a11y.mjs <base url> [--only axe,keys,targets,motion] [--page /path/]'); process.exit(2); }
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : ['axe', 'keys', 'targets', 'motion'];
const onePage = args.includes('--page') ? args[args.indexOf('--page') + 1] : null;
const AXE = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'axe-core', 'axe.min.js');
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${extra ? '\n         ' + extra : ''}`); } };
const list = (items, n = 8) => items.slice(0, n).join('\n         ') + (items.length > n ? `\n         … and ${items.length - n} more` : '');

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const SIZES = {
  laptop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  // two small desk windows: the blog's machine is drawn under life size in them (zoom 0.87 and 0.74)
  'small laptop': { viewport: { width: 1024, height: 640 } },
  'smallest desk': { viewport: { width: 880, height: 520 } },
};

// the pages: the front's from its menu, the blog's from its keys
let FRONT = ['/'], BLOG = ['/heaven/'];
{
  const ctx = await browser.newContext(SIZES.laptop), page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  FRONT = [...new Set(['/', ...await page.evaluate(() => [...document.querySelectorAll('nav a[href^="/"], footer a[href^="/"]')].map((a) => new URL(a.href).pathname).filter((p) => !/^\/heaven|\.[a-z0-9]+$/i.test(p)))])];
  await page.goto(base + '/heaven/', { waitUntil: 'load' });
  BLOG = [...new Set(['/heaven/', ...await page.evaluate(() => [...document.querySelectorAll('a[href^="/heaven/"]')].map((a) => new URL(a.href).pathname).filter((p) => !/\.[a-z0-9]+$/i.test(p)))])];
  await ctx.close();
}
FRONT.push('/no-such-page/');
const PAGES = onePage ? [onePage] : [...FRONT, ...BLOG];
const isBlog = (p) => p.startsWith('/heaven');

const noReadme = () => { try { sessionStorage.setItem('rp-readme', '1'); } catch {} };
// the blog's plain version is what a browser with scripting off is given; ?lr shows it with scripting on, which the tools need
const plainOn = { init: noReadme, plain: true };
async function open(size, path, { init, plain, ...extra } = {}) {
  const ctx = await browser.newContext({ ...SIZES[size], ...extra });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  await page.goto(base + path + (plain ? '?lr' : ''), { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  return { ctx, page };
}

/* ------------------------------------------------------------------ axe */
async function axe(page, label) {
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations', 'incomplete'] });
    const brief = (v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, where: v.nodes.slice(0, 3).map((n) => n.target.join(' ')), why: (v.nodes[0]?.failureSummary || '').replace(/\s+/g, ' ').slice(0, 220) });
    return { violations: r.violations.map(brief), incomplete: r.incomplete.map((v) => ({ id: v.id, n: v.nodes.length })) };
  });
  ok(res.violations.length === 0, `${label}: no violations`, res.violations.map((v) => `${v.id} (${v.impact}, ${v.n}): ${v.where.join(' | ')} :: ${v.why}`).join('\n         '));
  return res.incomplete;
}
if (only.includes('axe')) {
  console.log('\naxe rules (WCAG 2.0, 2.1, 2.2; A and AA)');
  const unsure = new Map();
  const run = async (size, path, label, opts) => { const { ctx, page } = await open(size, path, opts); for (const i of await axe(page, label)) unsure.set(i.id, (unsure.get(i.id) || 0) + i.n); await ctx.close(); };
  for (const size of ['laptop', 'phone']) for (const path of PAGES) await run(size, path, `${size} ${path}`, isBlog(path) ? { init: noReadme } : {});
  if (!onePage) {
    for (const size of ['small laptop', 'smallest desk']) for (const path of ['/', '/heaven/', '/heaven/music/']) await run(size, path, `${size} ${path}`, isBlog(path) ? { init: noReadme } : {});
    // the blog's other states (the scripting-off version has the same markup and rules as the plain version; axe itself needs scripting)
    for (const size of ['laptop', 'phone']) {
      for (const path of BLOG) await run(size, path, `${size} ${path} in the plain version`, plainOn);
      await run(size, '/heaven/', `${size} /heaven/ with its window open`);                 // the Notepad window that opens on arrival
    }
  }
  if (unsure.size) console.log(`  note axe could not decide these by itself (to be looked at by a person): ${[...unsure].map(([id, n]) => `${id} x${n}`).join(', ')}`);
}

/* ------------------------------------------------------------------ keyboard */
if (only.includes('keys')) {
  console.log('\nkeyboard: every Tab stop is on screen, not covered, and looks different when it has the focus');
  // what an element and the things around it look like
  const PAINT = `(el) => {
    const one = (e, pseudo) => { const c = getComputedStyle(e, pseudo); return [c.outlineStyle, c.outlineWidth, c.outlineColor, c.outlineOffset, c.boxShadow, c.borderTopColor, c.borderBottomColor, c.borderTopWidth, c.backgroundColor, c.backgroundImage, c.color, c.textDecorationLine, c.opacity, c.visibility, c.filter, c.transform].join('~'); };
    return [el, el.parentElement, el.closest('label'), el.nextElementSibling, ...el.querySelectorAll('*')].filter(Boolean).slice(0, 14).map((e) => one(e) + '|' + one(e, '::before') + '|' + one(e, '::after')).join('#');
  }`;
  async function walk(size, path, label, opts) {
    const { ctx, page } = await open(size, path, opts);
    const stops = [], bad = [];
    for (let i = 0; i < 160; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(140);
      const read = () => page.evaluate((paintSrc) => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.querySelector?.('img')?.alt || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const top = cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight ? document.elementFromPoint(cx, cy) : null;
        // seen: its middle is on screen and it (or its label, for a control drawn by a stand-in) is what is on top there
        const seen = !!top && (top === el || el.contains(top) || top.contains(el) || !!top.closest('label')?.contains(el) || !!el.closest('label')?.contains(top));
        window.__a11yEl = el;
        return { key: el.tagName + '|' + (el.id || '') + '|' + name + '|' + Math.round(r.left + scrollX) + ',' + Math.round(r.top + scrollY), tag: el.tagName.toLowerCase(), name, seen, paint: (0, eval)(paintSrc)(el) };
      }, PAINT);
      let s = await read();
      if (!s) { if (stops.length) break; continue; }
      if (!s.seen) { await page.waitForTimeout(750); s = await read(); }          // a smooth scroll may still be bringing it in
      if (stops.includes(s.key)) break;                                             // back at the first stop
      stops.push(s.key);
      // the same element without the focus, once any transition has run; then the focus goes back
      await page.evaluate(() => window.__a11yEl.blur());
      await page.waitForTimeout(260);
      const plain = await page.evaluate((paintSrc) => { const el = window.__a11yEl, v = (0, eval)(paintSrc)(el); el.focus({ preventScroll: true }); return v; }, PAINT);
      if (!s.seen) bad.push(`off screen or covered: <${s.tag}> "${s.name}"`);
      else if (plain === s.paint) bad.push(`looks the same with and without the focus: <${s.tag}> "${s.name}"`);
    }
    ok(stops.length > 0 && bad.length === 0, `${label}: ${stops.length} stops`, list(bad));
    await ctx.close();
  }
  for (const path of PAGES) await walk('laptop', path, `laptop ${path}`, isBlog(path) ? { init: noReadme } : {});
  if (!onePage) {
    await walk('small laptop', '/heaven/', 'small laptop /heaven/', { init: noReadme });
    await walk('laptop', '/heaven/', 'laptop /heaven/ with its window open');
    await walk('laptop', '/heaven/', 'laptop /heaven/ in the plain version', plainOn);
    await walk('laptop', '/heaven/guestbook/', 'laptop /heaven/guestbook/ in the plain version', plainOn);
  }
}

/* ------------------------------------------------------------------ target size */
if (only.includes('targets')) {
  console.log('\ntarget size: every control takes presses over 24 x 24 px, is inside a line of text, or has nothing else within 24 px of its middle');
  const measure = () => {
    const SEL = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role="button"], [role="radio"], [role="slider"], [role="tab"], [tabindex]:not([tabindex="-1"])';
    const out = { small: [], skipped: 0, n: 0 };
    const ctrlOf = (t) => t?.closest?.(SEL) || t?.closest?.('label')?.querySelector?.('input, select, textarea') || null;
    const found = [];
    for (const el of document.querySelectorAll(SEL)) {
      const c = getComputedStyle(el);
      if (el.matches(':disabled') || c.display === 'none' || c.visibility === 'hidden' || c.pointerEvents === 'none' || el.closest('[hidden], [inert]')) continue;
      if (!el.matches('a, button, input, select, textarea, summary, [role]') && /auto|scroll/.test(c.overflowY)) continue;       // a scrolling region that takes the keyboard, not a thing to press
      if (!el.getClientRects().length) continue;
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const label = el.closest('label') || (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
      const mine = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t) || !!label?.contains(t)); };
      // the middle of what answers: the element's own, or its label's when the element is drawn by a stand-in
      let cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (!mine(cx, cy) && label) { const lr = label.getBoundingClientRect(); cx = lr.left + lr.width / 2; cy = lr.top + lr.height / 2; }
      if (!mine(cx, cy)) { out.skipped++; continue; }                        // covered or off screen: nothing to press here now
      out.n++;
      // how far from the middle a press still lands on it, in quarter pixels (out to 40 px, which is plenty)
      const reach = (dx, dy) => { let n = 0; while (n < 160 && mine(cx + dx * (n + 1) / 4, cy + dy * (n + 1) / 4)) n++; return n / 4; };
      const w = Math.round((reach(-1, 0) + reach(1, 0) + .25) * 4) / 4, h = Math.round((reach(0, -1) + reach(0, 1) + .25) * 4) / 4;
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.querySelector?.('img')?.alt || el.className || '').toString().trim().replace(/\s+/g, ' ').slice(0, 30);
      const rec = { el, cx, cy, w, h, name, tag: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''), small: w < 23.75 || h < 23.75, why: '' };      // a quarter pixel of give: the edge itself cannot be sampled
      if (rec.small) {
        // exempt: in a line of text (its size is set by the line)
        const inline = c.display.startsWith('inline') && [...(el.parentElement?.childNodes || [])].some((n) => n !== el && !(n.nodeType === 1 && n.matches(SEL)) && (n.textContent || '').trim().length > 1);
        if (inline) rec.small = false;
        else {
          // exempt: nothing else that can be pressed within 12 px of its middle
          for (let a = 0; a < 360 && !rec.why; a += 20) for (const rad of [6, 12]) {
            const t = ctrlOf(document.elementFromPoint(cx + rad * Math.cos(a * Math.PI / 180), cy + rad * Math.sin(a * Math.PI / 180)));
            if (t && t !== el && !el.contains(t) && !t.contains(el)) { rec.why = `"${(t.getAttribute('aria-label') || t.textContent || t.className || '').toString().trim().replace(/\s+/g, ' ').slice(0, 24)}" is within 12 px`; break; }
          }
        }
        // remember where it is on the page, to compare with the other small ones
        let scroller = null;
        for (let e = el.parentElement; e && !scroller; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight) scroller = e;
        rec.scroller = scroller;
        rec.px = cx + scrollX; rec.py = cy + scrollY + (scroller ? scroller.scrollTop : 0);
      }
      found.push(rec);
    }
    // two small ones closer than 24 px to each other (their 24 px circles would meet)
    const smalls = found.filter((f) => f.small);
    for (const a of smalls) {
      if (a.why) continue;
      for (const b of smalls) {
        if (a === b || a.scroller !== b.scroller) continue;
        if (Math.hypot(a.px - b.px, a.py - b.py) < 24) { a.why = `"${b.name}" is also small and its middle is under 24 px away`; break; }
      }
    }
    out.small = smalls.filter((f) => f.why).map((f) => `<${f.tag}> "${f.name}" takes presses over ${f.w} x ${f.h} px; ${f.why}`);
    out.lonely = smalls.filter((f) => !f.why).length;
    return out;
  };
  const check = async (size, path, label, opts) => {
    const { ctx, page } = await open(size, path, opts);
    const m = await page.evaluate(measure);
    ok(m.small.length === 0, `${label}  (${m.n} controls${m.lonely ? `, ${m.lonely} small but with room around` : ''}${m.skipped ? `, ${m.skipped} covered or out of reach` : ''})`, list(m.small, 10));
    await ctx.close();
  };
  for (const size of ['phone', 'laptop', 'small laptop', 'smallest desk']) for (const path of PAGES) await check(size, path, `${size} ${path}`, isBlog(path) ? { init: noReadme } : {});
  if (!onePage) {
    for (const size of ['phone', 'laptop']) {
      await check(size, '/heaven/', `${size} /heaven/ with its window open`);
      for (const path of BLOG) await check(size, path, `${size} ${path} in the plain version`, plainOn);
    }
  }
}

/* ------------------------------------------------------------------ reduced motion */
if (only.includes('motion')) {
  console.log('\nreduced motion: two pictures 1.5 s apart are the same, and no animated GIF is on show');
  const frames = new Map();
  const gifFrames = async (ctx, url) => {
    if (!frames.has(url)) {
      const b = await (await ctx.request.get(url)).body(); let n = 0;
      for (let i = 0; i + 2 < b.length; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9 && b[i + 2] === 0x04) n++;
      frames.set(url, n);
    }
    return frames.get(url);
  };
  for (const size of ['laptop', 'phone']) {
    for (const path of PAGES) {
      const { ctx, page } = await open(size, path, { reducedMotion: 'reduce', init: isBlog(path) ? noReadme : undefined });
      await page.waitForTimeout(2500);
      const bad = [];
      const a = await sharp(await page.screenshot()).raw().toBuffer({ resolveWithObject: true });
      await page.waitForTimeout(1500);
      const b = await sharp(await page.screenshot()).raw().toBuffer({ resolveWithObject: true });
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const ch = a.info.channels, W = a.info.width;
      for (let i = 0; i < a.data.length; i += ch) {
        if (Math.abs(a.data[i] - b.data[i]) > 6 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 6 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 6) {
          const p = i / ch, x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 >= 0) {
        const dpr = a.info.width / SIZES[size].viewport.width;
        const at = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className ? '.' + String(e.className).split(' ')[0] : '') : '?'; }, [(x0 + x1) / 2 / dpr, (y0 + y1) / 2 / dpr]);
        bad.push(`something changed between the two pictures at ${Math.round(x0 / dpr)},${Math.round(y0 / dpr)} to ${Math.round(x1 / dpr)},${Math.round(y1 / dpr)} (on top there: ${at})`);
      }
      const gifs = await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /\.gif(\?|$)/.test(i.currentSrc || i.src) && getComputedStyle(i).display !== 'none' && getComputedStyle(i).visibility !== 'hidden' && i.getBoundingClientRect().width > 0).map((i) => i.currentSrc || i.src));
      for (const g of new Set(gifs)) if (await gifFrames(ctx, g) > 1) bad.push(`an animated GIF is on show: ${g.split('/').pop()}`);
      const live = await page.evaluate(() => document.documentElement.classList.contains('live'));
      if (live) bad.push('the live forest is running');
      ok(bad.length === 0, `${size} ${path}`, list(bad));
      await ctx.close();
    }
  }
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
