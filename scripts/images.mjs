#!/usr/bin/env node
// Makes smaller copies of every picture in public/images/, so phones do not download a camera-sized file.
// Runs before every build. Pictures added through the editor are picked up the next time the site is built.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const SRC = 'public/images', OUT = 'public/images/_small', WIDTHS = [320, 640, 1200];
const manifest = {};
const walk = (dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return p === OUT ? [] : walk(p);
  return /\.(jpe?g|png|webp|avif|tiff?)$/i.test(e.name) ? [p] : [];
}) : [];
let made = 0;
for (const file of walk(SRC)) {
  const url = '/' + path.relative('public', file).split(path.sep).join('/');
  try {
    const meta = await sharp(file).rotate().metadata();
    const turned = (meta.orientation ?? 1) >= 5, w = turned ? meta.height : meta.width, h = turned ? meta.width : meta.height;
    const stat = fs.statSync(file), v = [];
    for (const width of [...WIDTHS.filter((x) => x < w), ...(w <= 1600 ? [w] : [1600])]) {
      const rel = path.relative(SRC, file).replace(/\.[^.]+$/, '') + `-${width}.webp`, dest = path.join(OUT, rel);
      if (!fs.existsSync(dest) || fs.statSync(dest).mtimeMs < stat.mtimeMs) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        await sharp(file).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 74, effort: 5 }).toFile(dest);
        made++;
      }
      v.push([width, '/' + path.relative('public', dest).split(path.sep).join('/')]);
    }
    manifest[url] = { w, h, v };
  } catch (e) { console.warn('[images] skipped', url, String(e).split('\n')[0]); }
}
fs.mkdirSync('src/generated', { recursive: true });
fs.writeFileSync('src/generated/images.json', JSON.stringify(manifest, null, 1) + '\n');
console.log(`[images] ${Object.keys(manifest).length} pictures, ${made} new copies`);
