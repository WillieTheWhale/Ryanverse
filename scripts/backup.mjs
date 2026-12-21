#!/usr/bin/env node
// Brings everything changed in the editor back into this folder, so that git has a copy of it: texts into content/,
// pictures into public/. Look at `git diff` afterwards, then commit. Nothing changes on the site.
//
//   npm run backup                                                    from the local database
//   vercel env run -e production -- node scripts/backup.mjs           from the one online
//
// Messages, visitor numbers and passwords are not part of it: they stay in the database.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { db } from '../src/server/db.ts';

const { results } = await db().prepare('SELECT f.path, f.sha, b.body FROM files f LEFT JOIN blobs b ON b.sha = f.sha ORDER BY f.path').all();
let written = 0, removed = 0;
for (const { path, sha, body } of results) {
  if (!/^(content|public)\/[^\\]+$/.test(path) || path.split('/').includes('..')) { console.error(`[backup] skipped ${path}`); continue; }
  if (!sha) { rmSync(path, { force: true }); removed++; continue; }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
  written++;
}
console.log(`[backup] ${written} files written, ${removed} removed. ${process.env.TURSO_DATABASE_URL ? 'Online database.' : 'Local database.'} Now: git diff`);
