// Where every shipped file came from. Read from the logs in assets/ (one JSON object per line), which the
// download and build scripts write. ASSETS.md is made from the same lines (scripts/assets-md.mjs).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Credit { file: string; use: string; source: string; author: string; license: string; original?: string }

export function getCredits(): Credit[] {
  const dir = join(process.cwd(), 'assets');
  const rows: Credit[] = [];
  for (const name of readdirSync(dir).filter((f) => /^shipped.*\.jsonl$/.test(f)).sort()) {
    for (const line of readFileSync(join(dir, name), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { rows.push(JSON.parse(line)); } catch { console.warn(`[credits] a line in assets/${name} is not valid JSON and was skipped`); }
    }
  }
  return rows;
}
/** True for files that belong to the blog (the loud half). */
export const isBlog = (c: Credit) => /public\/heaven\/|src\/heaven\//.test(c.file);
/** Turns the first address in a text into a link target, if it has one. */
export const firstUrl = (text: string) => /https?:\/\/[^\s),;]+/.exec(text ?? '')?.[0] ?? null;
