#!/usr/bin/env node
// Makes a link with which one person chooses a password for the desk (/edit/). The link works once, for 14 days.
// Making another link is also how a forgotten password is replaced: the old password works until the new link is used.
//
//   npm run invite -- ryan Ryan https://the-address-of-the-site        (sign-in name, name shown, address)
//
// It writes to the same database as the site: the local file, or, with the site's own settings, the one online:
//   vercel env run -e production -- node scripts/invite.mjs ryan Ryan https://...
// The link is a key. It is written to private/invite-<name>.txt (never committed), not shown here.
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { db, now } from '../src/server/db.ts';

const [name = '', shown = '', at = 'http://127.0.0.1:4330'] = process.argv.slice(2);
if (!/^[a-z0-9._-]{2,30}$/.test(name) || !shown) { console.error('usage: invite.mjs <sign-in name, small letters> <name shown> [address of the site]'); process.exit(2); }
const secret = randomBytes(24).toString('base64url'), hash = createHash('sha256').update(secret).digest('hex');
await db().batch([
  db().prepare('INSERT INTO people (name, shown) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET shown = excluded.shown').bind(name, shown),
  db().prepare('DELETE FROM invites WHERE person = ?1').bind(name),
  db().prepare('INSERT INTO invites (hash, person, until) VALUES (?1, ?2, ?3)').bind(hash, name, now() + 14 * 86400),
]);
mkdirSync('private', { recursive: true });
const file = `private/invite-${name}.txt`;
writeFileSync(file, `${at.replace(/\/$/, '')}/edit/invite/#${secret}\n`, { mode: 0o600 });
console.log(`[invite] a link for ${shown} is in ${file}. It works once, until ${new Date((now() + 14 * 86400) * 1000).toDateString()}. ${process.env.TURSO_DATABASE_URL ? 'Online database.' : 'Local database.'}`);
