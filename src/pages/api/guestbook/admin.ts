// /api/guestbook/admin/   the owner's side: GET a list by status, POST approve | reject | delete
// Needs "Authorization: Bearer <GUESTBOOK_ADMIN_TOKEN>". The work is in ../_lib/admin.ts; notes/api.md has the rules.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../_lib/gate';

export const prerender = false;

const load = () => import('../_lib/admin');

export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.list(ctx));
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.act(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
