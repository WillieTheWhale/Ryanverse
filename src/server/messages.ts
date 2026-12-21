// The guest book, owner's side. The middleware lets nobody in here without a login.
import type { APIContext } from 'astro';
import { db } from './db';
import { bodyType, fail, json } from './gate';
import { isoTime, paging, readBody } from './text';
import { sameOrigin } from './visitor';

const PAGE_MAX = 100;
const PAGE_USUAL = 50;
export const STATUSES = ['pending', 'approved', 'rejected'] as const;
export type Status = (typeof STATUSES)[number];
export interface Message { id: number; name: string; message: string; site: string; avatar: string; status: Status; created_at: string }

export async function counts(): Promise<Record<Status, number>> {
  const { results } = await db().prepare('SELECT status, COUNT(*) AS n FROM guestbook GROUP BY status').all<{ status: Status; n: number }>();
  const out: Record<Status, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const row of results) if (row.status in out) out[row.status] = row.n;
  return out;
}

export async function entries(status: Status, limit: number, before: number | null): Promise<{ entries: Message[]; more: boolean }> {
  const { results } = await db().prepare(`SELECT id, name, message, site, avatar, status, created_at FROM guestbook WHERE status = ?1 AND (?3 IS NULL OR id < ?3) ORDER BY id DESC LIMIT ?2`).bind(status, limit + 1, before).all<Message>();
  return { entries: results.slice(0, limit).map((row) => ({ ...row, created_at: isoTime(row.created_at) })), more: results.length > limit };
}

/** GET /api/edit/messages/?status=pending|approved|rejected&before=<id>&limit=<n> */
export async function list({ url }: APIContext): Promise<Response> {
  const status = (url.searchParams.get('status') ?? 'pending') as Status;
  const page = paging(url.searchParams, PAGE_MAX, PAGE_USUAL);
  if (!STATUSES.includes(status) || !page) return fail('bad_query', 400);
  return json({ ok: true, ...(await entries(status, page.limit, page.before)), counts: await counts() });
}

/** POST /api/edit/messages/ with id and action (approve | reject | delete), as JSON or from a form on the desk. */
export async function act({ request, url }: APIContext): Promise<Response> {
  if (!sameOrigin(request, url)) return fail('origin', 403);
  const form = bodyType(request) === 'application/x-www-form-urlencoded';
  const body = await readBody(request, 4096);
  if (!body) return fail('too_large', 413);
  let sent: { id?: unknown; action?: unknown } | null = null;
  try {
    const words = new TextDecoder().decode(body);
    const data: unknown = form ? Object.fromEntries(new URLSearchParams(words)) : JSON.parse(words);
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
  if (form) {
    const from = new URLSearchParams(url.search).get('status') ?? 'pending';
    return new Response(null, { status: 303, headers: { Location: `/edit/messages/?status=${STATUSES.includes(from as Status) ? from : 'pending'}&did=${done.meta.changes ? status : 'gone'}`, 'Cache-Control': 'no-store' } });
  }
  if (done.meta.changes === 0) return fail('not_found', 404);
  return json({ ok: true, id, status, counts: await counts() });
}
