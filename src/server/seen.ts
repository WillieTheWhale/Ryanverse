// Visitor numbers for the whole site: how many people, which pages, where they came from. Only sums are kept.
// A person is told apart from another for one day at a time and never by address (see visitor.ts).
import type { APIContext } from 'astro';
import { db, now } from './db';
import { fail, json } from './gate';
import { readBody } from './text';
import { isRobot, prune, randomHex, sameOrigin, visitor } from './visitor';
import { getPages, getPosts } from '../lib/content';

/** The day in Ryan's time zone, 'YYYY-MM-DD'. */
export const today = (at = now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(at * 1000));
const HOLD = 30 * 60;

/** Every address a visitor can be on, with its name. Anything else is not counted. */
export async function places(): Promise<Map<string, string>> {
  return new Map([
    ['/', 'Home'], ...(await getPages()).map((p) => [p.href, p.title] as const), ['/credits/', 'Credits'],
    ['/heaven/', 'Blog: first page'], ...(await getPosts()).map((p) => [p.href, `Blog post: ${p.title}`] as const),
    ['/heaven/links/', 'Blog: links'], ['/heaven/profile/', 'Blog: profile'], ['/heaven/guestbook/', 'Blog: guest book'], ['/heaven/archive/', 'Blog: archive'], ['/heaven/music/', 'Blog: music'], ['/heaven/credits/', 'Blog: credits'],
  ]);
}

export async function post(ctx: APIContext): Promise<Response> {
  const { request, url, locals } = ctx;
  if (!sameOrigin(request, url)) return fail('origin', 403);
  const nothing = json({ ok: true, counted: false });
  if (isRobot(request.headers.get('user-agent')) || locals.person) return nothing;      // robots, and Ryan himself
  const body = await readBody(request, 2048);
  if (!body) return fail('too_large', 413);
  let sent: { page?: unknown; from?: unknown };
  try { sent = JSON.parse(new TextDecoder().decode(body)) ?? {}; } catch { return fail('bad_request', 400); }
  const page = typeof sent.page === 'string' ? sent.page : '';
  if (!(await places()).has(page)) return nothing;
  let from = '';
  try {
    const host = typeof sent.from === 'string' && sent.from ? new URL(sent.from).hostname.replace(/^www\./, '').toLowerCase() : '';
    if (host && host !== url.hostname.replace(/^www\./, '') && /^[a-z0-9.-]{3,80}$/.test(host)) from = host;
  } catch { /* not an address */ }
  const land = /^[A-Z]{2}$/.exec(request.headers.get('x-vercel-ip-country') ?? '')?.[0] ?? '';

  const at = now(), day = today(at), who = await visitor(request, at), d = db(), first = randomHex(8), again = randomHex(8);
  const add = (kind: string, name: string, mark: string, ref: string) =>
    d.prepare('INSERT INTO tally (day, kind, name, n) SELECT ?1, ?2, ?3, 1 WHERE EXISTS (SELECT 1 FROM marks WHERE kind = ?4 AND hash = ?5 AND ref = ?6) ON CONFLICT (day, kind, name) DO UPDATE SET n = n + 1').bind(day, kind, name, mark, who.id, ref);
  // One transaction. A mark is written only if there is none yet, and the sums move only if the mark was written.
  const [, one, two] = await d.batch([
    prune(at),
    d.prepare("INSERT INTO marks (kind, hash, until, ref) SELECT 'day', ?1, ?4, ?5 WHERE NOT EXISTS (SELECT 1 FROM marks WHERE kind = 'day' AND hash IN (?1, ?2) AND ref LIKE ?3 || '%')").bind(who.id, who.old, day, at + 26 * 3600, `${day} ${first}`),
    d.prepare("INSERT INTO marks (kind, hash, until, ref) SELECT 'page', ?1, ?4, ?5 WHERE NOT EXISTS (SELECT 1 FROM marks WHERE kind = 'page' AND hash IN (?1, ?2) AND until > ?6 AND substr(ref, 18) = ?3)").bind(who.id, who.old, page, at + HOLD, `${again} ${page}`, at),
    add('people', '', 'day', `${day} ${first}`),
    ...(from ? [add('from', from, 'day', `${day} ${first}`)] : []),
    ...(land ? [add('country', land, 'day', `${day} ${first}`)] : []),
    add('views', '', 'page', `${again} ${page}`),
    add('page', page, 'page', `${again} ${page}`),
  ]);
  return json({ ok: true, counted: two!.meta.changes > 0, new: one!.meta.changes > 0 });
}

export interface Numbers {
  days: { day: string; people: number; views: number }[];
  sums: { label: string; people: number; views: number }[];
  pages: { name: string; path: string; n: number }[];
  from: { name: string; n: number }[];
  countries: { name: string; n: number }[];
  since: string | null;
}
export async function numbers(): Promise<Numbers> {
  const at = now(), ago = (n: number) => today(at - n * 86400), d = db();
  const month = ago(29);
  const [daily, totals, top, since] = await d.batch([
    d.prepare("SELECT day, SUM(CASE kind WHEN 'people' THEN n ELSE 0 END) AS people, SUM(CASE kind WHEN 'views' THEN n ELSE 0 END) AS views FROM tally WHERE kind IN ('people','views') AND day >= ?1 GROUP BY day").bind(month),
    d.prepare("SELECT kind, SUM(CASE WHEN day = ?1 THEN n ELSE 0 END) AS a, SUM(CASE WHEN day >= ?2 THEN n ELSE 0 END) AS b, SUM(CASE WHEN day >= ?3 THEN n ELSE 0 END) AS c, SUM(n) AS d FROM tally WHERE kind IN ('people','views') GROUP BY kind").bind(ago(0), ago(6), month),
    d.prepare("SELECT kind, name, SUM(n) AS n FROM tally WHERE kind IN ('page','from','country') AND day >= ?1 GROUP BY kind, name ORDER BY n DESC").bind(month),
    d.prepare('SELECT MIN(day) AS day FROM tally'),
  ]);
  const byDay = new Map((daily!.results as { day: string; people: number; views: number }[]).map((r) => [r.day, r]));
  const sum = (kind: string, key: 'a' | 'b' | 'c' | 'd') => Number((totals!.results as any[]).find((r) => r.kind === kind)?.[key] ?? 0);
  const names = await places();
  const list = (kind: string) => (top!.results as { kind: string; name: string; n: number }[]).filter((r) => r.kind === kind);
  const land = new Intl.DisplayNames('en', { type: 'region' });
  return {
    days: Array.from({ length: 30 }, (_, i) => { const day = ago(29 - i), r = byDay.get(day); return { day, people: r?.people ?? 0, views: r?.views ?? 0 }; }),
    sums: ([['Today', 'a'], ['Last 7 days', 'b'], ['Last 30 days', 'c'], ['Since the start', 'd']] as const).map(([label, k]) => ({ label, people: sum('people', k), views: sum('views', k) })),
    pages: list('page').map((r) => ({ name: names.get(r.name) ?? r.name, path: r.name, n: r.n })).slice(0, 15),
    from: list('from').slice(0, 10).map((r) => ({ name: r.name, n: r.n })),
    countries: list('country').slice(0, 10).map((r) => ({ name: land.of(r.name) ?? r.name, n: r.n })),
    since: (since!.results[0] as { day: string | null })?.day ?? null,
  };
}
