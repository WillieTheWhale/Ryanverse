# Hosting

**Vercel (free Hobby plan) and Turso (free plan).** README.md, "Deploy", has the steps. The first version was built for
Cloudflare and never deployed there; that check is in the history of this file.

What the choice rests on, read in Vercel's documentation on 20 and 21 December 2026:

- Pages are drawn by one function and kept by Vercel's network. A tag (`Vercel-Cache-Tag: site`) lets a save drop all
  copies at once; purging by tag is part of every plan.
- A request may carry about 4.5 MB, so the browser makes photos smaller before a save (at most 3 MB together).
- A function's disk is read-only apart from the temporary folder, so edits live in the database, pictures included.
- The Hobby plan is for personal, non-commercial sites.
- Uploading from the command line on Hobby is limited to 100 MB of source. The build has 48 MB of files and 7.7 MB of
  function code.

`npm run build` makes a build for an ordinary Node server (used by all tests). `SITE_MODE=vercel npm run build` makes the
Vercel build in `.vercel/output`.
