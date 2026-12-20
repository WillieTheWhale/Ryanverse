#!/usr/bin/env node
// Makes the copy of the built site that GitHub Pages serves.
//
//   npm run build                           the usual build (made for a domain's root)
//   npm run pages                           copies its static files to pages-dist/ and rewrites them for a base path
//   node scripts/pages.mjs --serve 4600     the same, then serves the copy at http://127.0.0.1:4600/Ryanverse/
//                                           (a request outside the base is answered 404 and printed: a missed rewrite)
//
// Why a rewrite: a project site on GitHub Pages lives under /<repository>/, here /Ryanverse/, while every address
// the site writes starts at the root (/heaven/, /forest/data/…). The source and the usual build stay as they are;
// this script prefixes the root addresses in the copy. PAGES_BASE (default /Ryanverse; "/" for none) and
// PAGES_ORIGIN (default https://williethewhale.github.io) change where the copy expects to live.
//
// What GitHub Pages does not have is server code, so in this copy:
//   - the visit counter shows dashes and the guest book says it is not running here. The copy is marked
//     <html data-static>; src/heaven/counter.ts and src/heaven/guestbook/guestbook.ts look for that and ask nothing;
//   - the guest book's admin page is left out.
// The copy also asks search engines not to list it (noindex on every page): it is a preview on a personal
// account, not Ryan's own address. Take that out below when the copy becomes the real site.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, '.cloudflare/output/v1/workers/default/assets');
const OUT = path.join(ROOT, 'pages-dist');
const baseName = (process.env.PAGES_BASE ?? 'Ryanverse').replace(/^\/+|\/+$/g, '');
const BASE = baseName ? '/' + baseName : '';                                    // "/Ryanverse", or "" for a root
const ORIGIN = (process.env.PAGES_ORIGIN || 'https://williethewhale.github.io').replace(/\/+$/, '');
const BUILT_FOR = (process.env.SITE_URL || 'https://example.invalid').replace(/\/+$/, '');   // the origin the build wrote
const NOINDEX = true;
const args = process.argv.slice(2);
const serveAt = args.includes('--serve') ? Number(args[args.indexOf('--serve') + 1]) || 4600 : 0;

if (!fs.existsSync(path.join(SRC, 'index.html'))) { console.error('pages: there is no build to copy. Run "npm run build" first.'); process.exit(1); }

/* ------------------------------------------------------------------ copy */
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
fs.rmSync(path.join(OUT, '_headers'), { force: true });                          // Cloudflare's file; GitHub does not read it
fs.rmSync(path.join(OUT, 'heaven', 'admin'), { recursive: true, force: true });   // needs the server
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');                               // or GitHub hides the folders that start with _
if (!fs.existsSync(path.join(OUT, '404.html')) && fs.existsSync(path.join(OUT, '404', 'index.html'))) fs.copyFileSync(path.join(OUT, '404', 'index.html'), path.join(OUT, '404.html'));
if (!fs.existsSync(path.join(OUT, '404.html'))) console.warn('pages: WARNING the build has no 404.html; GitHub will show its own page for unknown addresses');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const rel = (file) => path.relative(OUT, file).split(path.sep).join('/');

/* ------------------------------------------------------------------ the rules */
// The names an address on this site can start with: everything at the root of the build, and the server's /api.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = [...new Set([...fs.readdirSync(SRC).filter((n) => n !== '_headers'), 'api'])].sort((a, b) => b.length - a.length);
const NAME = `(?:${names.map(esc).join('|')})`;
const AFTER = '(?![A-Za-z0-9_~-]|\\.[A-Za-z0-9])';                               // the name ends here: /cv/ and /cv.pdf, not /cvs
const count = { html: 0, css: 0, js: 0, data: 0 };
const warnings = [];
const pre = (kind) => { count[kind]++; return BASE; };

// One address, as in href or src. Anything that starts at the root belongs to this site, known name or not.
const one = (v, kind = 'html') => (/^\/(?!\/)/.test(v) && !(BASE && (v === BASE || v.startsWith(BASE + '/'))) ? pre(kind) + v : v);
// A list of pictures with sizes, as in srcset.
const srcset = (v) => v.replace(/(^|[\s,])\/(?!\/)/g, (m, d) => d + pre('html') + '/');
// Text that may hold addresses among other things (a data- attribute with a list, or JSON): only the site's own names.
const LOOSE = new RegExp(`(^|[\\s,(>]|&quot;|&#34;|&#39;|&apos;|["'\`])\\/(${NAME})${AFTER}`, 'g');
const loose = (v, kind) => v.replace(LOOSE, (m, d, n) => `${d}${pre(kind)}/${n}`);
// Style sheets: url(/…) with or without quotes.
const css = (text, kind = 'css') => text.replace(/url\(\s*(["']?)\/(?!\/)/g, (m, q) => `url(${q}${pre(kind)}/`);
// Scripts: a quoted address that starts with one of the site's names, url(/…) inside a string, and ^\/name in a test.
const JS_QUOTED = new RegExp(`(["'\`])\\/(${NAME})${AFTER}`, 'g');
const JS_URL = new RegExp(`url\\(\\s*\\/(${NAME})${AFTER}`, 'g');
const JS_TEST = new RegExp(`\\^\\\\\\/(${NAME})(?![A-Za-z0-9_~-])`, 'g');
const JS_OTHER_TEST = new RegExp(`(?<!\\^)\\\\\\/(${NAME})(?![A-Za-z0-9_~.-])`, 'g');
// The bundler's own helper for loading a script's parts: function(e){return"/"+e}. The "/" is the site's root.
const VITE_BASE = /(function\((\w+)\)\{return\s*)(["'`])\/\3(\s*\+\s*\2\s*\})/g;
// A bare "/" anywhere else in a script is a separator or a shape test unless it is one of these, which mean the root.
const BARE = /(["'`])\/\1/g;
const BARE_OK = /(?:\.(?:endsWith|startsWith|split|join|indexOf|lastIndexOf|includes|replace|replaceAll)\(\s*|[=!]==?\s*|\+\s*)$/;   // a shape test, a separator, a comparison, or glue between two parts
function js(text, where, big = false) {
  if (!BASE) return text;
  const other = text.match(JS_OTHER_TEST);
  if (other && !big) warnings.push(`${where}: a test on an address that this script leaves alone: ${[...new Set(other)].join(' ')}`);
  let out = text.replace(JS_QUOTED, (m, q, n) => `${q}${pre('js')}/${n}`).replace(JS_URL, (m, n) => `url(${pre('js')}/${n}`);
  out = out.replace(JS_TEST, (m, n) => `^\\${pre('js')}\\/${n}`);
  let helper = 0;
  out = out.replace(VITE_BASE, (m, a, v, q, b) => { helper++; count.js++; return `${a}${q}${BASE}/${q}${b}`; });
  if (/__vite__mapDeps|__vitePreload/.test(out) && /function\(\w+\)\{return\s*["'`]\/["'`]\s*\+/.test(out) && !helper) warnings.push(`${where}: the bundler's base "/" was not found in its usual shape; scripts loaded late may be asked for at the root`);
  if (!big) {
    for (const m of out.matchAll(BARE)) {
      const before = out.slice(Math.max(0, m.index - 40), m.index);
      if (!BARE_OK.test(before)) warnings.push(`${where}: a bare "/" to check by hand: …${before.slice(-30)}${m[0]}${out.slice(m.index + 3, m.index + 20)}…`);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ pages */
const ONE = new Set(['href', 'src', 'poster', 'action', 'formaction', 'data', 'cite', 'ping', 'manifest', 'xlink:href']);
const LIST = new Set(['srcset', 'imagesrcset']);
const TEXT_ONLY = new Set(['data-say']);                                         // words the machine says, not addresses
function attributes(tag, body) {
  if (!BASE) return body;
  return body.replace(/([^\s"'<>\/=]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)')/g, (whole, name, eq, dq, sq) => {
    const q = dq !== undefined ? '"' : "'", v = dq !== undefined ? dq : sq, n = name.toLowerCase();
    let next = v;
    if (ONE.has(n)) next = one(v);
    else if (LIST.has(n)) next = srcset(v);
    else if (n === 'style') next = css(v, 'html');
    else if (n === 'content') next = /^\d+\s*;\s*url\s*=/i.test(v) ? v.replace(/(url\s*=\s*['"]?)\/(?!\/)/i, (m, a) => a + pre('html') + '/') : loose(v, 'html');
    else if (n.startsWith('data-') && !TEXT_ONLY.has(n)) next = loose(v, 'html');
    return next === v ? whole : `${name}${eq}${q}${next}${q}`;
  });
}
const TOKEN = /<!--[\s\S]*?-->|<script\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/script>|<style\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/style>|<([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
function page(text, where) {
  let out = text.replace(TOKEN, (whole, sAttr, sBody, cAttr, cBody, tag, body) => {
    if (sAttr !== undefined) return `<script${attributes('script', sAttr)}>${/\bsrc\s*=/.test(sAttr) ? sBody : js(sBody, `${where} (script in the page)`)}</script>`;
    if (cAttr !== undefined) return `<style${attributes('style', cAttr)}>${BASE ? css(cBody, 'html') : cBody}</style>`;
    if (tag !== undefined) return `<${tag}${attributes(tag.toLowerCase(), body)}>`;
    return whole;                                                                 // a comment
  });
  // the mark the scripts look for, and the request to search engines
  out = out.replace(/<html\b([^>]*)>/i, (m, a) => (/\bdata-static\b/.test(a) ? m : `<html${a} data-static>`));
  if (NOINDEX) {
    if (/<meta\s+name=["']robots["'][^>]*>/i.test(out)) out = out.replace(/<meta\s+name=["']robots["'][^>]*>/i, (m) => (/noindex/i.test(m) ? m : '<meta name="robots" content="noindex">'));
    else out = out.replace(/<head\b[^>]*>(\s*<meta\s+charset=[^>]*>)?/i, (m) => `${m}<meta name="robots" content="noindex">`);
  }
  return out;
}

// The guest book's page, for a reader with scripting off: the form cannot post anywhere here, so it is switched off
// in the markup too, and the line under the list says what a reader with scripting on is told.
function guestbookPage(text, where) {
  let touched = 0;
  let out = text.replace(/(<form\b[^>]*\bdata-gb=["']form["'][^>]*>)([\s\S]*?)(<\/form>)/, (m, open, inner, close) => {
    touched++;
    return open + inner.replace(/<(input|textarea|button)\b(?![^>]*\bdisabled\b)/g, '<$1 disabled') + close;
  });
  out = out.replace(/(<p class="gb-noscript">)[\s\S]*?(<\/p>)/, (m, a, b) => { touched++; return `${a}The guest book is not running here.${b}`; });
  if (touched < 2) warnings.push(`${where}: the guest book's form or its line for readers without scripting was not found; it was left as built`);
  return out;
}

/* ------------------------------------------------------------------ rewrite every text file */
const files = walk(OUT);
let changed = 0;
for (const file of files) {
  const name = rel(file), ext = path.extname(file).toLowerCase();
  if (!['.html', '.css', '.js', '.mjs', '.json', '.xml', '.webmanifest', '.txt'].includes(ext)) continue;
  const before = fs.readFileSync(file, 'utf8');
  let after = before;
  if (ext === '.html') { after = page(after, name); if (name === 'heaven/guestbook/index.html') after = guestbookPage(after, name); }
  else if (ext === '.css') after = BASE ? css(after) : after;
  else if (ext === '.js' || ext === '.mjs') after = js(after, name, before.length > 200_000 && !/boot\./.test(name));
  else if (name === 'robots.txt') after = `# This copy lives under a path on someone else's host, where crawlers do not read this file.\n# Every page of the copy carries a noindex tag instead.\nUser-agent: *\nDisallow: ${BASE || ''}/\n`;
  else if (BASE) after = loose(after, 'data');
  if (BUILT_FOR && after.includes(BUILT_FOR)) after = after.split(BUILT_FOR).join(ORIGIN + BASE);
  if (after !== before) { fs.writeFileSync(file, after); changed++; }
}
// the admin page's own script, if nothing else uses it
for (const file of walk(path.join(OUT, '_astro')).filter((f) => /^admin\.[^/]*\.js$/.test(path.basename(f)))) {
  const base = path.basename(file);
  if (!walk(OUT).some((f) => f !== file && /\.(html|js)$/.test(f) && fs.readFileSync(f, 'utf8').includes(base))) fs.rmSync(file);
}

/* ------------------------------------------------------------------ check what was written */
// Every address in an attribute must now start with the base; anything else would be asked for at the host's root.
const left = [];
if (BASE) {
  for (const file of walk(OUT).filter((f) => f.endsWith('.html'))) {
    const text = fs.readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
    for (const m of text.matchAll(/\s(href|src|poster|action|srcset|data-[a-z-]+)\s*=\s*"([^"]*)"/g)) {
      if (m[1] === 'data-say') continue;
      for (const part of m[2].split(/[\s,]+|&quot;/)) if (/^\/(?!\/)/.test(part) && part !== BASE && !part.startsWith(BASE + '/') && (ONE.has(m[1]) || LIST.has(m[1]) || new RegExp(`^\\/${NAME}${AFTER}`).test(part))) left.push(`${rel(file)}: ${m[1]}="${part.slice(0, 80)}"`);
    }
    if (/=\s*\/(?!\/)[^\s>"']/.test(text.replace(/"[^"]*"|'[^']*'/g, '""'))) left.push(`${rel(file)}: an address without quotes`);
  }
}
const size = walk(OUT).reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(`pages: ${walk(OUT).length} files, ${(size / 1048576).toFixed(1)} MB, in pages-dist/ for ${ORIGIN}${BASE}/`);
console.log(`pages: ${changed} text files rewritten. Addresses given the base: ${count.html} in pages, ${count.css} in style sheets, ${count.js} in scripts, ${count.data} in data files`);
for (const w of warnings) console.log(`pages: WARNING ${w}`);
if (left.length) { console.log(`pages: ${left.length} addresses still start at the root:`); for (const l of left.slice(0, 30)) console.log(`   ${l}`); process.exitCode = 1; }

/* ------------------------------------------------------------------ serve the copy the way GitHub does */
if (serveAt) {
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf' };
  const send = (req, res, file, status = 200) => {
    const stat = fs.statSync(file), type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const head = { 'Content-Type': type, 'Cache-Control': 'max-age=600', 'Accept-Ranges': 'bytes' };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && status === 200) {                                               // the music is asked for in pieces
      const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2])), end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); res.end(); return; }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(status, { ...head, 'Content-Length': stat.size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  };
  http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
    if (BASE && p !== BASE && !p.startsWith(BASE + '/')) { console.log(`OUTSIDE ${req.method} ${req.url}  (asked by ${req.headers.referer || 'nothing'})`); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not part of the copy'); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { 'Content-Type': 'text/plain' }); res.end('this host only serves files'); return; }
    if (BASE && p === BASE) { res.writeHead(301, { Location: BASE + '/' }); res.end(); return; }
    const file = path.join(OUT, p.slice(BASE.length));
    if (!file.startsWith(OUT)) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); res.end(); return; }
      if (fs.existsSync(path.join(file, 'index.html'))) return send(req, res, path.join(file, 'index.html'));
    } else if (fs.existsSync(file)) return send(req, res, file);
    console.log(`MISSING ${req.method} ${req.url}  (asked by ${req.headers.referer || 'nothing'})`);
    const lost = path.join(OUT, '404.html');
    if (fs.existsSync(lost)) return send(req, res, lost, 404);
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found');
  }).listen(serveAt, '127.0.0.1', () => console.log(`pages: serving the copy at http://127.0.0.1:${serveAt}${BASE}/  (Ctrl-C stops it)`));
}
