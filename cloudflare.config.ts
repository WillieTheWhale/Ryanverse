import { bindings, defineConfig } from 'cf/config';

// The Worker that serves the site. Static pages are plain files; only /api/* and /keystatic run code.
export default defineConfig({
  worker: {
    name: 'ryan-site',
    compatibilityDate: '2026-12-01',
    env: {
      // Guest book and visitor counter. Locally this database lives in .cloudflare/state as "DB-ryan-site".
      DB: bindings.d1({ name: 'ryan-site-db' }),
      // The guest book's approval page asks for this. Set it as a Worker secret; locally it comes from .dev.vars.
      GUESTBOOK_ADMIN_TOKEN: bindings.secret(),
      // Online editor (Keystatic in GitHub mode). See README.md, "Editing online".
      KEYSTATIC_GITHUB_CLIENT_ID: bindings.secret(),
      KEYSTATIC_GITHUB_CLIENT_SECRET: bindings.secret(),
      KEYSTATIC_SECRET: bindings.secret(),
    },
  },
});
