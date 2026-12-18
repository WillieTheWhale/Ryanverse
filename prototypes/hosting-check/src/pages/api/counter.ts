import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

export const GET: APIRoute = async () => {
  const row = await env.DB.prepare('SELECT count FROM visits WHERE id = 1').first<{ count: number }>();
  return Response.json({ count: row?.count ?? 0, runtime: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown' });
};

export const POST: APIRoute = async () => {
  const row = await env.DB.prepare('UPDATE visits SET count = count + 1 WHERE id = 1 RETURNING count').first<{ count: number }>();
  return Response.json({ count: row?.count });
};
