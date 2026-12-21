// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';

// Pages are drawn when they are asked for, so that what Ryan changes in the editor shows at once. Vercel keeps a copy
// of each page and is told to drop the copies on every save (src/server/files.ts), so visitors still get plain, fast pages.
//   on Vercel, or with SITE_MODE=vercel   the build Vercel runs
//   anywhere else                         an ordinary Node server: `npm run dev`, `npm run prod`
const online = !!process.env.VERCEL || process.env.SITE_MODE === 'vercel';
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://example.invalid');

// The test pages in src/devpages/ (player, star) exist only on a dev server, under /dev/.
// The test scripts use them; a production build has no /dev/ at all.
const devPages = () => ({
  name: 'dev-pages',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      for (const name of ['player', 'star']) injectRoute({ pattern: `/dev/${name}`, entrypoint: `./src/devpages/${name}.astro` });
    },
  },
});

// The editor fills the whole window, but a bar with the way back stands above it (src/pages/keystatic/[...path].astro).
const editorBelowTheBar = {
  name: 'editor-below-the-bar',
  transform(code, id) {
    if (id.includes('/@keystatic/core/') && code.includes('"100vh"')) return { code: code.replaceAll('"100vh"', '"100%"'), map: null };
  },
};

export default defineConfig({
  site,
  output: 'server',
  trailingSlash: 'ignore',                 // not 'always': the editor's own requests (/api/keystatic/tree) have no slash and would get a 404
  adapter: online ? vercel({ maxDuration: 30 }) : node({ mode: 'standalone' }),
  session: false,
  // the addresses the local server may believe it has; Vercel looks after its own
  security: online ? {} : { allowedDomains: [{ hostname: '127.0.0.1' }, { hostname: 'localhost' }] },
  image: { service: passthroughImageService() },
  integrations: [react({ include: ['**/desk/*.tsx'] }), devPages()],
  server: { port: 4321 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: { plugins: [editorBelowTheBar], build: { assetsInlineLimit: 0 } },
});
