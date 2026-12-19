// /api/visits/   GET { count }   POST counts one visit, then { count, counted }
// The work is in _lib/visits.ts; see _lib/gate.ts for why it is loaded this way, and notes/api.md for the rules.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from './_lib/gate';

export const prerender = false;

const load = () => import('./_lib/visits');

export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.get());
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.post(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
