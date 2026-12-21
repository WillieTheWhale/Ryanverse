// The guest book, visitors' side: reading the approved entries and handing in a new one, which then waits as
// 'pending' until the owner shows it (./messages.ts).
import type { APIContext } from 'astro';
import { getSite } from '../lib/content';
import { db, now } from './db';
import { back, bodyType, fail, json } from './gate';
import { avatar, fits, isoTime, line, lines, paging, readBody, site } from './text';
import { prune, randomHex, sameOrigin, visitor } from './visitor';

const NAME_MAX = 40;
const MESSAGE_MAX = 1000;
/** A form sent sooner than this after it appeared was not filled in by a person. Milliseconds. */
const MIN_FILL_TIME = 3000;
/** Entries one visitor may hand in within WINDOW seconds. */
const PER_WINDOW = 3;
const WINDOW = 60 * 60;
/** New entries are refused while more than this many wait for approval. */
const MAX_PENDING = 200;
/** The largest request body read. The fields themselves need about 13 kB at the very most. */
const MAX_BODY = 32 * 1024;
const PAGE_MAX = 50;
const PAGE_USUAL = 20;

interface Row {
  id: number;
  name: string;
  message: string;
  site: string;
  avatar: string;
  created_at: string;
}

/** GET /api/guestbook/?before=<id>&limit=<n> */
export async function list({ url }: APIContext): Promise<Response> {
  const page = paging(url.searchParams, PAGE_MAX, PAGE_USUAL);
  if (!page) return fail('bad_query', 400);
  const d = db();
  const columns = 'id, name, message, site, avatar, created_at';
  // One row more than asked for tells whether there is another page.
  const query =
    page.before === null
      ? d.prepare(`SELECT ${columns} FROM guestbook WHERE status = 'approved' ORDER BY id DESC LIMIT ?1`).bind(page.limit + 1)
      : d.prepare(`SELECT ${columns} FROM guestbook WHERE status = 'approved' AND id < ?2 ORDER BY id DESC LIMIT ?1`).bind(page.limit + 1, page.before);
  const { results } = await query.all<Row>();
  return json({
    entries: results.slice(0, page.limit).map((row) => ({
      id: row.id,
      name: row.name,
      message: row.message,
      site: row.site,
      avatar: row.avatar,
      created_at: isoTime(row.created_at),
    })),
    more: results.length > page.limit,
  });
}

/** The fields of a JSON body or of a form, by name. null: the body is not one of those. */
async function fields(request: Request, type: string, body: Uint8Array<ArrayBuffer>): Promise<Record<string, unknown> | null> {
  try {
    if (type === 'application/json') {
      const data: unknown = JSON.parse(new TextDecoder().decode(body));
      return data !== null && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
    }
    const form =
      type === 'multipart/form-data'
        ? await new Response(body, { headers: { 'Content-Type': request.headers.get('content-type') ?? '' } }).formData()
        : new URLSearchParams(new TextDecoder().decode(body));
    const out: Record<string, unknown> = {};
    for (const [key, value] of form.entries()) if (!(key in out) && typeof value === 'string') out[key] = value;
    return out;
  } catch {
    return null;
  }
}

/** POST /api/guestbook/ */
export async function sign({ request, url }: APIContext): Promise<Response> {
  const type = bodyType(request);
  const form = type === 'application/x-www-form-urlencoded' || type === 'multipart/form-data';
  if (!form && type !== 'application/json') return fail('unsupported_type', 415);
  // A script gets JSON back; a plain form post gets sent back to the page.
  const refuse = (error: string, status: number, extra?: Record<string, string>): Response => (form ? back(error) : fail(error, status, extra));

  if (!sameOrigin(request, url)) return refuse('origin', 403);
  if ((await getSite()).guestbookOpen === false) return refuse('closed', 403);
  const body = await readBody(request, MAX_BODY);
  if (!body) return refuse('too_large', 413);
  const sent = await fields(request, type, body);
  if (!sent) return refuse('bad_request', 400);

  // The trap: a field people never see. Whatever fills it in is not a person.
  if (sent.subject !== undefined && sent.subject !== null && sent.subject !== '') return refuse('spam', 400);

  // The time the form was on screen, measured by the page. A script must send it. A plain form post made without
  // JavaScript cannot know it and sends the field empty; then the other limits have to do.
  const timed = !(form && (sent.t === undefined || sent.t === ''));
  if (timed) {
    const shown = typeof sent.t === 'number' ? sent.t : typeof sent.t === 'string' && sent.t.trim() !== '' ? Number(sent.t) : NaN;
    if (!Number.isFinite(shown) || shown < MIN_FILL_TIME) return refuse('too_fast', 400);
  }

  const name = line(sent.name);
  if (!fits(name, 1, NAME_MAX)) return refuse('name', 400);
  const message = lines(sent.message);
  if (!fits(message, 1, MESSAGE_MAX)) return refuse('message', 400);
  const link = site(sent.site);
  if (link === null) return refuse('site', 400);
  const picture = avatar(sent.avatar);
  if (picture === null) return refuse('avatar', 400);

  const at = now();
  const who = await visitor(request, at);
  const d = db();
  const ref = randomHex(8);
  const waiting = "(SELECT COUNT(*) FROM guestbook WHERE status = 'pending')";
  const recent = "(SELECT COUNT(*) FROM marks WHERE kind = 'sign' AND hash IN (?1, ?2) AND until > ?3)";
  // One transaction: the mark is written only while both limits leave room, and the entry only if the mark was.
  // Two requests at the same moment therefore cannot both slip under a limit.
  const [, , added, state] = await d.batch([
    prune(at),
    d
      .prepare(`INSERT INTO marks (kind, hash, until, ref) SELECT 'sign', ?1, ?4, ?5 WHERE ${waiting} <= ?6 AND ${recent} < ?7`)
      .bind(who.id, who.old, at, at + WINDOW, ref, MAX_PENDING, PER_WINDOW),
    d
      .prepare("INSERT INTO guestbook (name, message, site, avatar) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM marks WHERE kind = 'sign' AND hash = ?5 AND ref = ?6)")
      .bind(name, message, link, picture, who.id, ref),
    d.prepare(`SELECT ${recent} AS recent, (SELECT MIN(until) FROM marks WHERE kind = 'sign' AND hash IN (?1, ?2) AND until > ?3) AS free`).bind(who.id, who.old, at),
  ]);
  if (added!.meta.changes > 0) return form ? back() : json({ ok: true, status: 'pending' }, 201);
  const seen = state!.results[0] as { recent: number; free: number | null } | undefined;
  if ((seen?.recent ?? 0) >= PER_WINDOW) return refuse('rate_limited', 429, { 'Retry-After': String(Math.max(1, (seen?.free ?? at + WINDOW) - at)) });
  return refuse('full', 503);
}
