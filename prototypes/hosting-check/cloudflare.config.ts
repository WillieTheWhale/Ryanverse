import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'hosting-check',
    compatibilityDate: '2026-12-01',
    env: {
      // Local id of this D1 database (in .cloudflare/state) is "DB-hosting-check" (= `${binding}-${worker name}`).
      DB: bindings.d1({ name: 'hosting-check-db' }),
      // Keystatic GitHub mode. Local values come from .dev.vars; in production set them as Worker secrets.
      KEYSTATIC_GITHUB_CLIENT_ID: bindings.secret(),
      KEYSTATIC_GITHUB_CLIENT_SECRET: bindings.secret(),
      KEYSTATIC_SECRET: bindings.secret(),
    },
  },
});
