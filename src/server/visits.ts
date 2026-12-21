// The visitor counter. A visit is a browser's first view of the blog in a session: the page asks to be counted once
// per session (src/heaven/counter.ts) and this file decides whether the request is one.
import type { APIContext } from 'astro';
import { db, now } from './db';
import { fail, json } from './gate';
import { isRobot, prune, sameOrigin, visitor } from './visitor';

/** How long one visitor stays counted, in seconds. */
const HOLD = 30 * 60;

const read = () => db().prepare('SELECT count FROM visits WHERE id = 1');

export async function get(): Promise<Response> {
  const row = await read().first<{ count: number }>();
  return json({ count: row?.count ?? 0 });
}

export async function post({ request, url }: APIContext): Promise<Response> {
  if (!sameOrigin(request, url)) return fail('origin', 403);
  if (isRobot(request.headers.get('user-agent'))) {
    const row = await read().first<{ count: number }>();
    return json({ count: row?.count ?? 0, counted: false });
  }
  const at = now();
  const who = await visitor(request, at);
  const d = db();
  // One transaction. The first two statements test the same thing against the same rows (the first does not touch
  // `marks`), so either both happen or neither does, and two requests at once cannot both be counted.
  const unseen = "NOT EXISTS (SELECT 1 FROM marks WHERE kind = 'visit' AND hash IN (?1, ?2) AND until > ?3)";
  const [counted, , , after] = await d.batch([
    d.prepare(`UPDATE visits SET count = count + 1 WHERE id = 1 AND ${unseen}`).bind(who.id, who.old, at),
    d.prepare(`INSERT INTO marks (kind, hash, until) SELECT 'visit', ?1, ?4 WHERE ${unseen}`).bind(who.id, who.old, at, at + HOLD),
    prune(at),
    read(),
  ]);
  const row = after!.results[0] as { count: number } | undefined;
  return json({ count: row?.count ?? 0, counted: counted!.meta.changes > 0 });
}
