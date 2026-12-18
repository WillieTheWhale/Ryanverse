import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

// Public list: approved entries only.
export const GET: APIRoute = async () => {
  const { results } = await env.DB.prepare(
    "SELECT id, name, message, created_at FROM guestbook WHERE status = 'approved' ORDER BY id DESC LIMIT 50",
  ).all();
  return Response.json(results);
};

// New entries are held as 'pending' until the owner approves them.
export const POST: APIRoute = async ({ request }) => {
  const data = await request.json().catch(() => null) as { name?: string; message?: string } | null;
  const name = data?.name?.trim().slice(0, 60);
  const message = data?.message?.trim().slice(0, 1000);
  if (!name || !message) return Response.json({ error: 'name and message required' }, { status: 400 });
  const row = await env.DB.prepare('INSERT INTO guestbook (name, message) VALUES (?, ?) RETURNING id, status')
    .bind(name, message).first();
  return Response.json(row, { status: 201 });
};
