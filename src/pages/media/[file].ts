// A picture added in the editor. Its address is its fingerprint, so what is behind an address never changes.
import type { APIRoute } from 'astro';
import { blob } from '../../server/files';

export const GET: APIRoute = async ({ params }) => {
  const sha = /^([0-9a-f]{40})\.\w{1,5}$/.exec(params.file ?? '')?.[1];
  const found = sha ? await blob(sha) : null;
  if (!found?.type.startsWith('image/')) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(found.body), { headers: {
    'Content-Type': found.type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Vercel-CDN-Cache-Control': 'public, s-maxage=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",      // an SVG opened by itself can do nothing
  } });
};
