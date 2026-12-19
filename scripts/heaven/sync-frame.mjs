// Copies the rendered machine frame from the prototype into the site.
//   prototypes/machine/frame.css, polish.css (if there is one), img/*   ->   src/heaven/frame/
// The frame is rendered and sliced by the scripts in assets/source/back/machine/ (see prototypes/machine/README.md).
// Run after re-rendering:  node scripts/heaven/sync-frame.mjs
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const from = join(root, 'prototypes/machine');
const to = join(root, 'src/heaven/frame');
rmSync(join(to, 'img'), { recursive: true, force: true });
mkdirSync(join(to, 'img'), { recursive: true });
cpSync(join(from, 'frame.css'), join(to, 'frame.css'));
if (existsSync(join(from, 'polish.css'))) cpSync(join(from, 'polish.css'), join(to, 'polish.css'));
else if (!existsSync(join(to, 'polish.css'))) writeFileSync(join(to, 'polish.css'), '/* hand-written corrections to the rendered frame go here */\n');
let bytes = 0, n = 0;
for (const f of readdirSync(join(from, 'img'))) {
  if (!/\.(webp|png|jpg)$/.test(f)) continue;
  cpSync(join(from, 'img', f), join(to, 'img', f));
  bytes += statSync(join(from, 'img', f)).size; n++;
}
console.log(`frame: ${n} images, ${(bytes / 1024).toFixed(0)} KB`);
