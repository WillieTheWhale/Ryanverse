// /api/seen/   POST { page, from }: one page was opened. The work is in src/server/seen.ts.
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../../server/gate';
export const POST: APIRoute = (ctx) => serve(ctx, () => import('../../server/seen'), (api) => api.post(ctx));
export const ALL: APIRoute = () => refuseMethod('POST');
