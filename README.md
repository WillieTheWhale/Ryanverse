# Ryan Parsaee's site

A personal site in two halves.

- **The front** is quiet: a home page, six pages (Research, Medicine, Advocacy, URC, Writing, CV), a CV as a PDF, and a
  credits page. Behind the text stands a pine forest in fog, drawn live in 3D where the browser can, and as a still
  picture everywhere else.
- **The blog** is at `/heaven/`. It is reached through a door hidden on the home page, or by typing the address. It
  looks like a late-1990s handheld machine with a web browser inside: posts, a profile, a link directory, a guest book,
  a music player and a visitor counter. Search engines are told to leave it alone.

**Where it is.** The site runs at <https://ryan-parsaee.vercel.app> (Vercel's free plan, with a free Turso database; see
[Deploy](#deploy)). The code is at <https://github.com/WillieTheWhale/Ryanverse>. GitHub Pages held a preview copy before
there was a login; plain files cannot be edited online, so that address is meant to become a redirect.

**Ryan edits it himself** at `/edit/`: every text on the front and the blog, the pictures, the CV, the posts. The same
desk shows the guest book's messages and how many people visited. The first texts were written for him from his public
profiles; [QUESTIONS.md](QUESTIONS.md) lists what only he can check or supply.

Other documents:

| File | What it is |
| --- | --- |
| [EDITING.md](EDITING.md) | How Ryan changes the site. The same steps, with pictures, are on his desk under How to |
| [QUESTIONS.md](QUESTIONS.md) | What only Ryan can check or supply |
| [ASSETS.md](ASSETS.md) | Every picture, sound, font and model the site ships, with its source and licence |
| [PLAN.md](PLAN.md) | The plan this was built from |
| `notes/` | Working notes: `direction.md` (the look), `facts.md` (the fact check), `hosting.md`, `api.md`, `player.md`, `STATE.md` |
| `notes/review/` | Four reviews by fresh readers (a visitor, a designer, accessibility, a fact check), and `KNOWN-ISSUES.md`: what they found that is still open |
| `screenshots/first-look/` | The main pages at laptop and phone size and the door sequence |

## Run it

You need Node 22.23.4 or newer (it was built and tested on Node 24.24) and npm.

```bash
npm install
```

```bash
npm run prod
```

`npm run prod` builds the site and serves the finished build at `http://127.0.0.1:4330`, with the desk, the guest book
and the counter working. Its database is a file, `.data/site.db`, made on first use. Stop it with
`npx astro preview stop`. `npm run dev` (`http://127.0.0.1:4321`) is for working on the code.

To get into the desk on your own computer, make yourself a login:

```bash
npm run invite -- yourname "Your Name"
```

The link is written to `private/invite-yourname.txt` (never committed). Open it and choose a password.

## Change the content

The site ships with the files in `content/` and `public/`. What Ryan changes at his desk is kept in the database and
lies on top of those files, so it shows at once, without a build, and every save can be undone.

- **At the desk** (`/edit/`): [EDITING.md](EDITING.md). The forms are Keystatic's (`keystatic.config.ts`).
- **In the files:** edit `content/`, commit, deploy. If Ryan has saved the same file at his desk, his version is the one
  that shows. Bring his edits into the files first:

  ```bash
  vercel env run -e production -- node scripts/backup.mjs
  ```

  It writes his texts into `content/` and his pictures into `public/`. Look at `git diff`, then commit. It is also the
  way to keep a copy of his work in git. Messages, visitor numbers and logins stay in the database.

A few things happen on their own:

- A new page appears in the menu. A new role appears on the CV page, in the CV PDF, and on any page it is listed for.
- A post is marked "new" for thirty days.
- Photos are made smaller in the browser before they are sent, and lose their hidden data (place, camera).
- The newsletter and Substack links stay hidden until their addresses are filled in under Site settings.

## Deploy

The site runs as one Vercel function plus plain files. The database is Turso (SQLite over HTTP).

A new version of the code goes up with these two:

```bash
SITE_URL=https://ryan-parsaee.vercel.app npx vercel build --prod
```

```bash
npx vercel deploy --prebuilt --prod
```

`SITE_URL` is what the site map and the page addresses are written with. The first command replaces the local build in
`dist/`: run `npm run build` again before using `npm run preview` or the tests.

How it was set up, for a second time or another account:

1. `npx vercel login`, then `npx vercel link` in this folder. It makes or picks the project.
2. `npx vercel integration add tursocloud --billing-plan starter -e production --no-env-pull` makes the free database.
   Turso's terms have to be accepted once, in the browser. It sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for the live
   site only, so nothing run locally touches it. The tables make themselves on the first request.
3. The two commands above.
4. Make Ryan's login, with the site's real address:

   ```bash
   npx vercel env run -e production -- node scripts/invite.mjs ryan Ryan https://ryan-parsaee.vercel.app
   ```

   The link is in `private/invite-ryan.txt`. It works once, for 14 days. The same command replaces a forgotten password.
5. With a domain of his own: add it under Domains in the project, then build and deploy again with `SITE_URL` set to it.

A deploy never touches the database: Ryan's edits, messages and numbers stay.

The old GitHub Pages address becomes a redirect with
`npm run pages -- https://ryan-parsaee.vercel.app && sh scripts/pages-publish.sh`.

Before giving out the address: [notes/review/KNOWN-ISSUES.md](notes/review/KNOWN-ISSUES.md) has what reviewers found that
is still open, and QUESTIONS.md section 5 lists the assets that are not openly licensed.

## The desk, the guest book and the numbers

- **Login.** Name and password. The password is stored only as a scrypt hash; the cookie cannot be read by scripts and
  lasts 60 days. Eight wrong passwords from one address mean a wait of 15 minutes. A new link signs other devices out.
- **Guest book.** An entry is held until it is shown from the desk's Message board. Limits: three entries an hour per
  visitor, 200 waiting entries in all. "Guest book accepts new entries" under Site settings closes it.
- **Visitors.** People per day, pages opened, the site they came from, the country. No address, cookie or name is stored:
  a visitor is a scrambled value that changes every day. Robots and signed-in people are not counted.
- **The counter on the blog** counts one visit per visitor per half hour, from zero.
- Full details are in `notes/api.md`.

## Project map

```
content/              the texts the site ships with; edits made at the desk lie on top of them
keystatic.config.ts   the desk's forms: the collections, their fields, the blocks a post can use
src/
  pages/              one file per address: index, [slug] (the six pages), cv.pdf, credits, 404, heaven/*, api/*
  pages/edit/         the desk: overview, login, invitation, message board, visitors, undo, how to
  desk/               the desk's frame, its style, the editor
  server/             database, logins, saving and undoing, guest book, visitor numbers
  middleware.ts       who may see what, and how long Vercel may keep a page
  layouts/Front.astro the frame of every front page
  components/         menu, contact line, dated lists, pictures
  lib/                content.ts (the only code that reads content), markdoc.ts, words.ts, credits.ts, cv
  forest/             the live forest: loader (on every page), boot + engine (3D, fetched when idle), the door
  figures/            the three research figures; SOURCES.md lists the papers behind every sentence in them
  heaven/             the blog: Machine.astro (the frame), windows, player, star, guest book, counter, post blocks
  devpages/           two test pages (player, star), served under /dev/ by the dev server only
public/               the forest's point data and stills, the blog's pictures and sounds, the front's pictures
assets/               logs of every shipped asset (shipped*.jsonl) and the originals they were made from
prototypes/           the experiments the forest, the door's light and the machine frame were chosen from
references/           Ryan's Pinterest pins, which set the look
scripts/              build helpers and tests
```

Good to know when changing the code:

- `trailingSlash` is `'ignore'`, not `'always'`: the editor's own requests have no trailing slash and would get a 404.
- `npm run check` runs `tsc --noEmit`. (`astro check` does not accept TypeScript 7 yet.)
- `SITE_MODE=vercel npm run build` makes the build Vercel runs, in `.vercel/output`.
- The blog swaps pages itself (`src/heaven/nav.ts`) so that music keeps playing between pages.
- With scripting off, the blog shows a plain version of itself (`src/heaven/lowroad.css`).

## Tests

All of them drive a real browser (Playwright: `npx playwright install chromium webkit` once). Each prints one line
per check and a count, and exits with 1 if anything failed.

| Command | Needs | Checks |
| --- | --- | --- |
| `node scripts/accept.mjs http://127.0.0.1:4330` | `npm run prod` | Every page and link, console errors, files from other sites, size budgets, first text on a slowed-down phone, the forest's frame rate. `--external` also asks every outside link for an answer. |
| `node scripts/a11y.mjs http://127.0.0.1:4330` | `npm run prod` | Accessibility: the axe-core rules for WCAG 2.0, 2.1 and 2.2 (levels A and AA) on every page at laptop and phone size, every Tab stop visible, control sizes, and nothing moving under "reduce motion". `--only axe,keys,targets,motion`, `--page /research/`. Run it on its own: with another browser test going at the same time, the Tab walk can report a control as off screen. |
| `node scripts/heaven/blogtest.mjs http://127.0.0.1:4330` | `npm run prod` | The blog: keys, windows, page swapping, music, phone layout, reduced motion, scripting off, arrival through the door. Add `--webkit` for Safari's engine. |
| `node scripts/doortest.mjs http://127.0.0.1:4330` | `npm run prod` | The door and its light: click, keyboard, Escape, Back, refresh, reduced motion. `--webkit`, `--mobile`, `--page /no-such-page/` (the door on the not-found page). |
| `node scripts/ryantest.mjs [folder for pictures]` | `npm run build` | Everything Ryan would do, as he would do it: opens the invitation, changes texts, adds a photo, a post and a page, answers a message, undoes a save, on a computer and a phone. Has its own server and its own empty database. |
| `node scripts/apitest.mjs` | `npm run build` | What is behind the pages: logins, who may do what, saving, guest book, counter, visitor numbers, what is stored about people. Has its own server and its own empty database. |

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
