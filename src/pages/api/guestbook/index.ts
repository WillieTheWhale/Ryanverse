// /api/guestbook/   GET the approved entries   POST a new entry, which waits for approval
// The work is in ../_lib/guestbook.ts; see ../_lib/gate.ts for why it is loaded this way, and notes/api.md for the rules.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../_lib/gate';

export const prerender = false;

const load = () => import('../_lib/guestbook');

export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.list(ctx));
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.sign(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
