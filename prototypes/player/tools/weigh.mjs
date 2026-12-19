// weigh.mjs: how heavy the player's code is on the wire.
//   node prototypes/player/tools/weigh.mjs [outdir]
// It does not build the site. esbuild bundles the same sources the site uses (minified, ES modules, split
// where the code imports lazily) into a folder outside the repo and the files are measured raw, gzip -9 and
// brotli. The site's own build (Vite) will differ by a few percent; the proportions will not.
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'rp-weigh-'));
const entries = { player: 'src/heaven/player/player.ts', sounds: 'src/heaven/sounds.ts', winamp: 'src/heaven/player/winamp.ts' };

const result = await build({
  absWorkingDir: repo, entryPoints: entries, outdir: out, bundle: true, minify: true, format: 'esm', splitting: true,
  target: 'es2022', metafile: true, logLevel: 'silent', legalComments: 'none', chunkNames: 'chunk-[hash]',
});
const outputs = result.metafile.outputs;
const key = (file) => Object.keys(outputs).find((k) => resolve(repo, k) === resolve(file) || k === file);
const size = (file) => {
  const b = readFileSync(resolve(repo, file));
  return { raw: b.length, gzip: gzipSync(b, { level: 9 }).length, brotli: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length };
};
/** A file plus everything it imports with an ordinary import (what the browser must fetch before it runs). */
const closure = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const i of outputs[file].imports) if (i.kind === 'import-statement') closure(i.path, seen);
  return seen;
};
const sum = (files) => [...files].map(size).reduce((a, b) => ({ raw: a.raw + b.raw, gzip: a.gzip + b.gzip, brotli: a.brotli + b.brotli }), { raw: 0, gzip: 0, brotli: 0 });
const what = (file) => Object.keys(outputs[file].inputs).map((i) => i.replace(/^node_modules\//, '')).join(', ').slice(0, 110);

const report = {};
for (const name of Object.keys(entries)) {
  const file = Object.keys(outputs).find((k) => k.endsWith(`/${name}.js`));
  const eager = closure(file);
  const lazy = new Set();
  for (const f of eager) for (const i of outputs[f].imports) if (i.kind === 'dynamic-import') lazy.add(i.path);
  report[name] = { files: [...eager].map((f) => relative(out, resolve(repo, f))), ...sum(eager), lazy: [...lazy].map((f) => relative(out, resolve(repo, f))) };
}
// Webamp itself: every file that only arrives once launchWinamp() runs, less what the player had already fetched
const before = closure(Object.keys(outputs).find((k) => k.endsWith('/player.js')));
const all = (file, seen = new Set()) => { if (seen.has(file)) return seen; seen.add(file); for (const i of outputs[file].imports) all(i.path, seen); return seen; };
const amp = [...all(Object.keys(outputs).find((k) => k.endsWith('/winamp.js')))].filter((f) => !before.has(f) && !/sounds\.js$/.test(f));
report['winamp, all of it'] = { files: amp.map((f) => relative(out, resolve(repo, f))), ...sum(amp) };

const css = (file) => { const b = readFileSync(resolve(repo, file)); return { raw: b.length, gzip: gzipSync(b, { level: 9 }).length }; };
console.log(`bundled into ${out}\n`);
for (const [name, r] of Object.entries(report)) {
  console.log(`${name.padEnd(18)} raw ${String(r.raw).padStart(7)}  gzip ${String(r.gzip).padStart(7)}  brotli ${String(r.brotli).padStart(7)}   ${r.files.join(' + ')}${r.lazy?.length ? `   (lazy: ${r.lazy.join(', ')})` : ''}`);
}
console.log('\nfiles:');
for (const f of Object.keys(outputs)) { const s = size(f); console.log(`  ${relative(out, resolve(repo, f)).padEnd(22)} raw ${String(s.raw).padStart(7)}  gzip ${String(s.gzip).padStart(7)}   ${what(f)}`); }
console.log('\nstyles (as written, not minified):');
for (const f of ['src/heaven/player/player.css', 'src/heaven/player/plain.css']) { const s = css(f); console.log(`  ${f.padEnd(34)} raw ${String(s.raw).padStart(6)}  gzip ${String(s.gzip).padStart(6)}`); }
console.log('\n' + JSON.stringify(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, { raw: v.raw, gzip: v.gzip, brotli: v.brotli }]))));
