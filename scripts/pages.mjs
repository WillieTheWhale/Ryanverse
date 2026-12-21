#!/usr/bin/env node
// Makes the small page that sends visitors of the old GitHub Pages address on to the site.
//
//   npm run pages -- https://the-address-of-the-site && sh scripts/pages-publish.sh
//
// GitHub Pages holds plain files only, so nothing changed at the desk (/edit/) could ever show there. The old address
// therefore only points to the real one. Every old address goes to the same page on the site (404.html does that).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const to = process.argv[2]?.replace(/\/$/, '') ?? '', base = `/${(process.env.PAGES_BASE ?? 'Ryanverse').replace(/^\/+|\/+$/g, '')}`;
if (!/^https:\/\/[a-z0-9.-]+$/.test(to)) { console.error('usage: pages.mjs https://<the address of the site>'); process.exit(2); }
const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Ryan Parsaee</title>
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<link rel="canonical" href="${to}/">
<script>
  var path = location.pathname.indexOf('${base}') === 0 ? location.pathname.slice(${base.length}) : '/';
  location.replace('${to}/' + path.replace(/^\\/+/, '') + location.search + location.hash);
</script>
<noscript><meta http-equiv="refresh" content="0; url=${to}/"></noscript>
<p>This site is now at <a href="${to}/">${to.slice(8)}</a>.</p>
</html>
`;
rmSync('pages-dist', { recursive: true, force: true });
mkdirSync('pages-dist');
for (const name of ['index.html', '404.html']) writeFileSync(`pages-dist/${name}`, page);
writeFileSync('pages-dist/.nojekyll', '');
console.log(`[pages] pages-dist/ sends visitors to ${to}`);
