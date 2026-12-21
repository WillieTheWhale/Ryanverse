// What the editor asks of the server: the list of files, one file, and a save.
// The middleware has already made sure that somebody is signed in.
import type { APIRoute } from 'astro';
import { Refused, read, save, tree } from '../../../server/files';
import { readBody } from '../../../server/text';
import { sameOrigin } from '../../../server/visitor';

const say = (text: string, status: number) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
const MAX = 4.4 * 1024 * 1024;      // Vercel takes no larger request than 4.5 MB

export const GET: APIRoute = async ({ params, request }) => {
  if (request.headers.get('no-cors') !== '1') return say('Bad request', 400);
  const [what, sha = '', ...rest] = (params.path ?? '').split('/');
  if (what === 'tree') return Response.json(await tree());
  if (what === 'blob' && /^[0-9a-f]{40}$/.test(sha)) {
    const body = await read(sha, rest.join('/'));
    if (typeof body === 'string') return new Response(null, { status: 302, headers: { Location: body } });
    if (body) return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'application/octet-stream' } });
  }
  return say('Not found', 404);
};

export const POST: APIRoute = async ({ params, request, url, locals }) => {
  if (params.path !== 'update' || request.headers.get('no-cors') !== '1' || !sameOrigin(request, url)) return say('Bad request', 400);
  const body = await readBody(request, MAX);
  if (!body) return say('That is too much for one save: the pictures in it are too big together. Save with fewer or smaller pictures.', 413);
  try {
    const sent = JSON.parse(new TextDecoder().decode(body)) as { additions: { path: string; contents: string }[]; deletions: { path: string }[] };
    await save(locals.person!.shown, sent.additions.map((a) => ({ path: String(a.path), body: new Uint8Array(Buffer.from(String(a.contents), 'base64url')) })), sent.deletions.map((x) => String(x.path)));
    return Response.json(await tree());
  } catch (err) {
    if (err instanceof Refused) return say(err.message, 422);
    console.error(`[editor] a save failed: ${(err as Error)?.name}: ${String((err as Error)?.message).slice(0, 200)}`);
    return say('That was not saved: the server did not answer properly. Wait a moment, then press Save again.', 500);
  }
};
