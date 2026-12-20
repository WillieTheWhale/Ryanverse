# Ryan Parsaee's site

A personal site in two halves.

- **The front** is quiet: a home page, six pages (Research, Medicine, Advocacy, URC, Writing, CV), a CV as a PDF, and a
  credits page. Behind the text stands a pine forest in fog, drawn live in 3D where the browser can, and as a still
  picture everywhere else.
- **The blog** is at `/heaven/`. It is reached through a door hidden on the home page, or by typing the address. It
  looks like a late-1990s handheld machine with a web browser inside: posts, a profile, a link directory, a guest book,
  a music player and a visitor counter. Search engines are told to leave it alone.

**Where it is.** The code is at <https://github.com/WillieTheWhale/Ryanverse>. A preview copy of the site is served
by GitHub Pages at <https://williethewhale.github.io/Ryanverse/>. The preview is plain files only: the visit counter
and the guest book do not run there, and search engines are asked not to list it. The real deploy (Cloudflare, under
Ryan's own domain) has not been run, and no domain or Cloudflare account was created for it.

**The text is a draft.** Ryan has not read the site. The bio and the sentences on each page were written for him
from his public profiles and are waiting for his review ([QUESTIONS.md](QUESTIONS.md)).

Other documents:

| File | What it is |
| --- | --- |
| [EDITING.md](EDITING.md) | One page for Ryan: how to add a tab, a role and a post |
| [QUESTIONS.md](QUESTIONS.md) | Everything that needs Ryan's answer before the site goes live |
| [ASSETS.md](ASSETS.md) | Every picture, sound, font and model the site ships, with its source and licence |
| [PLAN.md](PLAN.md) | The plan this was built from |
| `notes/` | Working notes: `direction.md` (the look), `facts.md` (the fact check), `hosting.md`, `api.md`, `player.md`, `STATE.md` |
| `notes/review/` | Four reviews by fresh readers (a visitor, a designer, accessibility, a fact check), and `KNOWN-ISSUES.md`: what they found that is still open |
| `screenshots/` | `first-look/`: the main pages at laptop and phone size and the door sequence. `editor/`: the editor |

## Run it

You need Node 22.23.4 or newer (it was built and tested on Node 24.24) and npm.

```bash
npm install
```

```bash
npm run prod
```

`npm run prod` sets up the local database, builds the site and serves the finished build at
`http://127.0.0.1:4330`. This is the site exactly as it would be deployed, with a working guest book and counter.
Stop it with `npx astro preview stop`.

Two more ways to run it while working on it:

| Command | Address | What for |
| --- | --- | --- |
| `npm run edit` | `http://127.0.0.1:4321` | Changing the content. The editor is at `/keystatic` and writes straight to the files in `content/`. The guest book and counter do not run in this mode. |
| `npm run dev` | `http://127.0.0.1:4320` | Working on the code with the guest book and counter running (in Cloudflare's local runtime). No editor in this mode. Run `npm run db:migrate:local` once first. |

The two can run side by side. To start a second server of the same kind, add `--ignore-lock`
(`npx astro dev --ignore-lock`).

To sign in to the guest book's desk at `/heaven/admin/` on your own computer, copy `.dev.vars.example` to `.dev.vars`
and give `GUESTBOOK_ADMIN_TOKEN` a value of at least 16 characters. `.dev.vars` is never committed.

## Change the content

Everything a visitor reads is in `content/`, one file per page, role, award, publication, post, link and find. Ryan
never has to open those files: the editor does it. [EDITING.md](EDITING.md) shows how.

A few things happen on their own:

- A new page appears in the menu. A new role appears on the CV page, in the CV PDF, and on any page it is listed for.
- A post is marked "new" for thirty days.
- Pictures added through the editor get smaller copies for phones at the next build (`npm run images` does it by hand).
- The newsletter and Substack links stay hidden until their addresses are filled in under Site settings.

### Editing online

By default the editor exists only on your own computer (`npm run edit`), and a deployed site has no `/keystatic` at
all. To edit from anywhere, the site can be built with the editor in "GitHub mode": Ryan signs in with GitHub at
`/keystatic`, and every save becomes a commit to the repository. The host then rebuilds the site from that commit.

This was tested only as far as the sign-in redirect, with placeholder values: the editor page loads and
`/api/keystatic/github/login` sends the browser to GitHub's sign-in page with the right return address. A real
sign-in and a real save were not tested, because that needs a GitHub repository and a GitHub App, and none was created.

To set it up:

1. Put this repository on GitHub (private is fine).
2. Create a GitHub App for the editor. Keystatic's own guide walks through it: <https://keystatic.com/docs/github-mode>.
   The app's callback address is `https://<the site's address>/api/keystatic/github/oauth/callback`.
3. Build with these two variables set:

   ```bash
   PUBLIC_KEYSTATIC_STORAGE=github PUBLIC_KEYSTATIC_REPO=<owner>/<repository> npm run build
   ```

4. Give the Worker these three secrets (from the GitHub App, plus one long random string):
   `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET`.
   They are already declared in `cloudflare.config.ts`; only the values are missing.
5. Connect the repository to the host so that a new commit triggers a build, or rebuild and deploy by hand after editing.

## Deploy

### The GitHub Pages preview

The repository's `gh-pages` branch is served at <https://williethewhale.github.io/Ryanverse/>. To refresh it:

```sh
npm run build
npm run pages
sh scripts/pages-publish.sh
```

- `npm run pages` (`scripts/pages.mjs`) copies the build's plain files to `pages-dist/` and rewrites them for the
  `/Ryanverse/` path. A project site on GitHub Pages lives under the repository's name, and every address the site
  writes starts at the root (`/heaven/`, `/forest/data/…`), so the copy needs the prefix. The source and the usual
  build are left as they are. `PAGES_BASE` and `PAGES_ORIGIN` change where the copy expects to live.
  `node scripts/pages.mjs --serve 4600` makes the copy and serves it at `http://127.0.0.1:4600/Ryanverse/`.
- `scripts/pages-publish.sh` commits `pages-dist/` as a one-commit `gh-pages` branch and pushes it over the old one.
  If `git push` asks for a password, run `gh auth setup-git` once.
- GitHub Pages has no server code. In the preview the counter shows dashes, the guest book says it is not running,
  and the guest book's admin page is left out. Everything else is the same site.
- Every page of the preview asks search engines not to list it (`NOINDEX` in `scripts/pages.mjs`).

### Cloudflare (the real deploy)

**None of this was run.** No Cloudflare account was used. The commands below are the ones the tools document, and the
build they upload is the same one `npm run prod` serves locally.

The site is one Cloudflare Worker: plain files for every page, plus a little server code for the counter and the guest
book, which keep their data in a D1 database. The Worker's settings are in `cloudflare.config.ts`.

1. Sign in to Cloudflare with the `cf` tool (`npx cf auth login`).
2. Pick the address the site will live at and build with it, so the site map and the page addresses are right:

   ```bash
   SITE_URL=https://<the address> npm run build
   ```

3. Put the guest book's password in a file that is not committed, for example `.secrets.env`, as one line:
   `GUESTBOOK_ADMIN_TOKEN=<at least 16 characters>`. Add the three `KEYSTATIC_` values too if you want online editing.
4. Upload:

   ```bash
   npx cf deploy --prebuilt --secrets-file .secrets.env
   ```

   The first upload creates the database `ryan-site-db`. `npx cf deploy --prebuilt --dry-run` checks everything without
   uploading.
5. Create the database's tables, once, using the database ID that step 4 printed:

   ```bash
   npx cf d1 migrations apply <database id>
   ```

   This runs both files in `migrations/`. Until it has run, the counter and guest book answer "unavailable" and the
   rest of the site works normally.
6. Point the domain at the Worker in the Cloudflare dashboard.

`npm run deploy` does steps 2 and 4 in one go, without `SITE_URL` or the secrets file.

After the first deploy, open `/heaven/admin/`, sign in with the password from step 3, and check that a test entry in
the guest book can be approved and removed.

### Before going live

- Read [notes/review/KNOWN-ISSUES.md](notes/review/KNOWN-ISSUES.md): what four reviewers found that is still open.
- Go through [QUESTIONS.md](QUESTIONS.md) with Ryan. Several facts on the site conflict with public pages, some are
  missing, and all page texts are placeholders marked as drafts.
- Set the contact email and check the LinkedIn address under Site settings.
- Decide about the items in ASSETS.md that are not openly licensed (QUESTIONS.md lists them).
- Test on a real phone, in Firefox, and listen to the sound. None of the three could be done on the build machine.

## The guest book and the counter

- **Counter.** Counts one visit per visitor per half hour, and ignores obvious robots. It starts at zero. A visitor is
  known only as a scrambled value that changes every day; no address, cookie or name is stored.
- **Guest book.** An entry is held until it is approved at `/heaven/admin/`. Limits: three entries an hour per
  visitor, 200 waiting entries in all. "Guest book accepts new entries" under Site settings closes it.
- Full details, including every answer the server can give, are in `notes/api.md`.

## Project map

```
content/              everything a visitor reads; edited through /keystatic
keystatic.config.ts   what the editor offers: the collections, their fields, the blocks a post can use
src/
  pages/              one file per address: index, [slug] (the six pages), cv.pdf, credits, 404, heaven/*, api/*
  devpages/           three test pages (guest book, player, star), served under /dev/ by dev servers only
  layouts/Front.astro the frame of every front page
  components/         menu, contact line, dated lists, pictures
  lib/                content.ts (the only code that reads content/), markdoc.ts, credits.ts, cv
  forest/             the live forest: loader (1.8 KB, on every page), boot + engine (3D, fetched when idle), the door
  figures/            the three research figures; SOURCES.md lists the papers behind every sentence in them
  heaven/             the blog: Machine.astro (the frame), windows, player, star, guest book, counter, post blocks
  styles/             the front's stylesheet
public/
  forest/             the forest's point data and the still pictures
  heaven/             the blog's pictures, sounds, music, skins, stickers, buttons
  images/             pictures for the front pages
migrations/           the database's tables
assets/               logs of every shipped asset (shipped*.jsonl) and the originals they were made from
prototypes/           the experiments the forest, the door's light and the machine frame were chosen from
references/           Ryan's Pinterest pins, which set the look
scripts/              build helpers and tests
```

Good to know when changing the code:

- `trailingSlash` is `'ignore'`, not `'always'`: the editor's own requests have no trailing slash and would get a 404.
- The dev server does not notice new files in `content/` by itself; `scripts/content-watch.mjs` tells it.
- `npm run check` runs `tsc --noEmit`. (`astro check` does not accept TypeScript 7 yet.)
- The blog swaps pages itself (`src/heaven/nav.ts`) so that music keeps playing between pages.
- With scripting off, the blog shows a plain version of itself (`src/heaven/lowroad.css`).
- The editor (`/keystatic`) and the test pages (`/dev/...`) are left out of a default production build; see `astro.config.mjs`.

## Tests

All of them drive a real browser (Playwright: `npx playwright install chromium webkit` once). Each prints one line
per check and a count, and exits with 1 if anything failed.

| Command | Needs | Checks |
| --- | --- | --- |
| `node scripts/accept.mjs http://127.0.0.1:4330` | `npm run prod` | Every page and link, console errors, files from other sites, size budgets, first text on a slowed-down phone, the forest's frame rate. `--external` also asks every outside link for an answer. |
| `node scripts/a11y.mjs http://127.0.0.1:4330` | `npm run prod` | Accessibility: the axe-core rules for WCAG 2.0, 2.1 and 2.2 (levels A and AA) on every page at laptop and phone size, every Tab stop visible, control sizes, and nothing moving under "reduce motion". `--only axe,keys,targets,motion`, `--page /research/`. Run it on its own: with another browser test going at the same time, the Tab walk can report a control as off screen. |
| `node scripts/heaven/blogtest.mjs http://127.0.0.1:4330` | `npm run prod` | The blog: keys, windows, page swapping, music, phone layout, reduced motion, scripting off, arrival through the door. Add `--webkit` for Safari's engine. |
| `node scripts/doortest.mjs http://127.0.0.1:4330` | `npm run prod` | The door and its light: click, keyboard, Escape, Back, refresh, reduced motion. `--webkit`, `--mobile`, `--page /no-such-page/` (the door on the not-found page). |
| `node scripts/editortest.mjs http://127.0.0.1:4321` | `npm run edit` | Adds a page, a role and a post through the editor, finds them in the menu, CV, PDF and blog, removes them. Leaves `content/` as it found it. |
| `node scripts/pagestest.mjs http://127.0.0.1:4600/Ryanverse` | `node scripts/pages.mjs --serve 4600` | The GitHub Pages copy: every page at laptop and phone size, missing files, anything asked outside the base path, the missing-page page. Also takes the live address. The door and blog tests run against the copy too (give them the same address; the blog test with `--static`). |
| `node scripts/apitest.mjs http://127.0.0.1:4320` | `npm run dev` | The counter and guest book, over HTTP and in a browser. Uses and then empties the local database. |

`node scripts/screens.mjs http://127.0.0.1:4330` takes every page at 390, 768, 1440 and 2560 px wide into
`screenshots/pages/`, and `node scripts/doorseq.mjs http://127.0.0.1:4330` takes the door's light frame by frame
into `screenshots/door/`. Neither set is kept in the repository; `screenshots/first-look/` has a selection.

## Assets

Every shipped file is logged in `assets/shipped*.jsonl` with its source, author and licence.
`node scripts/assets-md.mjs` writes ASSETS.md from those logs, and the two credits pages of the site read the same logs.

Scripts that remake assets (they need Python 3 with Pillow and numpy; some need Blender):

| Script | Makes |
| --- | --- |
| `scripts/stills.mjs` | The forest's still pictures, taken from the real pages |
| `scripts/points/*.py`, `scripts/blender/*.py` | The forest's point data from the tree and ground models |
| `scripts/heaven/shelf.py` | The blog's old-web GIFs, icons, 88×31 buttons and guest book faces, and their lists |
| `scripts/heaven/periodcss.mjs` | The Windows 98 and XP window styles, fenced in so they only apply inside a window |
| `scripts/heaven/sync-frame.mjs` | Copies the rendered machine frame from `prototypes/machine/` into the site |
| `assets/source/back/pictures/build.sh` | The stickers and the demo post's photographs (Blender) |

Heavy originals are not in the repository. Each folder under `assets/source/` has a `manifest.jsonl` saying where
every file came from, and a fetch script where one is needed.
