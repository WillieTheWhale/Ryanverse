// The guest book, owner's side. Everything here needs `Authorization: Bearer <GUESTBOOK_ADMIN_TOKEN>`.
// While that secret is missing or shorter than 16 characters these endpoints answer 503 and do nothing else.
import type { APIContext } from 'astro';
import { adminToken, db, now } from './db';
import { fail, json } from './gate';
import { isoTime, paging, readBody } from './text';
import { prune, randomHex, sameSecret, visitor } from './visitor';

/** Wrong tokens one address may send within FAIL_WINDOW seconds. After that even the right one is refused. */
const MAX_FAILS = 5;
const FAIL_WINDOW = 15 * 60;
const PAGE_MAX = 100;
const PAGE_USUAL = 50;
const STATUSES = ['pending', 'approved', 'rejected'] as const;
type Status = (typeof STATUSES)[number];

const unauthorized = (): Response => fail('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });

/** null: come in. Otherwise the refusal to send. */
async function refusal(request: Request): Promise<Response | null> {
  const secret = adminToken();
  if (!secret) return fail('admin_off', 503);
  const given = /^Bearer +(\S.*)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (given === undefined) return unauthorized();

  // Every try is written down before it is looked at, and only while fewer than MAX_FAILS are on record; a right
  // token then takes its own mark away again. Done in this order, a burst of guesses sent at once cannot get past
  // the limit, and a throttled address learns nothing, not even whether its guess was right.
  const at = now();
  const who = await visitor(request, at);
  const d = db();
  const ref = randomHex(8);
  const [, tried] = await d.batch([
    prune(at),
    d
      .prepare("INSERT INTO marks (kind, hash, until, ref) SELECT 'fail', ?1, ?4, ?5 WHERE (SELECT COUNT(*) FROM marks WHERE kind = 'fail' AND hash IN (?1, ?2) AND until > ?3) < ?6")
      .bind(who.id, who.old, at, at + FAIL_WINDOW, ref, MAX_FAILS),
  ]);
  if (tried!.meta.changes === 0) return fail('too_many_attempts', 429, { 'Retry-After': String(FAIL_WINDOW) });
  if (!(await sameSecret(given, secret))) return unauthorized();
  await d.prepare("DELETE FROM marks WHERE kind = 'fail' AND hash = ?1 AND ref = ?2").bind(who.id, ref).run();
  return null;
}

async function counts(): Promise<Record<Status, number>> {
  const { results } = await db().prepare('SELECT status, COUNT(*) AS n FROM guestbook GROUP BY status').all<{ status: Status; n: number }>();
  const out: Record<Status, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const row of results) if (row.status in out) out[row.status] = row.n;
  return out;
}

/** GET /api/guestbook/admin/?status=pending|approved|rejected&before=<id>&limit=<n> */
export async function list({ request, url }: APIContext): Promise<Response> {
  const no = await refusal(request);
  if (no) return no;
  const status = (url.searchParams.get('status') ?? 'pending') as Status;
  const page = paging(url.searchParams, PAGE_MAX, PAGE_USUAL);
  if (!STATUSES.includes(status) || !page) return fail('bad_query', 400);
  const d = db();
  const columns = 'id, name, message, site, avatar, status, created_at';
  const query =
    page.before === null
      ? d.prepare(`SELECT ${columns} FROM guestbook WHERE status = ?1 ORDER BY id DESC LIMIT ?2`).bind(status, page.limit + 1)
      : d.prepare(`SELECT ${columns} FROM guestbook WHERE status = ?1 AND id < ?3 ORDER BY id DESC LIMIT ?2`).bind(status, page.limit + 1, page.before);
  const { results } = await query.all<Record<string, unknown>>();
  return json({
    ok: true,
    entries: results.slice(0, page.limit).map((row) => ({ ...row, created_at: isoTime(row.created_at) })),
    more: results.length > page.limit,
    counts: await counts(),
  });
}

/** POST /api/guestbook/admin/ with { id, action: "approve" | "reject" | "delete" } */
export async function act({ request }: APIContext): Promise<Response> {
  const no = await refusal(request);
  if (no) return no;
  const body = await readBody(request, 4096);
  if (!body) return fail('too_large', 413);
  let sent: { id?: unknown; action?: unknown } | null = null;
  try {
    const data: unknown = JSON.parse(new TextDecoder().decode(body));
    if (data !== null && typeof data === 'object') sent = data as { id?: unknown; action?: unknown };
  } catch {
    /* not JSON: refused below */
  }
  const id = typeof sent?.id === 'string' && /^[1-9]\d{0,14}$/.test(sent.id) ? Number(sent.id) : sent?.id;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) return fail('bad_request', 400);
  const d = db();
  let done: { meta: { changes: number } };
  let status: Status | 'deleted';
  if (sent?.action === 'approve' || sent?.action === 'reject') {
    status = sent.action === 'approve' ? 'approved' : 'rejected';
    done = await d.prepare('UPDATE guestbook SET status = ?1 WHERE id = ?2').bind(status, id).run();
  } else if (sent?.action === 'delete') {
    status = 'deleted';
    done = await d.prepare('DELETE FROM guestbook WHERE id = ?1').bind(id).run();
  } else {
    return fail('bad_request', 400);
  }
  if (done.meta.changes === 0) return fail('not_found', 404);
  return json({ ok: true, id, status, counts: await counts() });
}
