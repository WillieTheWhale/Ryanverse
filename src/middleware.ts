// Runs before every page and request.
//  1. Ryan's desk (/edit/), the editor (/keystatic/) and everything they send are for people who are signed in.
//  2. Pages are drawn from the newest content.
//  3. Vercel may keep a copy of a public page. The copies are dropped on every save (src/server/files.ts).
import { defineMiddleware } from 'astro:middleware';
import { refresh } from './server/files';
import { fail } from './server/gate';
import { whoIs } from './server/people';

const DESK = /^\/(api\/)?(edit|keystatic)(\/|$)/;
const DOOR = /^\/(api\/)?edit\/(login|invite)\/?$/;
const PLAIN = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname, api = path.startsWith('/api/'), desk = DESK.test(path);
  let current = true;
  if (desk || path.startsWith('/api/seen')) ctx.locals.person = await whoIs(ctx.cookies).catch(() => null);
  if (desk && !DOOR.test(path) && !ctx.locals.person) {
    if (path.startsWith('/api/keystatic')) return new Response('You are signed out. Open /edit/ in a new tab, sign in there, then come back here and press Save again. Nothing you wrote is lost.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
    if (api) return fail('signed_out', 401);
    return new Response(null, { status: 303, headers: { Location: `/edit/login/${path === '/edit/' || path === '/edit' ? '' : `?next=${encodeURIComponent(path)}`}`, 'Cache-Control': 'no-store' } });
  }
  if (!path.startsWith('/media/')) current = await refresh();

  const response = await next(), h = response.headers;
  for (const [k, v] of Object.entries(PLAIN)) if (!h.has(k)) h.set(k, v);
  if (path.startsWith('/heaven') || desk || api) h.set('X-Robots-Tag', 'noindex, nofollow');
  if (desk) { h.set('Cache-Control', 'no-store'); h.set('X-Frame-Options', 'DENY'); h.set('Referrer-Policy', 'same-origin'); }
  else if (!api && !h.has('Cache-Control') && ctx.request.method === 'GET') {
    h.set('Cache-Control', 'public, max-age=0, must-revalidate');
    if (response.status === 200 && current) {
      h.set('Vercel-CDN-Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
      h.set('Vercel-Cache-Tag', 'site');
    }
  }
  return response;
});
