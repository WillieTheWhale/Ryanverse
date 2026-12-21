// Small facts that both the server and the pages need.

/** Page addresses the site uses itself. A page Ryan adds cannot have one of these. */
export const RESERVED = new Set(['heaven', 'api', 'keystatic', 'index', '404', 'images', 'forest', 'fonts', 'cv.pdf', 'dev', 'credits', 'edit', 'media', 'sitemap.xml', 'robots.txt', '_astro']);

/** The folders the editor may put pictures in (the image fields in keystatic.config.ts). */
export const PICTURE_DIRS = [
  'public/images/home/', 'public/images/pages/', 'public/images/finds/',
  'public/heaven/profile/', 'public/heaven/photos/', 'public/heaven/stickers/', 'public/heaven/popups/', 'public/heaven/mybuttons/', 'public/heaven/linkbuttons/',
];
