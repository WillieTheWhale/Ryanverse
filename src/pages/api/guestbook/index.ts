// /api/guestbook/   GET the approved entries   POST a new entry, which waits for approval
// The work is in src/server/guestbook.ts; notes/api.md for the rules.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../../../server/gate';

const load = () => import('../../../server/guestbook');

export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.list(ctx));
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.sign(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
