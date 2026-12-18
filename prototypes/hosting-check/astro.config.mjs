// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';

// SITE_MODE selects one of three setups (all tested, see ../../notes/hosting.md):
//   (unset)  Cloudflare adapter: astro dev/build/preview run server code in workerd; D1 endpoints work;
//            Keystatic routes are included (only useful with GitHub storage: PUBLIC_KEYSTATIC_STORAGE=github).
//   edit     No adapter, Node dev server: Keystatic local mode can write files. D1 endpoints do NOT work here.
//   static   No adapter, no Keystatic, pure static HTML in dist/ (pair with the separate Worker in api-worker/).
const mode = process.env.SITE_MODE ?? 'cloudflare';

export default defineConfig({
  output: 'static', // every page is prerendered unless it says `export const prerender = false`
  adapter:
    mode === 'cloudflare'
      ? cloudflare({
          prerenderEnvironment: 'node', // REQUIRED: Keystatic's reader needs the real filesystem at build time
          imageService: 'passthrough', // don't auto-add a Cloudflare Images binding
        })
      : undefined,
  session: false, // don't auto-add a KV binding for sessions
  // NO_KEYSTATIC=1 leaves the editor routes out of a Cloudflare build (editing only via SITE_MODE=edit on the owner's computer)
  integrations: [react(), ...(mode === 'static' || process.env.NO_KEYSTATIC === '1' ? [] : [keystatic()])],
  server: { port: mode === 'edit' ? 4401 : 4400 },
  vite: {
    // keystatic's API pulls CommonJS deps; without pre-bundling, workerd dev fails with "exports is not defined"
    optimizeDeps: { include: ['@keystatic/core/api/generic', '@keystatic/astro/api'] },
  },
});
