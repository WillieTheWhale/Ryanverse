# Hosting check: Astro 7.5.2 + @astrojs/cloudflare 15 + Keystatic + D1 (tested 2026-12-19)

Test project: `prototypes/hosting-check/` (own `package.json`, runnable). Node 24.24 via `source scripts/env.sh`, npm 11.21.
Installed: astro 7.5.2, @astrojs/cloudflare 15.0.0 (pulls @cloudflare/vite-plugin 2.2.0, vite 8.4.4, miniflare/workerd 2026-12-16),
@keystatic/core 0.6.10, @keystatic/astro 6.0.0, @astrojs/react 7.1.10, react 19.3.1, @markdoc/markdoc 0.7.0, wrangler 4.176.0, cf 1.2.0.
Nothing touched a Cloudflare account; all D1 is miniflare under `.cloudflare/state`.

## Biggest finding first
**@astrojs/cloudflare 15 no longer reads `wrangler.jsonc`/`wrangler.toml`.** The Worker is configured in `cloudflare.config.ts`
(helpers from the `cf` package: `npm i -D cf`). With only a wrangler file the adapter throws:
`Found 'wrangler.jsonc' but no 'cloudflare.config.ts'. @astrojs/cloudflare no longer reads Wrangler configuration files ... Run 'npx cf migrate --bundler vite'`.
Astro's docs (v15 upgrade): "Remove wrangler, then install cf". Wrangler 4.176 still works and prints a banner recommending `cf`.
Build output is no longer `dist/` but `.cloudflare/output/v1/` (Build Output Spec: `workers/default/{bundle,assets}`).

## 1. Install + build: yes
`npm install astro@7.5.2 @astrojs/cloudflare@15.0.0 @keystatic/core@0.6.10 @keystatic/astro@6.0.0 @astrojs/react react@19 react-dom@19 @markdoc/markdoc wrangler@4.176.0 && npm i -D cf@1.2.0`
→ `added 448 packages`, no peer conflicts. npm 11 blocks postinstall scripts of workerd/esbuild (`install-scripts not yet covered by allowScripts`);
harmless: `npx workerd --version` → `workerd 2026-12-16`, esbuild 0.28.2 runs (binaries come from optional deps).
`npx astro build` → `[build] Complete!`. Working configs (full files in the prototype):

```js
// astro.config.mjs (core of it)
output: 'static',
adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }),
session: false,
integrations: [react(), keystatic()],
vite: { optimizeDeps: { include: ['@keystatic/core/api/generic', '@keystatic/astro/api'] } },
```
```ts
// cloudflare.config.ts
import { bindings, defineConfig } from 'cf/config';
export default defineConfig({ worker: {
  name: 'hosting-check', compatibilityDate: '2026-12-01',
  env: {
    DB: bindings.d1({ name: 'hosting-check-db' }),          // no id → auto-provisioned on deploy
    KEYSTATIC_GITHUB_CLIENT_ID: bindings.secret(),           // must be declared, see Q3
    KEYSTATIC_GITHUB_CLIENT_SECRET: bindings.secret(),
    KEYSTATIC_SECRET: bindings.secret(),
  } } });
```
Without `session: false` the adapter adds a `SESSION` KV binding; without `imageService` it adds an `IMAGES` (Cloudflare Images) binding
(log: `Enabling image processing with Cloudflare Images ... "IMAGES" Images binding`). Both removed → worker.config.json env = `DB, ASSETS` only.

## 2. `astro dev` runtime + Keystatic local mode
- Server code runs in **workerd**: `GET /api/runtime` → `{"userAgent":"Cloudflare-Workers","processVersionsNode":"24.22.2"}` (Node-compat shim, not Node).
- `/keystatic` → 200, but `/api/keystatic/*` first failed with `Internal server error: exports is not defined at .../runner-worker/index.js:97`
  (CJS deps not pre-bundled). With the `optimizeDeps.include` above it gets further and fails **by design**:
  `500 The Keystatic API route is running in a non-Node.js environment which is not supported with storage: { kind: 'local' }`
  (Keystatic's `worker` export condition hard-codes this). So local mode cannot work under the adapter.
- **Fix (tested): editing mode with no adapter.** `SITE_MODE=edit astro dev` (config sets `adapter: undefined`) → Node dev server:
  `/api/runtime` → `"userAgent":"Node.js/24"`. Playwright script `prototypes/hosting-check/drive.mjs` opened
  `/keystatic/collection/posts/create`, filled Title, clicked Create → `file exists: true src/content/posts/drive-test-mxuwo196.mdoc`.
  `drive-sticker.mjs` edited a sticker block and uploaded an image → file rewritten as
  `{% sticker image="/stickers/hello/blue.svg" size="small" /%}` and `public/stickers/hello/blue.svg` created.
  In edit mode the D1 endpoints fail (`cloudflare:workers` is not available in Node) — editing and API testing are separate commands.

## 3. Production build with GitHub mode: yes
`PUBLIC_KEYSTATIC_STORAGE=github astro build && astro preview --port 4402`, fake values in `prototypes/hosting-check/.dev.vars`:
- `/keystatic` → 200, renders "Log in with GitHub" (shot: `prototypes/hosting-check/shots/keystatic-github-preview.png`).
- `/api/keystatic/github/login` → `HTTP/1.1 307` `location: https://github.com/login/oauth/authorize?client_id=<fake>&redirect_uri=http%3A%2F%2Flocalhost%3A4402%2Fapi%2Fkeystatic%2Fgithub%2Foauth%2Fcallback`.
- First attempt returned 500: `Missing required config ... clientId (KEYSTATIC_GITHUB_CLIENT_ID) ...`. `.dev.vars` is only applied to names
  declared as `bindings.secret()` in `cloudflare.config.ts`; after declaring them → 307.
- Size (`cf deploy --prebuilt --dry-run`, nothing uploaded): **Total Upload 1408.67 KiB / gzip 337.48 KiB**. entry.mjs 811 KB, keystatic-api chunk 367 KB.
  Without Keystatic (`NO_KEYSTATIC=1`): **457.98 KiB / gzip 126.34 KiB**. Client JS for /keystatic ≈ 2.9 MB (only loaded on /keystatic).
  (Check against Cloudflare's current Worker size limit for the chosen plan; I did not verify the limit.)
- Node-compat flags: **none needed**. No `compatibilityFlags` set; compatibilityDate 2026-12-01 already exposes `node:*` APIs.
  The adapter adds `nodejs_als` only to its own build-time prerender worker.

## 4. Static pages + on-demand routes only where needed: yes
`output: 'static'` + `export const prerender = false` in `src/pages/api/{counter,guestbook,runtime}.ts`; Keystatic injects its two routes with
`prerender: false`. Build log `prerendering static routes ├─ /posts/drive-test-mxuwo196/index.html ├─ /posts/hello/index.html ├─ /index.html`.
Static files land in `.cloudflare/output/v1/workers/default/assets/` (index.html, posts/*/index.html, stickers/*, _astro/*, `_headers` with
immutable cache for `/_astro/*`). The Worker bundle only contains the api routes + Keystatic. Workers static assets serve files first,
so the Worker is invoked only for paths with no file.

## 5. D1 locally: works in `astro dev` and `astro preview` (same database)
Migration `prototypes/hosting-check/migrations/0001_init.sql`: `visits(id=1, count)` seeded with 0; `guestbook(id, name, message,
status DEFAULT 'pending' CHECK IN ('pending','approved','rejected'), created_at)`. Endpoints use `import { env } from 'cloudflare:workers'`
(`Astro.locals.runtime` is gone since adapter v13).
- How the local DB gets its tables: **not** with `cf`. `cf d1 migrations apply <id> --local` refuses anything but a real database UUID
  (`Expected a D1 database ID, but received <database>="DB" ...`) and its `--local` state is separate (`cf d1 list --local` → `[]`).
  Miniflare names an id-less D1 binding **`${binding}-${workerName}`** (found in miniflare `getDefaultBindingIdentifier`) → `DB-hosting-check`.
  A wrangler config used only for migrations (`migrations/wrangler.d1-local.jsonc`, `"database_id": "DB-hosting-check"`, `"migrations_dir": "."`) and:
  `wrangler d1 migrations apply DB --local --config migrations/wrangler.d1-local.jsonc --persist-to .cloudflare/state`
  → `Executing on local database DB (DB-hosting-check) from .cloudflare/state/v3/d1 ... 0001_init.sql ✅`.
  (Before that: `D1_ERROR: no such table: visits`. With id "DB" or "hosting-check-db" the tables went into a different sqlite file.)
- Dev (`astro dev`, :4400): `POST /api/counter` → `{"count":1}`, `{"count":2}`; `POST /api/guestbook {"name","message"}` → `201 {"id":1,"status":"pending"}`;
  `GET /api/guestbook` → `[]` (pending hidden).
- Preview (`astro preview`, runs the built Worker in workerd): counter continued at 3 (same `.cloudflare/state`), new entry pending; approve with
  `wrangler d1 execute DB --local --config migrations/wrangler.d1-local.jsonc --persist-to .cloudflare/state --command "UPDATE guestbook SET status='approved' WHERE id=2"`
  → `GET /api/guestbook` → `[{"id":2,"name":"Preview","message":"hi from preview",...}]`. Bad body → 400.

## 6. One command
`npm run prod` (in the prototype) = `npm run db:migrate:local && PUBLIC_KEYSTATIC_STORAGE=github astro build && astro preview --port 4402`.
Tested from a deleted `.cloudflare/state`: migration ✅, build Complete, preview up, `POST /api/counter` → `{"count":1}`, `/keystatic` 200, login 307.
Deploy (NOT run): `npm run build && npx cf deploy --prebuilt` (first deploy auto-creates the D1 db; set the 3 secrets as Worker secrets,
e.g. `cf deploy --secrets-file`), then the remote migration `cf d1 migrations apply <real-db-uuid>`. `cf deploy --prebuilt --dry-run` ran locally without login.

## 7. Static build + tiny separate Worker vs adapter
Tested: `./build-static.sh` (no adapter, no Keystatic, no `src/pages/api`) → plain `dist/` (236 KB, 3 pages). `api-worker/index.ts` (~40 lines) +
`api-worker/wrangler.jsonc` (`assets.directory: "../dist"`, `run_worker_first: ["/api/*"]`, D1 `DB`); `wrangler d1 migrations apply DB --local` then
`wrangler dev --port 4403` → `/`, `/posts/hello/`, sticker 200; `/nope` 404; counter/guestbook same results as above. Upload **1.29 KiB / gzip 0.58 KiB**.
**Recommendation: use the adapter only if online Keystatic (GitHub mode on the same domain) is wanted; otherwise static + tiny Worker.**
Why: the adapter path needed 5 non-obvious fixes found above (cloudflare.config.ts, prerenderEnvironment, optimizeDeps, secret declarations,
the `${binding}-${worker}` local DB id) and rides on brand-new, fast-moving pieces (vite-plugin 2.x, `cf` 1.x, Astro 7 detection); the static
build depends on none of them, cannot break page rendering at runtime, and its Worker is plain fetch code with standard wrangler D1 tooling.
Cost of the static variant: API routes live outside Astro (no `astro dev` for them; run `wrangler dev` next to it), and online editing needs
a separate deployment (e.g. the adapter build on a second Worker/subdomain, which Q3 shows works) or Keystatic Cloud.
Middle option also tested: adapter with `NO_KEYSTATIC=1` (126 KiB gzip) keeps APIs inside Astro but still carries the adapter's config fragility.

## 8. Keystatic reader + Markdoc at build time: yes, only with `prerenderEnvironment: 'node'`
Default (`'workerd'`) prerender **silently** produced no posts: build listed only `/index.html`, index showed an empty list, no error.
Probe page: `cwd=/bundle ERROR ENOENT no such file or directory, readdir '/bundle/src/content/posts'`. With `prerenderEnvironment: 'node'`:
`/posts/hello/index.html` → `<p>First paragraph with <strong>bold</strong>.</p><figure class="sticker sticker-large"><img src="/stickers/star.svg" alt="" width="320"></figure>`, `Markdoc.validate` → `[]`.
Minimal example (`keystatic.config.ts`, `src/pages/posts/[slug].astro` in the prototype):
```ts
// keystatic.config.ts
body: fields.markdoc({ label: 'Body', components: {
  sticker: block({ label: 'Sticker', schema: {
    image: fields.image({ label: 'Image', directory: 'public/stickers', publicPath: '/stickers/' }),
    size: fields.select({ label: 'Size', options: [{label:'Small',value:'small'},{label:'Large',value:'large'}], defaultValue: 'small' }),
  } }) } }),
```
```astro
---
const reader = createReader(process.cwd(), keystaticConfig);
const post = await reader.collections.posts.readOrThrow(Astro.params.slug!);
const { node } = await post.body();
const tags = { sticker: { selfClosing: true, attributes: { image: { type: String }, size: { type: String, default: 'small' } },
  transform(n, c) { const a = n.transformAttributes(c);
    return new Markdoc.Tag('figure', { class: `sticker sticker-${a.size}` }, [new Markdoc.Tag('img', { src: a.image, alt: '' }, [])]); } } };
const html = Markdoc.renderers.html(Markdoc.transform(node, { tags }));
---
<article set:html={html} />
```

## Recommended setup
1. In the real repo: `npm i @astrojs/cloudflare@15.0.0 && npm i -D cf wrangler` (wrangler only for local D1 migrations/execute).
2. Copy `prototypes/hosting-check/{astro.config.mjs,cloudflare.config.ts,keystatic.config.ts,migrations/}`; keep `output: 'static'`,
   `prerenderEnvironment: 'node'`, `session: false`, `imageService: 'passthrough'`, the `optimizeDeps.include`.
3. Storage switch in keystatic.config.ts via `import.meta.env.PUBLIC_KEYSTATIC_STORAGE` (not `process.env`).
4. Scripts: `edit` = `SITE_MODE=edit astro dev` (owner edits content, local mode); `dev` = `astro dev` (workerd + D1);
   `db:migrate:local` (wrangler helper config with `database_id: "<BINDING>-<worker name>"`); `prod` = migrate + build + `astro preview`.
5. Mark every API file `export const prerender = false`; everything else stays static. Read content only via `createReader(process.cwd(), config)`.
6. Add `.cloudflare/` to the root `.gitignore` (holds build output and the local D1 data; currently NOT ignored — I added a `.gitignore` in the prototype only).
7. Decide the editor-online question: if yes, ship the adapter build with GitHub mode + 3 secrets; if no, prefer the static + tiny Worker variant (Q7).

## Traps
- `wrangler.jsonc` is ignored/rejected by adapter 15; config is `cloudflare.config.ts` from `cf/config`. Output is `.cloudflare/output/v1`, not `dist/`.
- Default workerd prerender makes Keystatic's reader return nothing, silently (cwd `/bundle`). Use `prerenderEnvironment: 'node'`.
- Keystatic local mode can never run under the adapter (workerd); needs a no-adapter dev mode.
- `keystatic.config.ts` runs in the browser: `process.env` there → `ReferenceError: process is not defined` while hydrating the admin.
- `.dev.vars` values reach `getSecret()` only if declared as `bindings.secret()` in `cloudflare.config.ts`.
- `cf d1 migrations apply --local` cannot target the dev/preview database (needs a UUID, separate state). Local id of an id-less D1 binding = `${binding}-${workerName}`.
- Keystatic image fields inside a block save to `<directory>/<entry-slug>/<file>` and drop an image value that isn't under that folder
  (hand-written `image="/stickers/star.svg"` was removed on save).
- Astro 7 auto-backgrounds `astro dev`/`astro preview` when it detects an agent (prints pid; stop with `astro dev stop` / `astro preview stop`); in a normal terminal they run in the foreground.
- Adapter silently adds SESSION (KV) and IMAGES (Cloudflare Images) bindings unless `session: false` / `imageService` is set.
- npm 11 skips workerd/esbuild postinstall scripts; it did not break anything here. Wrangler sends anonymous telemetry by default (`WRANGLER_SEND_METRICS=false` turns it off).
