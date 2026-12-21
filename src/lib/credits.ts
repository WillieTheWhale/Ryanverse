// Where every shipped file came from. Read from the logs in assets/ (one JSON object per line), which the
// download and build scripts write. ASSETS.md is made from the same lines (scripts/assets-md.mjs).
const logs = import.meta.glob('/assets/shipped*.jsonl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface Credit { file: string; use: string; source: string; author: string; license: string; original?: string }

export function getCredits(): Credit[] {
  const rows: Credit[] = [];
  for (const name of Object.keys(logs).sort()) {
    for (const line of logs[name]!.split('\n')) {
      if (!line.trim()) continue;
      try { rows.push(JSON.parse(line)); } catch { console.warn(`[credits] a line in ${name} is not valid JSON and was skipped`); }
    }
  }
  return rows;
}
/** True for files that belong to the blog (the loud half). */
export const isBlog = (c: Credit) => /public\/heaven\/|src\/heaven\//.test(c.file);
/** Turns the first address in a text into a link target, if it has one. */
export const firstUrl = (text: string) => /https?:\/\/[^\s),;]+/.exec(text ?? '')?.[0] ?? null;
