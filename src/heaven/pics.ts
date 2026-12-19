// Sizes of pictures in public/, read while the pages are built, so the page can reserve their space.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const cache = new Map<string, Promise<{ width: number; height: number } | null>>();
/** Width and height of a picture served from public/ (pass its site path, e.g. /heaven/photos/a.jpg). Null if it is missing. */
export function size(src: string | null | undefined) {
  if (!src || !src.startsWith('/')) return Promise.resolve(null);
  let hit = cache.get(src);
  if (!hit) {
    const file = join(process.cwd(), 'public', decodeURIComponent(src.split('?')[0]));
    hit = existsSync(file)
      ? sharp(file).metadata().then((m) => (m.width && m.height ? { width: m.width, height: m.height } : null), () => null)
      : Promise.resolve(null);
    cache.set(src, hit);
  }
  return hit;
}
