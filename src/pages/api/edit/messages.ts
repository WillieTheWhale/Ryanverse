// /api/edit/messages/   the guest book's owner: GET a list by status, POST approve | reject | delete
import type { APIRoute } from 'astro';
import { refuseMethod, serve } from '../../../server/gate';
const load = () => import('../../../server/messages');
export const GET: APIRoute = (ctx) => serve(ctx, load, (api) => api.list(ctx));
export const POST: APIRoute = (ctx) => serve(ctx, load, (api) => api.act(ctx));
export const ALL: APIRoute = () => refuseMethod('GET, POST');
