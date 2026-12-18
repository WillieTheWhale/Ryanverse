import type { APIRoute } from 'astro';
export const prerender = false;
export const GET: APIRoute = () =>
  Response.json({
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
    processVersionsNode: (globalThis as any).process?.versions?.node ?? null,
    hasWebSocketPair: typeof (globalThis as any).WebSocketPair !== 'undefined',
  });
