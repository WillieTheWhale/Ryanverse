import type { APIRoute } from 'astro';

// The front of the site may be read by search engines. The blog is not blocked here on purpose: its pages carry
// "noindex", and a crawler has to be allowed to open a page to see that. The desk and the API are nobody's business.
export const GET: APIRoute = ({ site }) => {
  const lines = ['User-agent: *', 'Disallow: /edit', 'Disallow: /keystatic', 'Disallow: /api/'];
  if (site && site.hostname !== 'example.invalid') lines.push('', `Sitemap: ${new URL('/sitemap.xml', site).href}`);
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
