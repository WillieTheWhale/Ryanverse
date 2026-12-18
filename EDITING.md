# Editing the site

Everything on the site that is about you lives in an editor with forms. You never touch code.

## Open the editor

Add `/keystatic` to the site's address.

- **On your own computer:** run `npm run edit` in the site's folder, then open
  `http://127.0.0.1:4321/keystatic`. The site itself is at `http://127.0.0.1:4321`. Saving changes the files
  in the `content` folder at once. Refresh the site's tab to see the change.
- **Online**, once the site is deployed with the GitHub sign-in set up (README.md, "Editing online"): open
  `https://your-site/keystatic` and sign in with GitHub. Saving records the change, and the site rebuilds
  itself a minute or two later.

![The editor's first screen](screenshots/editor/1-dashboard.png)

The left column lists everything you can edit:

| In the editor | What it is |
|---|---|
| Home page | The bio, your headshot, and which pages show as panels |
| Pages (tabs) | Every tab in the menu, with its text |
| Roles | Every job, lab and position. They fill the CV and the pages |
| Awards, Publications | The rest of the CV and the Writing page |
| Blog posts, Blog links, Blog profile | The blog behind the door |
| Finds in the forest | One line for each object hidden past the end of a page |
| Site settings | Contact email, LinkedIn, newsletter address, the guest book switch |

## Add a tab

1. Press **Pages (tabs)**, then **Add**.
2. Fill in **Title**. This is the word in the menu. The address fills itself in.
3. Leave **Menu group** empty for a tab of its own, or type a group name to put it under that group.
   **Position in the menu** decides the order: lower numbers come first.
4. Write the page in **Text**.
5. Press **Create**.

![A new page in the editor](screenshots/editor/2-new-page.png)

The tab is in the menu straight away, with its own place in the forest.

![The new page on the site](screenshots/editor/3-new-page-on-site.png)

## Add a role

1. Press **Roles**, then **Add**.
2. Fill in **Title** (what you were) and **Place** (where).
3. Pick the **CV section**. Under **Also list on this page**, pick a page such as Research if the role should
   show there too.
4. Fill in **Started** and **Ended** as a year or a year and month: `2026` or `2026-05`. Tick
   **Still doing this** for a current role.
5. Add one or two sentences in **Description**, then press **Create**.

![A new role in the editor](screenshots/editor/4-new-role.png)

The role now shows on the CV page, in the CV you can download as a PDF, and on the page you picked. You do not
edit the CV by hand: it is built from the roles, awards and publications.

## Add a post

1. Press **Blog posts**, then **Add**.
2. Fill in **Title**. **Date** starts as today. **Mood** and **Song** are optional.
3. Write in **Post**.
4. Press **Create**.

![A new post in the editor](screenshots/editor/5-new-post.png)

To add something loud, put the cursor on an empty line and press the **+** button at the right end of the
toolbar, or type `/`. The menu lists every block:

![The menu of blocks](screenshots/editor/7-post-blocks-menu.png)

| Block | What it does |
|---|---|
| Sticker | A cut-out picture stuck on at an angle. Pick one from the shelf or add your own |
| Photo | A photo with a caption and a look: direct flash, cyan cast, or as it is |
| Old web GIF | One of about forty small animations from the old web |
| Scrolling text | A line that walks across the column |
| Pop-up window | A small Windows 98 or XP window that opens when its button is pressed |
| Dialog that talks back | An error or question box whose buttons each give a reply |
| Small web button (88 x 31) | An old web button, with or without a link |
| Rainbow text | Whatever is inside is written in rainbow colors |

The post called "Demo: everything a post can do" uses every block once. Open it in the editor to see how each
one is filled in. Delete it, or tick **Hide this post**, when you have posts of your own.

## Change or remove something

- **Change:** open the entry, edit it, press **Save**.
- **Remove:** open the entry, press **Delete entry…**, then **Yes, delete**. A removed tab leaves the menu,
  and a removed role leaves the CV and the PDF.

## Good to know

- **Pictures.** Every picture has a field next to it called "described in words". Fill it in: it is what
  people hear when they cannot see the picture.
- **Private note.** Most entries have one. It is never shown on the site. Notes that start with "(ask)" are
  open questions about that entry, and QUESTIONS.md lists them all.
- **Empty means hidden.** An empty line on the blog profile, an empty contact email and an empty newsletter
  address are simply not shown.
- **The guest book.** New entries wait for you at `/heaven/admin/`. Nothing shows on the blog before you
  approve it.
