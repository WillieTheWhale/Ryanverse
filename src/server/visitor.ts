// Who is asking: telling one visitor from another without keeping anyone's address.
//
// A visitor is known only as HMAC-SHA-256(salt of the day, address), cut to 128 bits. The salt is random, lives in the
// database (table `salts`), changes every UTC day and is deleted two days later. The address itself is never stored or logged.
// Around midnight a visitor has two names, today's and yesterday's; every limit looks for both.
import { db, type Statement } from './db';

const encoder = new TextEncoder();
const DAY = 86400;

export function hex(bytes: ArrayBuffer | Uint8Array): string {
  return Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes: number): string {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

const dayOf = (seconds: number): string => new Date(seconds * 1000).toISOString().slice(0, 10);

/**
 * Did this request come from one of the site's own pages?
 * A browser says so in two headers that page script cannot set. `Origin` must be this site's own origin. Where a
 * browser withholds it ("null" under a no-referrer policy, or nothing at all), only its own `Sec-Fetch-Site:
 * same-origin` may vouch for the request. Anything else is refused, including a request with neither header.
 */
export function sameOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (origin && origin !== 'null') return origin === url.origin && (!site || site === 'same-origin');
  return site === 'same-origin';
}

// Programs that say what they are. Every browser that can run the counter's script calls itself "Mozilla/…", so
// this list only has to catch the robots that do the same. Browsers that people use (Yandex, DuckDuckGo, Baidu,
// the search apps) are deliberately not on it; their crawlers all carry "bot" or "spider". "bot" does not count
// inside "Cubot", which is a make of phone.
const ROBOT = new RegExp(
  [
    // crawlers, link previews, feed readers
    '(?<!cu)bot', 'crawl', 'spider', 'slurp', 'scrap', 'fetch', 'preview', 'prerender', 'feed', '\\brss\\b', 'embedly', 'validator',
    'facebookexternalhit', 'meta-external', 'ia_archiver', 'wayback', 'google-', 'apis-google', 'googleother', 'mediapartners',
    // assistants reading a page for someone
    'chatgpt', 'oai-', 'openai', 'claude', 'anthropic', 'perplexity-user', 'cohere-ai', 'mistralai',
    // monitors and speed tests
    'monitor', 'uptime', 'pingdom', 'statuscake', 'site24x7', 'datadog', 'newrelic', 'nagios', 'zabbix', 'checkly',
    'lighthouse', 'pagespeed', 'gtmetrix', 'webpagetest', 'ptst',
    // browsers driven by a program, and plain HTTP programs
    'headless', 'phantom', 'selenium', 'puppeteer', 'playwright', 'curl', 'wget', 'httpie', 'python', 'aiohttp', 'httpx',
    'java/', 'okhttp', 'go-http', 'libwww', 'axios', 'undici', '\\bnode\\b', 'ruby', 'perl', 'php', 'guzzle', 'postman',
    'insomnia', 'mechanize',
  ].join('|'),
  'i',
);

/** An obvious robot: no User-Agent, not a browser's, or one that names itself. */
export function isRobot(userAgent: string | null): boolean {
  return !userAgent || !/^Mozilla\/\d/.test(userAgent) || ROBOT.test(userAgent);
}

/**
 * The address Vercel saw the request come from (it writes this header itself; a visitor cannot).
 * An IPv6 address is cut to its first 64 bits: one home or phone holds a whole /64, and changing the rest of the
 * address must not get around a limit.
 */
export function addressOf(request: Request): string {
  const raw = (request.headers.get('x-vercel-forwarded-for') ?? '').split(',')[0]!.trim().toLowerCase();
  if (!raw) return 'unknown';
  if (!raw.includes(':')) return raw;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(raw);
  if (mapped) return mapped[1]!;
  const [head = '', tail] = raw.split('%')[0]!.split('::');
  const groups = (part: string): string[] => (part ? part.split(':') : []);
  const size = (list: string[]): number => list.reduce((n, g) => n + (g.includes('.') ? 2 : 1), 0);
  const front = groups(head);
  const rear = tail === undefined ? [] : groups(tail);
  const gap = tail === undefined ? 0 : Math.max(0, 8 - size(front) - size(rear));
  const first = [...front, ...Array<string>(gap).fill('0'), ...rear].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, ''));
  if (first.length < 4 || first.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return raw; // not a shape we know: use it whole
  return `${first.join(':')}::/64`;
}

async function hash(salt: string, address: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(address))).subarray(0, 16));
}

export interface Visitor {
  /** This visitor's name today. */
  id: string;
  /** The same visitor's name yesterday, or '' when yesterday's salt is gone. No mark has the hash ''. */
  old: string;
}

/** Makes today's salt if there is none yet, drops salts older than yesterday, and names the visitor. */
export async function visitor(request: Request, at: number): Promise<Visitor> {
  const today = dayOf(at);
  const yesterday = dayOf(at - DAY);
  const d = db();
  const [, , kept] = await d.batch([
    d.prepare('INSERT OR IGNORE INTO salts (day, salt) VALUES (?1, ?2)').bind(today, randomHex(32)),
    d.prepare('DELETE FROM salts WHERE day < ?1').bind(yesterday),
    d.prepare('SELECT day, salt FROM salts WHERE day IN (?1, ?2)').bind(today, yesterday),
  ]);
  const salts = new Map((kept!.results as { day: string; salt: string }[]).map((row) => [row.day, row.salt]));
  const salt = salts.get(today);
  if (!salt) throw new Error('api: no salt for today');
  const before = salts.get(yesterday);
  const address = addressOf(request);
  return { id: await hash(salt, address), old: before ? await hash(before, address) : '' };
}

/** Deletes every mark whose time has passed. Runs with each write. */
export function prune(at: number): Statement {
  return db().prepare('DELETE FROM marks WHERE until <= ?1').bind(at);
}

/** Compares two secrets without giving away, through timing, where they differ or how long they are. */
export async function sameSecret(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([given, expected].map((s) => crypto.subtle.digest('SHA-256', encoder.encode(s))));
  const x = new Uint8Array(a!);
  const y = new Uint8Array(b!);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}
