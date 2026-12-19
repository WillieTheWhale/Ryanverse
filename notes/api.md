# The blog's small backend: visitor counter and guest book

Three endpoints, a D1 database with four tables, and the browser pieces that use them.
Everything here is plain system text and plain markup; the blog's frame gives it its look.

- Server code: `src/pages/api/` (three route files, the work is in `src/pages/api/_lib/`)
- Tables: `migrations/0001_init.sql` (`visits`, `guestbook`), `migrations/0002_marks.sql` (`salts`, `marks`)
- Browser: `src/heaven/counter.ts`, `src/heaven/guestbook/` (`Guestbook.astro`, `Admin.astro`, `guestbook.ts`, `admin.ts`, `shared.ts`)
- Test: `scripts/apitest.mjs`, with its own page `src/devpages/guestbook.astro` (dev server only, at `/dev/guestbook/`)

## Where it runs

The API needs the Cloudflare Workers runtime and D1. It runs in `astro dev` without `SITE_MODE` (port 4320),
in `astro preview` and when deployed.

On the editing server (`SITE_MODE=edit`, port 4321) there is no database. There every endpoint answers
`200 {"ok":false,"error":"unavailable"}` (a form post: `303` to `/heaven/guestbook/?error=unavailable#gb-error`).
It is 200 on purpose, so that a blog page opened on the editing server stays quiet: no red line in the console,
nothing in the server log. The pages then say "The guest book is not running here." and `countVisit()` gives `null`.

Local use:

```
source scripts/env.sh
npm run db:migrate:local      # once: makes the tables in .cloudflare/state
npx astro dev                 # http://127.0.0.1:4320
```

Astro 7 keeps a lock file (`.astro/dev.json`). While the editing server runs from the same folder, a second
`astro dev` only prints that one is running. Start the second one with `npx astro dev --ignore-lock` and stop it
by its process id. `astro dev stop` and `--force` act on the server in the lock file, which is the other one.

## Addresses

| Address | Methods |
| --- | --- |
| `/api/visits/` | GET, POST |
| `/api/guestbook/` | GET, POST |
| `/api/guestbook/admin/` | GET, POST |

The site's own code always writes the slash at the end. Since `trailingSlash: 'ignore'` each endpoint answers
the same without it (`/api/visits`, `/api/guestbook`, `/api/guestbook/admin`); the test checks both forms on the
dev server.

Every answer is JSON and carries `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` and
`X-Robots-Tag: noindex, nofollow`. A refusal is always `{ "ok": false, "error": "<code>" }`.
Any other method: `405 method`, with `Allow: GET, POST`.

## `/api/visits/`

A visit is a browser's first view of the blog in a session.

- `GET` gives `{ "count": 12 }`. It never counts.
- `POST` counts one visit and gives `{ "count": 13, "counted": true }`. `counted` is `false` when this request
  did not add one (the count is still given).

`POST` adds one only if all of this holds:

1. **It comes from the site's own pages.** The `Origin` header has to equal the origin of the request itself, and
   `Sec-Fetch-Site`, when the browser sends it, has to be `same-origin`. A request with no `Origin` (or `null`)
   passes only with `Sec-Fetch-Site: same-origin`. Otherwise `403 origin`.
2. **It is not an obvious robot.** No `User-Agent`, one that does not start with `Mozilla/`, or one that names a
   crawler, link preview, monitor, headless browser or HTTP program: answered `200` with `counted: false`.
   The list is in `_lib/visitor.ts`.
3. **This visitor was not counted in the last 30 minutes.** See "What is stored" for how a visitor is told apart.

The count and the visitor's mark are written in one transaction, so twenty requests at once from one visitor
count once.

## `/api/guestbook/`

### GET: the approved entries

`GET /api/guestbook/?before=<id>&limit=<n>`: newest first. `limit` is 20 when left out and at most 50 (a larger
number is cut to 50). `before` gives the entries below that id; for the next page pass the id of the last entry
you have. A `before` or `limit` that is not a whole number above zero: `400 bad_query`.

```json
{ "entries": [ { "id": 7, "name": "…", "message": "…", "site": "", "avatar": "", "created_at": "2026-12-19T23:05:11Z" } ],
  "more": false }
```

Only approved entries are ever given. `site` is `""` or an http/https address, `avatar` is `""` or an id,
`created_at` is UTC. Names and messages are text exactly as stored: `<b>` is four characters, not markup.
Whoever puts them on a page has to do it as text (`textContent`).

### POST: sign

Accepts `application/json`, and what a browser sends for a `<form>` (`application/x-www-form-urlencoded` or
`multipart/form-data`). Anything else: `415 unsupported_type`.

| Field | Rule |
| --- | --- |
| `name` | 1 to 40 characters |
| `message` | 1 to 1000 characters, line breaks kept |
| `site` | optional; a full `http://` or `https://` address of at most 200 characters, no user name or password in it |
| `avatar` | optional; `^[a-z0-9-]{1,32}$` |
| `subject` | the trap: a field people never see. It has to stay empty |
| `t` | how long the form was on screen, in milliseconds. Under 3000 is refused |

Before the rules are applied the text is cleaned: put into NFC; in `name` and `site` tabs and line breaks become
a space and all other control characters go; in `message` every kind of line break becomes `\n`, other control
characters go, spaces at line ends go, three or more line breaks in a row become two; the ends are trimmed.
Lengths are counted in characters (code points) after cleaning. A name or message made only of spaces and
invisible characters does not count as one. A site is stored the way the URL parser writes it
(`https://example.org/a path` becomes `https://example.org/a%20path`). The API does not know which pictures a
page offers; an `avatar` id no page knows is stored and simply draws nothing.

About `t`: a JSON caller has to send it. An ordinary form post made without JavaScript cannot know it and sends
the field empty; it is then not timed, and the other limits have to do. `guestbook.ts` sets the field to `0` as
soon as it runs and sends the real time itself, so a program that posts the form of a page with script is refused.

Limits, tested in one transaction together with the insert:

- **3 entries per visitor per hour** (each one counts for an hour from when it was made): `429 rate_limited`, with `Retry-After`.
- **No new entries while more than 200 wait for approval**: `503 full`.

A new entry is stored as `pending`.

| Caller | Accepted | Refused |
| --- | --- | --- |
| JSON | `201 { "ok": true, "status": "pending" }` | `{ "ok": false, "error": "<code>" }` with the status below |
| Form | `303` to `/heaven/guestbook/?signed=1#gb-signed` | `303` to `/heaven/guestbook/?error=<code>#gb-error` |

| Code | Status | Meaning |
| --- | --- | --- |
| `unsupported_type` | 415 | the body is neither JSON nor a form (always answered as JSON) |
| `origin` | 403 | not sent from the site's own pages (same test as for the counter) |
| `too_large` | 413 | body over 32 kB |
| `bad_request` | 400 | the body cannot be read, or the JSON is not an object |
| `spam` | 400 | the trap field was filled in |
| `too_fast` | 400 | `t` missing (JSON), not a number, or under 3000 |
| `name`, `message`, `site`, `avatar` | 400 | that field breaks its rule |
| `rate_limited` | 429 | the hourly limit |
| `full` | 503 | more than 200 pending |
| `server` | 500 | something failed on the server; nothing was stored |
| `unavailable` | 200 | editing server only: there is no guest book here |

The checks run in the order of this table, and the first one that fails answers. A refused entry stores nothing
and does not use up the hourly limit.

Astro has a guard of its own in front of this: a form post whose `Origin` is another site's is answered
`403` with a line of plain text before this code runs. On a dev server any request marked
`Sec-Fetch-Site: cross-site` gets the same from the dev server itself.

## `/api/guestbook/admin/`

The owner's side. Every request needs `Authorization: Bearer <GUESTBOOK_ADMIN_TOKEN>`.

- `GET /api/guestbook/admin/?status=pending|approved|rejected&before=<id>&limit=<n>`: `status` is `pending`
  when left out, `limit` 50 and at most 100.
  Gives `{ "ok": true, "entries": [ … each with "status" … ], "more": false, "counts": { "pending": 2, "approved": 9, "rejected": 1 } }`.
- `POST /api/guestbook/admin/` with JSON `{ "id": 7, "action": "approve" | "reject" | "delete" }`.
  Gives `{ "ok": true, "id": 7, "status": "approved" | "rejected" | "deleted", "counts": { … } }`.
  `delete` removes the row for good. An approved entry can be rejected and a rejected one approved.

| Code | Status | Meaning |
| --- | --- | --- |
| `admin_off` | 503 | `GUESTBOOK_ADMIN_TOKEN` is not set or shorter than 16 characters. Nothing else is looked at |
| `unauthorized` | 401 | no token, or a wrong one (`WWW-Authenticate: Bearer`) |
| `too_many_attempts` | 429 | 5 wrong tokens from one address within 15 minutes; until they expire even the right token is refused (`Retry-After: 900`) |
| `bad_query` | 400 | unknown `status`, bad `before` or `limit` |
| `bad_request` | 400 | `id` is not a whole number above zero, or the `action` is unknown |
| `too_large` | 413 | body over 4 kB |
| `not_found` | 404 | no entry with that id |

The token is compared in constant time (both sides are hashed with SHA-256 first, so neither its length nor the
place of the first difference shows in the timing). A request with no token at all does not count as a wrong
try. Each try is written down before the token is looked at and only while fewer than 5 are on record, so a
burst of guesses sent at once cannot get past the limit either.

The owner's page is `/heaven/admin/` (`Admin.astro`). `GUESTBOOK_ADMIN_TOKEN` is a Worker secret; locally it
comes from `.dev.vars` (names in `.dev.vars.example`). No new variable was added.

## What is stored

| Table | Holds |
| --- | --- |
| `visits` | one row: the count |
| `guestbook` | `id`, `name`, `message`, `site`, `avatar`, `status` (`pending`, `approved`, `rejected`), `created_at` |
| `salts` | one random salt per UTC day: `day`, `salt` |
| `marks` | short-lived rows behind the limits: `kind`, `hash`, `until`, `ref` |

No address, no `User-Agent`, no cookie and no id of a browser is stored anywhere, and the server sets no cookie.

A visitor is known only as `HMAC-SHA-256(salt of the day, address)`, cut to 128 bits (32 hex characters). The
address is what Cloudflare puts into `CF-Connecting-IP`; an IPv6 address is cut to its first 64 bits first,
because one home or phone holds a whole /64. The salt is 32 random bytes, made on the first request of a UTC
day. It is kept for that day and the next and then deleted, after which its hashes cannot be tied to an address
by anyone. Around midnight a visitor has two names, today's and yesterday's, and every limit looks for both, so
the change of day lets nobody be counted twice or sign six times.

| Mark | Written when | Lasts |
| --- | --- | --- |
| `visit` | a visit was counted | 30 minutes |
| `sign` | an entry was taken in | 1 hour |
| `fail` | a wrong admin token was sent | 15 minutes |

Marks whose time has passed are deleted with every write, old salts with every request that names a visitor.
On a site nobody visits for a week the last few rows therefore lie there for that week.

Every statement is prepared and its values bound; nothing a visitor sent is ever part of the SQL text.

**Logging.** Nothing a visitor sent is logged: no message, name, site or address. When a handler fails, one line
is written: `[api] POST /api/guestbook/ failed: Error`, plus the database's own message when it is one (it names
tables and constraints, never values).

## In the browser

### `src/heaven/counter.ts`

`countVisit(): Promise<number | null>`. The first call in a browser session sends `POST` and remembers it in
`sessionStorage` under `rp-visit`; later calls send `GET`. It gives the count, or `null` when there is no
counter at this address or it cannot be reached. It never throws.

### Starting the two components

Both components are markup only: no script tag and no style tag. The frame calls
`mount(root: HTMLElement): void` from `guestbook.ts` for an element with `data-mount="guestbook"` and from
`admin.ts` for `data-mount="admin"`. A second call on the same element does nothing; a fresh copy of the markup
(after the frame swapped the page) is a new element and is mounted again. Nothing is kept at module level
except the set of elements already mounted.

Everything a visitor wrote reaches the page as a text node. No file here uses `innerHTML`.

The scripts show and hide things with the `hidden` attribute (the "More" buttons, the lists, the token form,
"Lock", "Nothing here."). A stylesheet that sets `display` on one of those elements would show it for good, so
leave their `display` alone or write the rule with `:not([hidden])`.

### `Guestbook.astro`

```astro
<Guestbook avatars={avatars} open={true} />
```

- `avatars`: `{ id, src, alt, w?, h? }[]`. Drawn as a radio group in the form (first choice "None"). An entry's
  picture is looked up by id; an unknown id draws nothing. An id that does not match `^[a-z0-9-]{1,32}$` stops
  the build, because the API would refuse it.
- `open` (default `true`): `false` leaves the form out and shows "The guest book is closed to new entries."
  The list still shows. This only hides the form; the API does not know about it.
- Slots: `above-list`, `above-form`.
- The form's field ids are fixed (`gb-name`, …), so one page can hold one open guest book.

| Selector | What it is |
| --- | --- |
| `section.gb` | the whole thing; `data-mount="guestbook"`, `data-avatars` (JSON), and from the script `data-state` = `loading`, `ready` or `off` |
| `.gb-book` | the list part |
| `.gb-status` | a status line (`role="status"`, `aria-live="polite"`); the script sets `data-tone` = `info`, `ok`, `error` or `busy`, and removes it when the line is empty |
| `.gb-list-status` | the list's status line (`data-gb="list-status"`) |
| `ol.gb-entries` | the list (`data-gb="entries"`) |
| `li.gb-entry` | one entry; `data-id`, `tabindex="-1"` |
| `img.gb-avatar` | a picture: first child of an entry that has one, and inside each `.gb-choice` |
| `p.gb-head` | name, date and site of an entry |
| `span.gb-name` | the name (`dir="auto"`) |
| `time.gb-date` | the date, written for the page's language |
| `a.gb-site` | the site, shown as its host name; only for http/https; `rel="nofollow noopener ugc"` |
| `p.gb-message` | the message (`dir="auto"`); text with a `<br>` at each line break |
| `p.gb-more-row`, `button.gb-more` | "More entries" (`data-gb="more"`); hidden while there is nothing more |
| `p.gb-noscript` | inside `<noscript>`: says the entries need JavaScript |
| `.gb-sign` | the form part |
| `form.gb-form` | the form (`data-gb="form"`), an ordinary post to `/api/guestbook/` |
| `p.gb-field` | a label with its field: `#gb-name`, `#gb-message`, `#gb-site` |
| `span.gb-optional` | "(optional)" |
| `fieldset.gb-avatars`, `label.gb-choice` | the pictures to pick from: radios named `avatar` |
| `div.gb-trap` | the trap field `#gb-subject`. **Do not style it.** It is `hidden`, `aria-hidden` and `display:none` inline, and out of the tab order |
| `p.gb-actions`, `button.gb-send` | "Sign the guest book" |
| `.gb-form-status` | the form's status line (`data-gb="status"`) |
| `p.gb-note#gb-signed`, `p.gb-note#gb-error` | notes for visitors without script, see below |
| `p.gb-closed` | the line shown instead of the form when `open={false}` |

What it does: loads 20 entries, "More entries" adds the next 20 below and moves the focus to the first new
one. Sending the form posts JSON; on success the form is emptied and the status line says
"Your entry is waiting for approval."; on a refusal what was typed stays and the line says which rule
(the sentences are in `guestbook.ts`). When no guest book answers, the line says
"The guest book is not running here." and every control of the form is disabled.

**Without script** the form is an ordinary post and the server sends the browser back to
`/heaven/guestbook/?signed=1#gb-signed` or `?error=<code>#gb-error`. The two `.gb-note` paragraphs carry those
ids and are `hidden`; the one rule `.gb-note:target { display: block }` in the frame's stylesheet
(`src/heaven/screen.css` has it) shows the one the address points at. With script, `mount` removes both notes, says the same on the status line and
takes `signed`, `error` and the fragment out of the address.

### `Admin.astro`

```astro
<Admin avatars={avatars} />
```

`avatars` is optional (the same list, so that an entry's picture shows). It needs JavaScript.

The token is typed into a password field that has no `name`, so no form can send it. `admin.ts` keeps it in
`sessionStorage` under `rp-gb-admin` (this tab, until it is closed) and sends it only in the `Authorization`
header: never in an address, a cookie or the page. "Lock" forgets it; so does a wrong-token answer.

| Selector | What it is |
| --- | --- |
| `section.gba` | the whole thing; `data-mount="admin"`, `data-state="open"` while the lists show, `data-busy` while a request runs (all buttons are disabled then) |
| `form.gba-login` | token form (`data-gba="login"`); hidden while open |
| `p.gba-field`, `#gba-token` | the label and the password field (`data-gba="token"`); disabled until `mount` has run |
| `p.gba-actions` | a row of buttons |
| `button.gba-open`, `button.gba-lock` | "Open" (`data-gba="open"`), "Lock" (`data-gba="lock"`) |
| `p.gba-status` | status line (`data-gba="status"`), with `data-tone` as above |
| `p.gba-noscript` | inside `<noscript>` |
| `div.gba-lists` | the three lists (`data-gba="lists"`); hidden while locked |
| `section.gba-list` | one list; `data-gba-list` = `pending`, `approved` or `rejected` |
| `h2.gba-title`, `span.gba-count` | its title and the number in it, "(3)" |
| `p.gba-empty` | "Nothing here." |
| `ol.gba-entries`, `li.gba-entry` | the entries; `data-id` |
| `p.gba-head` | name, date and time, site |
| `span.gba-name` | the name; id `gba-name-<id>` |
| `span.gba-picture` | "picture: <id>" when the entry asks for a picture this page does not have |
| `a.gba-site`, `span.gba-site` | the site in full; a link only for http/https (`rel="nofollow noopener noreferrer ugc"`) |
| `p.gba-message` | the message |
| `p.gba-entry-actions` | the entry's buttons |
| `button.gba-approve` | on pending and rejected entries |
| `button.gba-reject` | on pending entries |
| `button.gba-remove` | on approved and rejected entries. Two presses within 5 seconds: after the first it reads "Remove for good?" and carries `data-armed` |
| `p.gba-more-row`, `button.gba-more` | "More" for a list longer than 50 |

It says "That token is wrong." for `401`, "The admin is switched off on this server: GUESTBOOK_ADMIN_TOKEN is
not set, or it is shorter than 16 characters." for `503 admin_off`, and
"Too many wrong tokens from this address. Wait 15 minutes, then try again." for `429`.

## Testing

```
source scripts/env.sh
node scripts/apitest.mjs http://127.0.0.1:4320 [--edit-url http://127.0.0.1:4321] [--no-browser]
```

One line per check (`pass` or `FAIL`), a count at the end, exit code 1 if anything failed. First over HTTP, then
in a browser (Playwright, Chromium) on `/dev/guestbook/`, which mounts both components and the counter with no
frame around them. `--edit-url` adds the checks that the editing server stays quiet.

- The test really counts visits and signs the guest book. It reads the database before and puts it back after
  (count, entries, marks, salts, the id sequence), through `wrangler d1 execute --local` on `.cloudflare/state`.
  That is why it only accepts a server on this machine. Ctrl-C puts the database back too.
- It plays many visitors by sending its own `CF-Connecting-IP`, so it works only where no Cloudflare edge is in front.
- It reads the admin token from `.dev.vars` and never prints it.
- A dev server reloads every open page whenever a file in the project is saved. The test's browser keeps that
  channel closed, so someone else saving files does not disturb it. A restart of the dev server in the middle
  of a run (a change to `astro.config.mjs` or `.dev.vars`) does: run it again.
- Do not run it while real visitors use the same server: a visit made during the run is put back with the test's own.

Last run, 19 December 2026, against the local dev server with `--edit-url`: 172 checks, 172 pass.

What the script does not do, and how it was checked instead:

- **30 minutes, an hour, a day** are not waited for. The script ages a mark and renames a salt in the database
  and checks what the server does next. The change of day was also watched once for real: a visitor counted
  at 23:49 UTC was not counted again at 00:01 UTC, and a salt for the new day was there.
- **Admin switched off**: checked once by hand by changing the token line in `.dev.vars` (the dev server restarts
  when that file changes): not set, set to nothing and 15 characters each gave `503 admin_off`, also for a
  request carrying exactly that value; 16 characters gave `401` without it and `200` with it. The file was put
  back. The script itself only checks what the admin page says when it gets that answer.
- **Not tested here**: a production build and `astro preview` (`npm run prod`), and anything behind a real
  Cloudflare edge.

## For whoever ships this

- Apply both migrations to the real database (`0001_init.sql`, `0002_marks.sql`) and set
  `GUESTBOOK_ADMIN_TOKEN` as a Worker secret of at least 16 characters; `notes/hosting.md` has the commands.
- `src/devpages/guestbook.astro` is added under `/dev/` by `astro.config.mjs` only when the command is `dev`, so a production build has no file for it.
  Its address can still reach the site map: add `dev` to the site map filter in `astro.config.mjs`, or delete
  the folder.
- The counter starts where the `visits` row says. The migration sets it to 0.
