// The pages search engines may list. The blog stays out of it.
import type { APIRoute } from 'astro';
import { getPages } from '../lib/content';
export const GET: APIRoute = async ({ site, url }) => {
  const at = (path: string) => new URL(path, site && !site.hostname.endsWith('.invalid') ? site : url.origin).href.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const all = ['/', ...(await getPages()).map((p) => p.href), '/credits/'];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((p) => `<url><loc>${at(p)}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
