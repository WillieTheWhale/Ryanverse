// Who may edit. A person gets in with a password they chose themselves, through a link that works once
// (scripts/invite.mjs makes it; making another one is also how a forgotten password is replaced).
// The database holds a scrypt hash of the password and fingerprints of links and sessions, never the things themselves.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { db, now } from './db';
import { prune, randomHex, visitor } from './visitor';

const COOKIE = 'desk';
const STAY = 60 * 86400;
const MAX_FAILS = 8, FAIL_WINDOW = 15 * 60;
export const MIN_PASSWORD = 10;
export interface Person { name: string; shown: string }

export const fingerprintOf = (secret: string) => createHash('sha256').update(secret).digest('hex');
const stretch = (password: string, salt: Buffer) => new Promise<Buffer>((yes, no) =>
  scrypt(password.normalize('NFKC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 }, (err, key) => (err ? no(err) : yes(key))));
async function hash(password: string) { const salt = randomBytes(16); return `${salt.toString('hex')}:${(await stretch(password, salt)).toString('hex')}`; }
async function matches(password: string, kept: string | null | undefined) {
  // with nobody by that name the same work is done, so the time it takes gives nothing away
  const [salt = '', key = ''] = (kept ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':');
  const same = timingSafeEqual(await stretch(password, Buffer.from(salt, 'hex')), Buffer.from(key, 'hex'));
  return same && !!kept;
}

async function begin(person: string, cookies: AstroCookies, url: URL) {
  const secret = randomBytes(32).toString('base64url');
  const d = db();
  await d.batch([
    d.prepare('DELETE FROM sessions WHERE until <= ?1').bind(now()),
    d.prepare('INSERT INTO sessions (hash, person, until) VALUES (?1, ?2, ?3)').bind(fingerprintOf(secret), person, now() + STAY),
  ]);
  cookies.set(COOKIE, secret, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: STAY });
}
export async function whoIs(cookies: AstroCookies): Promise<Person | null> {
  const secret = cookies.get(COOKIE)?.value;
  if (!secret || secret.length > 100) return null;
  return db().prepare('SELECT p.name, p.shown FROM sessions s JOIN people p ON p.name = s.person WHERE s.hash = ?1 AND s.until > ?2').bind(fingerprintOf(secret), now()).first<Person>();
}
export async function leave(cookies: AstroCookies) {
  const secret = cookies.get(COOKIE)?.value;
  if (secret) await db().prepare('DELETE FROM sessions WHERE hash = ?1').bind(fingerprintOf(secret)).run();
  cookies.delete(COOKIE, { path: '/' });
}

/** 'in', 'wrong', or 'wait' after too many wrong tries from one address. */
export async function enter(request: Request, cookies: AstroCookies, url: URL, name: string, password: string): Promise<'in' | 'wrong' | 'wait'> {
  // Every try is written down before it is looked at, and only while there is room; a right password then takes its
  // own mark away again. A burst of guesses sent at once cannot get past the limit.
  const at = now(), who = await visitor(request, at), ref = randomHex(8), d = db();
  const [, tried] = await d.batch([
    prune(at),
    d.prepare("INSERT INTO marks (kind, hash, until, ref) SELECT 'fail', ?1, ?4, ?5 WHERE (SELECT COUNT(*) FROM marks WHERE kind = 'fail' AND hash IN (?1, ?2) AND until > ?3) < ?6").bind(who.id, who.old, at, at + FAIL_WINDOW, ref, MAX_FAILS),
  ]);
  if (!tried!.meta.changes) return 'wait';
  const key = name.trim().toLowerCase().slice(0, 60);
  const person = await d.prepare('SELECT name, password FROM people WHERE name = ?1').bind(key).first<{ name: string; password: string | null }>();
  if (password.length > 200 || !(await matches(password, person?.password))) return 'wrong';
  await d.prepare("DELETE FROM marks WHERE kind = 'fail' AND hash = ?1 AND ref = ?2").bind(who.id, ref).run();
  await begin(person!.name, cookies, url);
  return 'in';
}

export async function invited(secret: string): Promise<Person | null> {
  if (!/^[\w-]{20,100}$/.test(secret)) return null;
  return db().prepare('SELECT p.name, p.shown FROM invites i JOIN people p ON p.name = i.person WHERE i.hash = ?1 AND i.until > ?2').bind(fingerprintOf(secret), now()).first<Person>();
}
/** Uses the link up: sets the password, signs out every other device, and lets the person in. */
export async function accept(secret: string, password: string, cookies: AstroCookies, url: URL): Promise<boolean> {
  const person = await invited(secret);
  if (!person) return false;
  const kept = await hash(password), d = db(), link = fingerprintOf(secret);
  const [set] = await d.batch([
    d.prepare('UPDATE people SET password = ?1 WHERE name = ?2 AND EXISTS (SELECT 1 FROM invites WHERE hash = ?3)').bind(kept, person.name, link),
    d.prepare('DELETE FROM invites WHERE person = ?1').bind(person.name),
    d.prepare('DELETE FROM sessions WHERE person = ?1').bind(person.name),
  ]);
  if (!set!.meta.changes) return false;
  await begin(person.name, cookies, url);
  return true;
}
