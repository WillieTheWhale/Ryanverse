// The part of the API that can run anywhere: the JSON helpers and the door in front of the handlers.
//
// The handlers (./visits, ./guestbook, ./admin) need the Cloudflare Workers runtime and its D1 database, which exist
// in `astro dev` (no SITE_MODE), `astro preview` and the deployed Worker, and do not exist on the editing server
// (SITE_MODE=edit, plain Node). So a route file never imports a handler at the top: it hands `serve` a loader, and
// the handler module is loaded when a request arrives, and only where it can work.
//
// Where it cannot, every endpoint answers 200 {"ok":false,"error":"unavailable"} (a form post: 303 ?error=unavailable).
// 200 on purpose: a page opened on the editing server then fails quietly, with no red line in the browser console
// and nothing in the server log. This answer is never given by the deployed Worker.
import type { APIContext } from 'astro';

/** Where a visitor without JavaScript lands after posting the form. */
export const PAGE = '/heaven/guestbook/';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

export function fail(error: string, status: number, extra?: Record<string, string>): Response {
  return json({ ok: false, error }, status, extra);
}

/** The answer to an ordinary form post: back to the guest book page, which says what happened. */
export function back(error?: string): Response {
  const to = error ? `${PAGE}?error=${encodeURIComponent(error)}#gb-error` : `${PAGE}?signed=1#gb-signed`;
  return new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
}

/** The media type of the request body, lower case, without parameters. */
export function bodyType(request: Request): string {
  return (request.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
}

/** True for what a browser sends when a <form> is submitted without script. */
export function isFormPost(request: Request): boolean {
  const type = bodyType(request);
  return request.method === 'POST' && (type === 'application/x-www-form-urlencoded' || type === 'multipart/form-data');
}

export function refuseMethod(allow: string): Response {
  return fail('method', 405, { Allow: allow });
}

// Node says "Node.js/24" here, workerd says "Cloudflare-Workers".
const inNode = typeof navigator !== 'undefined' && /^Node\.js/.test(navigator.userAgent ?? '');

/**
 * Loads a handler module and runs one of its handlers.
 * Nothing a visitor sent is ever logged: on a failure only the kind of error is, plus the database's own message
 * (which names tables and constraints, never values).
 */
export async function serve<M>(ctx: APIContext, load: () => Promise<M>, run: (api: M) => Response | Promise<Response>): Promise<Response> {
  let api: M;
  try {
    if (inNode) throw new Error('no Workers runtime');
    api = await load();
  } catch {
    return isFormPost(ctx.request) ? back('unavailable') : json({ ok: false, error: 'unavailable' });
  }
  try {
    return await run(api);
  } catch (err) {
    const e = err as { name?: unknown; message?: unknown } | null;
    const name = typeof e?.name === 'string' ? e.name : 'error';
    const told = typeof e?.message === 'string' && /^(D1_|api: )/.test(e.message) ? ` ${e.message.slice(0, 300)}` : '';
    console.error(`[api] ${ctx.request.method} ${ctx.url.pathname} failed: ${name}${told}`);
    return isFormPost(ctx.request) ? back('server') : fail('server', 500);
  }
}
