# Build log (kept current so work can resume after a context reset)

## Rules in force
- Never contact Ryan or anyone. Questions go in QUESTIONS.md.
- Do not buy a domain. Deploy only to the owner's Vercel project; accounts and terms are the owner's to accept.
- Never invent facts about Ryan. Missing facts are marked slots. No posts or lines in his voice.
- The old site is not used in any way.
- Node: `source scripts/env.sh` first (Node 24 via nvm; the machine default stays as it was). Blender: `$BLENDER`.
- One writer per folder for subagents. Only the lead runs `npm install` in the repo root and commits.
- Downloads go in their own folders under `assets/source/`; Python that reads them runs with `-I`.

## Status (19 Dec 2026)
- [x] Look at the pins: notes/direction.md, notes/RULES.md
- [x] Project, content model, assets: content/, keystatic.config.ts, src/lib/
- [x] Forest and light prototypes; forest chosen: points sampled from Poly Haven models (prototypes/)
- [x] Front pages, content, CV PDF
- [x] Forest, door and light on the real pages (src/forest/)
- [x] Finds in the forest
- [x] Machine frame prototype reviewed (prototypes/machine/)
- [x] Blog at /heaven (src/heaven/, src/pages/heaven/): frame (polished and synced), pages, post blocks, windows, player and
      Winamp (5 skins), sounds, counter and guest book (D1), walking star, shelves, demo post with its three photos.
      All agents have handed back; their notes are notes/api.md, notes/player.md, prototypes/machine/README.md, src/figures/SOURCES.md.
- [x] Research figures (src/figures/): on /research/, checked by keyboard at laptop and phone size
- [x] Editor test (now part of scripts/ryantest.mjs)
- [x] Production build: `npm run prod` (4330). A build has no /dev/ (test pages live in src/devpages/,
      added under /dev/ on dev servers only). GitHub-mode build checked to the sign-in redirect.
- [x] Acceptance script `scripts/accept.mjs`, accessibility script `scripts/a11y.mjs`, screenshot script `scripts/screens.mjs`
- [x] Fresh-agent reviews (notes/review/<name>/REPORT.md): visitor, design, accessibility, fact check. The quick fixes
      went in; what is still open is in notes/review/KNOWN-ISSUES.md. The performance review was not run.
- [x] Ryan's LinkedIn profile photo on the home page (content/home.mdoc; original under assets/source/shipped/front/headshot/)
- [x] Pushed to https://github.com/WillieTheWhale/Ryanverse (public). The history there is 20 commits, one per part of
      the work. The first, shorter history is kept only on the build machine (branch `local-history`).
- [x] GitHub Pages: https://williethewhale.github.io/Ryanverse/ held the preview; since 21 Dec 2026 it redirects to the live site.
- [x] 21 Dec 2026: the blue box on the home page is harder to spot (`--door` in tokens.css, src/forest/door.ts).
- [x] 21 Dec 2026: backend for Vercel: login, desk at /edit/, editor for every text, undo, message board, visitor numbers
      (src/server/, src/desk/, src/pages/edit/; notes/api.md). Replaces the Cloudflare Worker, D1 and the token page.
- [x] 21 Dec 2026: live at https://ryan-parsaee.vercel.app (Vercel project `ryan-parsaee`, Turso database `ryan-parsaee`, both on
      free plans). The whole of ryantest ran against it once, then the database was emptied. Do not run it there again:
      it writes into the site.
- [ ] Not done: a domain, tests on a real phone and in Firefox.

## Things learned the hard way
- `trailingSlash: 'ignore'`: the editor's own requests (/api/keystatic/...) have no slash. Site links still end in one.
- The editor keeps a picture chosen in a post block in `<folder>/<post-slug>/<file>`, and on save it drops any picture value
  that is not there. That is why stickers and buttons are chosen from a shelf by name (`shelf="..."`, lists in
  src/heaven/stickers.json and buttons.json) and why a post's photos live in public/heaven/photos/<post-slug>/.
- Date fields start as today, or "Create" does nothing for a post.
- In the role form the page chooser needs typing key by key in tests.
- A safety check refuses long inline Python in shell heredocs: write the script to the scratchpad and run it with `python3 -I`.
- A script the test driver runs in a page (evaluate, waitForSelector) counts as a press to the browser. A check for
  "nothing before a press" must keep its hands off the page until it has read the result.
- `body{display:grid;place-items:center}` centres the machine. In the plain version the body becomes a block, and
  `place-items` must be reset too, or Chromium sizes the page to its contents (it was 448 px wide on a 390 px phone).
- `astro preview` binds to whatever "localhost" resolves to; the script pins it to 127.0.0.1.
- The editor's style system rejects `calc()`; a Vite plugin turns its `100vh` into `100%` so that the bar fits above it.
- Node runs the TypeScript in src/server/ directly for the scripts: no parameter properties, no enums, imports with `.ts`.
- Under the Node adapter `Astro.url` falls back to localhost unless `security.allowedDomains` names the host.
- `vercel build` writes over `dist/`; a local server started before it then lacks its files. Run `npm run build` again.
- `vercel cache invalidate --tag site` shows the old page once more; a save uses the immediate kind.
- After deleting an entry the editor logs React error 520 and recovers by itself.

## How the blog is put together
- `src/heaven/Machine.astro` is the layout of every /heaven page: the frame (rendered picture cut into slices,
  `src/heaven/frame/`, copied from the prototype by `scripts/heaven/sync-frame.mjs`), the live controls and the screen.
- `src/heaven/machine.ts` runs the live parts; `nav.ts` swaps the screen's content between pages without a reload;
  `windows.ts` is the small-window manager; `strange.ts` holds the odd buttons; `blocks.ts` wires post blocks.
- Post blocks: `src/heaven/blocks/*.astro`, drawn from Markdoc tags (see `src/lib/markdoc.ts`, `keystatic.config.ts`).
- Period pictures on the shelf: `scripts/heaven/shelf.py` (GIFs, icons, buttons, avatars -> public/heaven/, gifs.json, buttons.json, avatars.json).
  Every GIF and button gets a still frame (.png) for when nothing may move, and is slowed if it would flash over 3 times a second.
- 98.css / XP.css scoped to `.w98` / `.wxp`: `scripts/heaven/periodcss.mjs` -> public/heaven/ui/.
- Plain version ("low road"): `src/heaven/lowroad.css`. Browsers with scripting off get it; `?lr` in the address shows it
  for tests. The LR key that switched to it was removed on 19 Dec 2026 at the owner's request, from the page, the phone's
  menu and the rendered frame, and nothing is stored about it any more.
- Tests (README.md has the table): `scripts/accept.mjs`, `scripts/a11y.mjs`, `scripts/heaven/blogtest.mjs [--webkit]`, `scripts/doortest.mjs`
  against the preview on 4330; `scripts/ryantest.mjs` and `scripts/apitest.mjs` start their own server and database.
  `scripts/heaven/probe.mjs <url>` lists failed requests.

## Asset logs
- `assets/shipped.jsonl` (agents append), `assets/shipped-shelf.jsonl` (shelf.py rewrites it), `assets/shipped-forest.jsonl` (forest models).
- Both credits pages (`/credits/`, `/heaven/credits/`) and ASSETS.md are made from these.

## Servers started by the lead (stop by pid when done)
- static: `python3 -I -m http.server 4500` from the repo root
- production preview on 4330 (`npx astro preview stop`)
