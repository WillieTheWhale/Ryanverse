#!/usr/bin/env node
// Writes ASSETS.md from the logs in assets/ (one JSON object per line: file, use, source, author, license).
//   node scripts/assets-md.mjs
// The two credits pages of the site read the same logs (src/lib/credits.ts), so the three never disagree.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rows = [];
for (const name of readdirSync(join(root, 'assets')).filter((f) => /^shipped.*\.jsonl$/.test(f)).sort()) {
  readFileSync(join(root, 'assets', name), 'utf8').split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    try { rows.push({ ...JSON.parse(line), log: name }); } catch { console.warn(`skipped assets/${name} line ${i + 1}: not JSON`); }
  });
}
const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();
const link = (text) => cell(text).replace(/(https?:\/\/[^\s),;]+)/g, '<$1>');
const table = (list) => ['| File | What it is | Source | Author | Licence |', '| --- | --- | --- | --- | --- |',
  ...list.map((r) => `| \`${cell(r.file)}\` | ${cell(r.use)} | ${link(r.source)} | ${cell(r.author)} | ${cell(r.license)} |`)].join('\n');

const GROUPS = [
  ['Front: photographs on the pages (stand-ins until Ryan supplies his own)', (r) => r.file.startsWith('public/images/')],
  ['Front: the forest', (r) => r.file.startsWith('public/forest/')],
  ['Blog: the machine frame and the walking star', (r) => /src\/heaven\/frame|public\/heaven\/(star|machine)\//.test(r.file)],
  ['Blog: music', (r) => /public\/heaven\/audio\/(?!ui\/)/.test(r.file)],
  ['Blog: machine sounds', (r) => r.file.includes('public/heaven/audio/ui/')],
  ['Blog: Winamp skins', (r) => r.file.includes('public/heaven/skins/')],
  ['Blog: old web GIFs', (r) => r.file.includes('public/heaven/gifs/')],
  ['Blog: buttons, icons, avatars and period stylesheets', (r) => /public\/heaven\/(ui|buttons|avatars)\//.test(r.file)],
  ['Blog: stickers and photographs', (r) => /public\/heaven\/(stickers|photos)\//.test(r.file)],
];
const used = new Set();
const parts = [];
for (const [title, test] of GROUPS) {
  const list = rows.filter((r) => !used.has(r) && test(r));
  list.forEach((r) => used.add(r));
  if (list.length) parts.push(`## ${title}\n\n${table(list)}`);
}
const rest = rows.filter((r) => !used.has(r));
if (rest.length) parts.push(`## Everything else\n\n${table(rest)}`);

// Things that ship inside the site's code rather than as files of their own.
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const dep = (n) => (pkg.dependencies?.[n] || pkg.devDependencies?.[n] || '').replace(/^[\^~]/, '');
const code = [
  ['STIX Two Text (font, front)', '@fontsource/stix-two-text', 'https://github.com/stipub/stixfonts', 'STI Pub companies, Tiro Typeworks', 'SIL OFL 1.1'],
  ['Michroma (font, lettering on the machine)', '@fontsource/michroma', 'https://fonts.google.com/specimen/Michroma', 'Vernon Adams', 'SIL OFL 1.1'],
  ['three.js (draws the forest)', 'three', 'https://threejs.org/', 'three.js authors', 'MIT'],
  ['98.css (Windows 98 look of the small windows)', '98.css', 'https://github.com/jdan/98.css', 'Jordan Scales', 'MIT'],
  ['XP.css (Windows XP look)', 'xp.css', 'https://github.com/botoxparty/XP.css', 'Adam Hammad', 'MIT'],
  ['Webamp (the Winamp that opens from the tray)', 'webamp', 'https://github.com/captbaritone/webamp', 'Jordan Eldredge', 'MIT'],
  ['Astro, Keystatic, Markdoc, React (site and editor)', 'astro', 'https://astro.build/', 'their authors', 'MIT'],
];
parts.push(`## In the code\n\n| What | Package | Source | Author | Licence |\n| --- | --- | --- | --- | --- |\n${code.map(([what, name, src, who, lic]) => `| ${what} | \`${name}${dep(name) ? ' ' + dep(name) : ''}\` | <${src}> | ${who} | ${lic} |`).join('\n')}`);

const flagged = rows.filter((r) => /not stated|proprietary|unknown|not an open|all rights|no licen[cs]e|unstated/i.test(r.license ?? ''));
const head = `# Assets

Every file on the site that was not written for it, with where it came from and its licence. This file is made by
\`node scripts/assets-md.mjs\` from the logs in \`assets/\` (\`shipped*.jsonl\`); edit the logs, not this file.
The site is a personal, non-commercial project. ${rows.length} entries.

${flagged.length ? `**${flagged.length} entries have no open licence** (period artwork and sounds whose owners never stated one, or that are proprietary). They are marked in the Licence column and listed in QUESTIONS.md, with a one-step way to swap or remove them.` : 'Every entry has a stated licence.'}

The originals of downloaded files are kept in \`assets/source/\` (not served).`;
writeFileSync(join(root, 'ASSETS.md'), `${head}\n\n${parts.join('\n\n')}\n`);
console.log(`ASSETS.md: ${rows.length} entries in ${parts.length} sections; ${flagged.length} without an open licence`);
