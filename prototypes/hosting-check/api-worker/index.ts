// Tiny Worker for the fully static variant: serves dist/ as static assets and handles /api/* only.
interface Env { DB: D1Database; ASSETS: Fetcher }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/counter') {
      if (request.method === 'POST') {
        const row = await env.DB.prepare('UPDATE visits SET count = count + 1 WHERE id = 1 RETURNING count').first();
        return Response.json(row);
      }
      return Response.json(await env.DB.prepare('SELECT count FROM visits WHERE id = 1').first());
    }
    if (url.pathname === '/api/guestbook') {
      if (request.method === 'POST') {
        const d = (await request.json().catch(() => null)) as { name?: string; message?: string } | null;
        const name = d?.name?.trim().slice(0, 60), message = d?.message?.trim().slice(0, 1000);
        if (!name || !message) return Response.json({ error: 'name and message required' }, { status: 400 });
        const row = await env.DB.prepare('INSERT INTO guestbook (name, message) VALUES (?, ?) RETURNING id, status').bind(name, message).first();
        return Response.json(row, { status: 201 });
      }
      const { results } = await env.DB.prepare("SELECT id, name, message, created_at FROM guestbook WHERE status = 'approved' ORDER BY id DESC LIMIT 50").all();
      return Response.json(results);
    }
    return env.ASSETS.fetch(request); // not reached for static files (assets are served first), kept for 404s
  },
};
