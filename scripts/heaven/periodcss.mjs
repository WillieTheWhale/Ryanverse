// Makes the two period stylesheets safe to use inside the blog.
//
// 98.css and XP.css style bare elements (button, input, a, body ...), which would restyle the whole machine.
// This writes copies in which every rule only applies inside an element with class "w98" or "wxp":
//
//   public/heaven/ui/w98.css   Windows 98 look   (from node_modules/98.css)
//   public/heaven/ui/wxp.css   Windows XP look   (from node_modules/xp.css)
//
// Run:  node scripts/heaven/periodcss.mjs      (also run by "npm run images")
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'public/heaven/ui');
mkdirSync(out, { recursive: true });

/** Splits "a, b:is(c, d), e" at the commas that are not inside brackets or quotes. */
function splitSelectors(list) {
  const parts = [];
  let depth = 0, quote = '', cur = '';
  for (const ch of list) {
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function scope(css, cls, fonts) {
  const tree = postcss.parse(css);
  tree.walkAtRules('font-face', (at) => {
    // keep one modern file per face, served from the same folder
    let family = '';
    at.walkDecls('font-family', (d) => { family = d.value; });
    if (/DOS/i.test(family)) { at.remove(); return; }
    const srcs = [];
    at.walkDecls('src', (d) => { srcs.push(d); });
    const woff2 = srcs.map((d) => /url\(([^)]+\.woff2)\)/.exec(d.value)?.[1]).find(Boolean);
    if (woff2) { fonts.add(woff2.replace(/["']/g, '')); srcs.forEach((d, i) => (i ? d.remove() : (d.value = `url(${woff2.replace(/["']/g, '')}) format("woff2")`))); }
    at.append({ prop: 'font-display', value: 'swap' });
  });
  tree.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    rule.selectors = splitSelectors(rule.selector).map((sel) => {
      if (/^(html|body|:root)$/.test(sel)) return `.${cls}`;
      if (/^(html|body|:root)\b/.test(sel)) return sel.replace(/^(html|body|:root)/, `.${cls}`);
      return `.${cls} ${sel}`;
    });
  });
  return tree.toString();
}

const fonts = new Set();
const jobs = [
  ['node_modules/98.css/dist/98.css', 'w98', 'w98.css', '98.css v0.1.21, MIT licence, https://github.com/jdan/98.css'],
  ['node_modules/xp.css/dist/XP.css', 'wxp', 'wxp.css', 'XP.css v0.2.6, MIT licence, https://github.com/botoxparty/XP.css'],
];
for (const [src, cls, name, credit] of jobs) {
  const css = scope(readFileSync(join(root, src), 'utf8'), cls, fonts);
  writeFileSync(join(out, name), `/* ${credit}. Scoped to .${cls} by scripts/heaven/periodcss.mjs. */\n${css}`);
  console.log(`${name}: ${(css.length / 1024).toFixed(0)} KB`);
}
for (const f of fonts) copyFileSync(join(root, 'node_modules/98.css/dist', f), join(out, f));
console.log('fonts:', [...fonts].join(', '));
