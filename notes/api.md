# What is behind the pages

One database, a login, and a handful of addresses. Code: `src/server/` (the work), `src/pages/api/` (the addresses),
`src/pages/edit/` (the desk), `src/middleware.ts` (who may see what). Tests: `scripts/apitest.mjs`, `scripts/ryantest.mjs`.

## The database

Turso online (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`), a file on your own computer (`.data/site.db`, or `SITE_DB`).
`src/server/db.ts` makes the tables on first use and has a line on each. Every value is bound, never written into SQL.

| Tables | Hold |
| --- | --- |
| `blobs`, `files`, `saves`, `save_files`, `meta` | what was changed at the desk, and every earlier version |
| `people`, `invites`, `sessions` | logins: a scrypt hash of the password, fingerprints of links and cookies |
| `guestbook` | entries: name, message, site, picture, `pending` / `approved` / `rejected`, time |
| `visits`, `tally` | the number on the blog; visitor numbers added up per day |
| `salts`, `marks` | what the limits need: short-lived, no address in it |

## Addresses

| Address | Who | What |
| --- | --- | --- |
| `GET /api/visits/`, `POST` | everybody | the blog's counter; `POST` counts, once per visitor per 30 minutes |
| `POST /api/seen/` | the site's own pages | one page view for the visitor numbers |
| `GET /api/guestbook/?before=&limit=` | everybody | approved entries, newest first (20, at most 50) |
| `POST /api/guestbook/` | everybody | sign: JSON, or an ordinary form when there is no JavaScript |
| `/api/edit/login`, `invite`, `logout`, `undo` | see below | form posts from the desk |
| `/api/edit/messages/` | signed in | list the entries (`?status=&before=&limit=`), `POST {id, action: approve, reject, delete}` |
| `/api/keystatic/*` | signed in | the editor reads and saves content |
| `/media/<fingerprint>.<ext>` | everybody | a picture added at the desk; kept for good, since a new picture has a new address |

JSON answers carry `Cache-Control: no-store`. A refusal is `{ "ok": false, "error": "<code>" }`. Signed out: `401
signed_out` for programs, the login page for people. A post from another site is refused.

## Saving

1. The browser makes photos smaller and drops their hidden data (`src/desk/pictures.ts`): Vercel takes about 4.5 MB at once.
2. `src/server/files.ts` checks each file: only `content/` and the picture folders, only pictures that are pictures, and
   the texts must still make a whole site. A save that fails answers 422 with a sentence for the person, and changes nothing.
3. The new version, and a note of what was there before, go in with one transaction.
4. Vercel's copies of the pages are dropped (tag `site`). Pages read the newest version on the next request.

Undo writes the earlier version as a new save, so an undo can be undone.

## The guest book

| Field | Rule |
| --- | --- |
| `name` | 1 to 40 characters |
| `message` | 1 to 1000 characters, line breaks kept |
| `site` | optional http(s) address, at most 200 characters, no user name in it |
| `avatar` | optional, `^[a-z0-9-]{1,32}$` |
| `subject` | the trap: people never see it, it has to stay empty |
| `t` | milliseconds the form was on screen; under 3000 is refused. Empty from a form without JavaScript |

Three entries per visitor per hour (`429 rate_limited`), none while more than 200 wait (`503 full`), none while Site
settings closes the book (`403 closed`). Codes for a refused field: `name`, `message`, `site`, `avatar`; also `origin`, `too_large`,
`bad_request`, `spam`, `too_fast`, `unsupported_type`. Names and messages are stored as typed and only ever put on a page
as text.

## Visitors and privacy

No address, browser name, cookie or id of a visitor is stored. A visitor is `HMAC-SHA-256(salt of the day, address)`, cut
to 128 bits. The address is the one Vercel writes into `x-vercel-forwarded-for`; an IPv6 address is cut to its first 64
bits. Salts are random and deleted after two days; from then on nobody can tie a mark to an address.

`tally` holds sums only: people, views, per page, per sending site (its name, never the full address), per country (from
Vercel's header). Not counted: robots, people who are signed in, addresses that are not pages of the site.

## Logins

- `scripts/invite.mjs` writes a link that works once, for 14 days. The link's secret is behind the `#`, which browsers do
  not send, so it never lands in a server log. The page asks for a password of 10 characters or more.
- The cookie is `HttpOnly`, `SameSite=Lax`, `Secure` online, and lasts 60 days. Using a new link signs other devices out.
- Eight wrong passwords from one address: 15 minutes' wait, even with the right one. A wrong name and a wrong password
  get the same answer and take the same time.

Nothing a visitor or Ryan typed is written to the log.
