// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import sitemap from '@astrojs/sitemap';
import contentWatch from './scripts/content-watch.mjs';

// SITE_MODE picks the setup. All of these were tested; see notes/hosting.md.
//   (unset)  Cloudflare adapter. `astro dev`, `build` and `preview` run server code in workerd, so the guest book,
//            the counter and the online editor (GitHub mode) work exactly as they will when deployed.
//   edit     No adapter, plain Node dev server. The editor at /keystatic writes straight to the files in content/.
//            The guest book and counter do not run in this mode.
const mode = process.env.SITE_MODE ?? 'cloudflare';
// The editor is built in only where it can save: on your own computer (edit mode), or online when it commits to
// GitHub (README.md, "Editing online"). Any other build has no /keystatic at all, and is about 1 MB lighter for it.
const editor = mode === 'edit' || process.env.PUBLIC_KEYSTATIC_STORAGE === 'github';
const site = process.env.SITE_URL || 'https://example.invalid';   // set SITE_URL when a domain exists

// The test pages in src/devpages/ (guest book, player, star) exist only on a dev server, under /dev/.
// The test scripts use them; a production build has no /dev/ at all.
const devPages = () => ({
  name: 'dev-pages',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      for (const name of ['guestbook', 'player', 'star']) injectRoute({ pattern: `/dev/${name}`, entrypoint: `./src/devpages/${name}.astro` });
    },
  },
});

export default defineConfig({
  site,
  output: 'static',                       // every page is plain HTML unless it says `export const prerender = false`
  trailingSlash: 'ignore',                 // not 'always': the editor's own requests (/api/keystatic/tree) have no slash and would get a 404
  adapter: mode === 'cloudflare'
    ? cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' })   // 'node': the content reader needs real files at build time
    : undefined,
  session: false,
  integrations: [
    ...(editor ? [react(), keystatic()] : []), contentWatch(), devPages(),
    sitemap({ filter: (page) => !/\/(heaven|keystatic|api|dev)(\/|$)/.test(new URL(page).pathname) }),   // the blog stays out of the site map
  ],
  server: { port: mode === 'edit' ? 4321 : 4320 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: {
    cacheDir: mode === 'edit' ? 'node_modules/.vite' : 'node_modules/.vite-cf',   // the two modes can run side by side without sharing a cache
    optimizeDeps: editor ? { include: ['@keystatic/core/api/generic', '@keystatic/astro/api'] } : {},   // without this workerd dev fails on CommonJS deps
    build: { assetsInlineLimit: 0 },
  },
});
