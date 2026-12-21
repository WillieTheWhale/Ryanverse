// /api/visits/   GET { count }   POST counts one visit, then { count, counted }
// The work is in src/server/visits.ts; notes/api.md for the rules.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../../server/gate';


const load = () => import('../../server/visits');

export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.get());
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.post(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
