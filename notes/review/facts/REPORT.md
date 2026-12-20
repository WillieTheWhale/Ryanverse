# Fact check against section 6

Reviewer `facts`, 2026-12-19, http://127.0.0.1:4330 only. File names below are inside `notes/review/facts/`.

I read every front page, `/cv.pdf`, the not-found page, the door, every blog page, window, player, status line and hover text at 1440 × 900 and 390 × 844, and the unseen words: titles, description and preview tags, alt texts, site map, robots.txt, structured data. The statement table is `statements.md`.

I sent one test entry to the guest book (name "TEST facts reviewer", text saying it is a test). It is pending in the local test database and should be deleted.

I stopped when the coordinator called time. Everything below was checked. What was not is in part 3.

## 0. Sentences that say something about Ryan which section 6 does not support

| # | Page | The site says | Section 6 says |
|---|---|---|---|
| 1 | `/urc/`; also the URC@UNC panel on `/` and the description and og:description tags of `/urc/` | "I co-founded the Undergraduate Research Conference at UNC in October 2025." and "The Undergraduate Research Conference at UNC, which I co-founded in October 2025." | "Co-founder, Undergraduate Research Conference at UNC, Oct 2025 to present (ask: the conference site says Director)". That is the span of a role. Section 6 gives no founding date. The conference's own site lists him as Director and prints "Est. 2026". |
| 2 | `/writing/`, `/cv/`, `/cv.pdf` | "Present" beside "Associate editor, Carolina Scientific", and "I am an associate editor at Carolina Scientific." | "Associate editor, Carolina Scientific." No date, no tense. Carolina Scientific's board page today heads his entry Treasurer; its paragraph about him still says associate editor. |
| 3 | `/advocacy/`, `/cv/`, `/cv.pdf` | "Present" beside "President, Advocate Leadership Team, Community Empowerment Fund" | No date in the list. The draft bio's "I'm ... president" is the only support. |
| 4 | `/medicine/` | "I also work at a free clinic in Durham." | "Work at a free clinic in Durham (ask: name and dates)". No dates, so nothing says it is current. |
| 5 | `/advocacy/` | "... and I serve on the Student Advisory Committee to the Chancellor." | "Student Advisory Committee to the Chancellor." No dates, so nothing says it is current. |
| 6 | `/research/` | "These figures explain questions I have worked on." Fig. 1 then gives a route: the bacterium makes butyrate, butyrate prompts L cells to release GLP-1, GLP-1 acts on vagal nerve endings, the vagus nerve signals to the brainstem. | Only "How *Roseburia intestinalis* may act on the GLP-1 receptor in chronic pain with depression." Nothing about butyrate, L cells or the vagus nerve. |
| 7 | `/research/` | "Before that I worked on ... the McNamara Lab at Duke, ... the Styner Lab at UNC ...", after the sentence on the UNC School of Medicine | McNamara to Jul 2025, Styner to Jun 2025, UNC School of Medicine from Apr 2025. They overlapped. |
| 8 | `/writing/`, `/cv/`, `/cv.pdf` | "Abstract ED01-06" and the names of five co-authors | Only the start of the title, "AGU conference abstract, Dec 2023". Both additions agree with the AGU page. |
| 9 | `/`, `/writing/`, `/cv/`, `/cv.pdf` | "Jawny come fakely: If you're not from Philly, just say so"; "Exploring Iranian-Armenian Women's Identity and Resilience", "Spring 2025. Vol. 20, Issue 2, p. 92"; "Abortion as Contraception: Stories of Soviet Healthcare", "Fall 2024. Vol. 19, Issue 1, p. 14" | "If you're not from Philly, just say so"; "Iranian Armenian women's identity and resilience", Apr 30, 2025; "Abortions as Contraception: Stories of Soviet Healthcare", Dec 12, 2024. The site's versions are the printed ones: I read the cover and the page of each issue. |
| 10 | `/heaven/links/`, `/heaven/music/` | Five links shown as his (Godzilla: The Series, Pepsi World, David Chalmers' students page, Kip Thorne, Nick Yee) and a tape of eight tracks | Nothing. Section 3 has the five as sites he likes and images from his brief. The tracks are the builder's choice. |

Sixteen first-person sentences outside the bio restate section 6 in words Ryan did not write. They are listed in `raw/first-person.txt`.

## 1. Problems, most serious first

### Must fix

**1. Sixteen sentences speak as Ryan that Ryan did not write.**
- Where: `/research/` (5), `/medicine/` (4, plus one bio sentence reused), `/advocacy/` (3), `/writing/` (2), `/urc/` (1), the URC@UNC panel on `/` (1), and the description and og:description tags of `/urc/`. Same text at both sizes.
- Wrong: section 6 gives one first-person text, the draft bio. The rest was written for him, for example "I am president of the Advocate Leadership Team ...", "I also work at a free clinic in Durham.", "These figures explain questions I have worked on."
- Why it matters: a visitor reads them as his words, and he has not seen them. The `/urc/` tag is what a link preview shows.
- Evidence: `raw/first-person.txt`, `raw/head-tags.txt`, `shots/ev-research-prose-1440.png`, `shots/ev-medicine-prose-1440.png`, `shots/ev-advocacy-prose-1440.png`, `shots/ev-urc-prose-1440.png`, `shots/ev-writing-prose-1440.png`, `shots/ev-home-urc-panel-1440.png`, `shots/ev-home-urc-panel-390.png`.
- Suggestion: write them without "I", as the other three panels on the home page already are, or mark each as a draft.

**2. The site prints dates that the fact list does not give.**
- Where: rows 1 to 5 of part 0. Both sizes.
- Wrong: "Present" stands beside two roles for which section 6 has no date. The CV leaves the date cell empty on eight other undated rows, so these two are the builder's addition. "Co-founder, Oct 2025 to present" has become "co-founded in October 2025". "I also work" and "I serve" turn undated items into current ones.
- Why it matters: made-up dates are barred. One "Present" is contradicted by the organisation's own board page, and the conference's own site prints "Est. 2026". People at these organisations will notice.
- Evidence: `shots/ev-cv-present-1440.png`, `shots/ev-writing-prose-1440.png`, `shots/ev-advocacy-prose-1440.png`, `shots/ev-urc-prose-1440.png`, `raw/out/outside-uncurc_com_.txt`, `raw/out/carolinascientific-editors.body`.
- Suggestion: leave the date cell empty where section 6 has no date, and say "Co-founder since October 2025".

### Should fix

**3. Nothing a visitor can see marks the bio as a draft.**
- Where: `/`, both sizes.
- Wrong: the bio is section 6's draft word for word, in two paragraphs. There is no label, and no attribute or comment in the page's HTML. Section 6 asks for the mark "in the content file", which I was not allowed to open, and no editor is served on port 4330. The editor side is unchecked.
- Why it matters: Ryan "will rewrite this". As built it goes out as his finished bio.
- Evidence: `shots/ev-home-bio-1440.png`, `shots/ev-home-bio-390.png`, `raw/home.html`.
- Suggestion: show "Draft" beside it until he has rewritten it, or confirm that the editor shows the mark.

**4. Open questions of section 6 are published as settled.**
- Where: `/research/`, `/medicine/`, `/urc/`, `/cv/`, `/cv.pdf`, `/`. Both sizes.
- Wrong: no "(ask)" item shows as open. "May 2026 – present" stands on both Hong Kong roles, and the Phillips page describes a summer 2026 programme. The title "Clinician" is unconfirmed. "First conference held in October 2026" is unconfirmed, and the conference site still words it as upcoming. "Co-founder" is unconfirmed, and the conference site says Director. "Coca-Cola Scholars recognition" has no exact name. The free clinic has no name or dates. The site does what section 6 says ("use the wording given here until the owner answers"). Nothing stops it going live that way.
- Why it matters: "Clinician" on an undergraduate's page, and a post shown as current after it ended, are what a medical school reader checks.
- Evidence: `shots/ev-medicine-prose-1440.png`, `shots/ev-cv-awards-1440.png`, `shots/front-cv-1440-full.png`, `raw/out/outside-uncurc_com_.txt`.
- Suggestion: get the answers before publishing. Until then mark these rows as unconfirmed or leave them out.

**5. Fig. 1 gives his lab question a mechanism that is not in section 6.**
- Where: `/research/`. At 390 px one stop note shows at a time.
- Wrong: row 6 of part 0. It is marked "Illustration, not data", and the general science looks sound to me.
- Why it matters: it reads as a description of an unpublished project in the lab where he works. His supervisor would be the first to notice if it is not their hypothesis.
- Evidence: `shots/front-research-1440-full.png`, `raw/front-research-1440.txt`.
- Suggestion: get Ryan's sign-off, or caption it as general background and not his project.

**6. "Feb 2026" stands beside a link whose page is dated April 23, 2026.**
- Where: Phillips Ambassador on `/cv/` and `/cv.pdf`. The site follows section 6.
- Why it matters: a visitor who clicks sees a different date.
- Evidence: `shots/ev-cv-awards-1440.png`, `raw/outside-links-table.tsv`.
- Suggestion: ask which date is meant, or drop the month.

**7. One op-ed has two titles, and no single rule decides which source wins.**
- Where: the front uses "Jawny come fakely: If you're not from Philly, just say so". `/heaven/links/` uses "If you're not from Philly, just say so". Both sizes.
- Wrong: the front follows the publications for three titles and two dates (row 9) and follows section 6 against the public pages everywhere else (annex A).
- Evidence: `shots/blog-links-1440.png`, `shots/ev-writing-prose-1440.png`.
- Suggestion: use the printed titles in both places, and tell the owner that section 6 was overridden there.

**8. The blog's links and tape read as Ryan's own choices.**
- Where: `/heaven/links/`, `/heaven/music/`, and the player on every blog page. Both sizes.
- Wrong: row 10. Only the post is marked as a demo.
- Evidence: `shots/blog-links-1440.png`, `shots/phone-links.png`, `shots/blog-music-1440.png`.
- Suggestion: mark them as samples, or get his say.

**9. The only contact is one LinkedIn link that I could not open, and the email slot is missing.**
- Where: the foot of every front page, and the structured data on `/`.
- Wrong: the `CONTACT_EMAIL` slot is the one item of section 6 that appears nowhere (`raw/section6-coverage.txt`). LinkedIn answers robots with status 999. `notes/facts.md` records a second profile address in search results.
- Suggestion: have a person click the link, and make the email slot visible at least to the editor.

**10. The site map names the host `https://example.invalid/`.**
- Where: `/sitemap-index.xml`, `/sitemap-0.xml`. No visitor sees it. A search engine does.
- Unsure: it is probably a placeholder until the domain is known. `robots.txt` has no Sitemap line, and no page has a canonical or og:url tag.
- Evidence: `raw/head-tags.txt`.
- Suggestion: set the real host when publishing.

### Could fix

**11. The photographs are called stand-ins only on `/credits/`.** The captions on the pages credit the photographer and nothing else. The Writing photo shows newspapers in Cyrillic script. The Medicine photo has one small seated person outside the Women's Hospital entrance. The person cannot be identified, but section 6 bars patient photos, so I am unsure. Evidence: `shots/ev-credits-standin-1440.png`, `raw/img/medicine-crop-right-big.png`, `raw/img/writing.png`. Suggestion: add "stand-in" to the captions and use a hospital picture with nobody in it.

**12. Three publication links stop short of the article.** The two Carolina Scientific links open the cover of a 96-page and a 100-page issue. The AGU link redirects to another host and shows nothing without JavaScript. Its page gives the session date as 22 January 2024, and the site says "December 2023", as section 6 does. Evidence: `raw/outside-links-table.tsv`, `raw/out/issuu/`. Suggestion: link to the page inside the issue, and ask Ryan about the date.

**13. The blog credits do not add up.** On `/heaven/credits/` the status line says "210 parts accounted for" and 172 are listed. The "Source" of `gifs/headphones.gif` is the bare Wayback Machine front page. The page promises removal on request, and the blog gives no way to ask. The page itself states no licence for 13 Microsoft and AOL sounds and "not stated" for about 90 items. That is for Ryan to decide. It is not a fact error. Evidence: `shots/blog-credits-1440.png`, `raw/outside-links-table.tsv`.

**14. Small disagreements between places.** The bio says "chronic pain and depression", and everywhere else says "with depression". The home page says "health policy", and the CV and blog profile say "health policy and management". "third-year" is on `/` and the blog profile, and the CV gives no class year or UNC dates. All three come from section 6 itself. The CV page and the PDF agree line for line, and the section pages' lists agree with the CV. Evidence: `raw/cross-page-compare.txt`.

**15. Two pieces of blog furniture speak for someone.** The guest book GIF has the alt text "Welcome to my homepage". The Urgent window says "1 urgent message is waiting" and then shows a message from nobody. Neither is attributed to Ryan or to a visitor. I am unsure whether they count. Evidence: `raw/first-person.txt`, `shots/win-urgent-1.png` to `shots/win-urgent-4.png`.

## 2. Checked and found sound

- No phone number, home address, grade point average, email address or patient story on any page, in any tag, or in the PDF.
- No picture is presented as Ryan. The headshot is an empty box. The blog profile shows a broken-picture box labelled "No picture yet". The forest objects carry no words. No face was generated.
- The bio matches the draft word for word.
- Every dated role line matches section 6 in date, title and organisation, apart from the two "Present" rows. All eight awards and the seven lines of the blog profile match.
- The blog's only post is labelled a demo in three places and says Ryan did not write it. The guest book is empty and has no invented entries. The visitor counter is a real count (it read 2). No window or typed-out line speaks as Ryan or as a visitor.
- 172 outside addresses: 169 answer. The Inquirer, Phillips, both magazine issues, AGU, the conference site, the five reference sites and the two archived sites are the right targets. Music licences match their release pages. Wikimedia authors and licences match.
- No page requests anything from an outside host.
- Fig. 2 and Fig. 3 are general science and are marked as illustrations.

## 3. What I could not check

- Whether the bio and the photographs are marked as draft and stand-in in the content file or editor. I was not allowed to open `content/`, and `/keystatic` answers 404.
- LinkedIn (status 999) and the two Unsplash pages (401, human check). Not bypassed.
- Whether the 42 archived GeoCities pages hold the exact GIFs. I compared file names only.
- Public pages the site does not link to. I relied on `notes/facts.md` and opened only the Carolina Scientific board page and the conference site.
- The guest book desk at `/heaven/admin/`. I did not sign in.
- Whether section 6 itself is true.
- `statements.md` did not get a second read against the pages before time was called.

## Annex A. Where a public page disagrees with section 6

| Point | Section 6 | Public page | The site follows |
|---|---|---|---|
| Inquirer title | "If you're not from Philly, just say so" | "Jawny come fakely: ..." | Public page on the front, section 6 on the blog |
| Carolina Scientific, 2025 article | "Iranian Armenian women's identity and resilience", Apr 30, 2025 | "Exploring Iranian-Armenian Women's Identity and Resilience", Spring 2025, Vol. 20, Issue 2, p. 92 | Public page |
| Carolina Scientific, 2024 article | "Abortions as Contraception ...", Dec 12, 2024 | "Abortion as Contraception ...", Fall 2024, Vol. 19, Issue 1, p. 14 | Public page |
| AGU abstract | Start of the title, Dec 2023, link on NASA ADS | Full title, ED01-06, six authors with Ryan last, session on 22 January 2024 | Public page for title, number, authors and link. Section 6 for "December 2023" |
| Class year | Third-year | Senior | Section 6 |
| Carolina Scientific role | Associate editor | Treasurer in the heading, associate editor in the paragraph | Section 6, plus "Present" |
| Basic Needs | Associate Director, Dean of Students | Assistant Director, Student Government Executive Branch (`notes/facts.md`) | Section 6 |
| Conference title | Co-founder | Director | Section 6 |
| Conference | Held in October 2026 | October 2–3, 2026, still worded as upcoming | Section 6 |
| Phillips Ambassador | Feb 2026, one of nine | April 23, 2026, nine | Section 6 |
| Hong Kong research | Research Technician, May 2026 to present | Summer 2026 undergraduate research programme | Section 6 |
| Libertas | Fellow | Libertas Scholars (`notes/facts.md`) | Section 6 |
| Accelerated Research | Honors Carolina | Office for Undergraduate Research (`notes/facts.md`) | Section 6 |
| GVTutors | That spelling | GVtutors (`notes/facts.md`) | Section 6 |
| Robert E. Bryan Fellowship 2026 | Absent | Public (`notes/facts.md`) | Absent, as section 6 |

## Annex B. Outside links

Every address, its status and my verdict are in `raw/outside-links-table.tsv`.

| Group | Count | Result |
|---|---|---|
| About Ryan: Inquirer, two Issuu issues, AGU, Phillips, conference site | 6 | All answer and are the right targets. See problems 6 and 12. |
| LinkedIn | 1 | Status 999. Not verified. |
| Blog links: two archived sites, three scholars' pages | 5 | All answer and are right. The Godzilla capture redirects from 1999 to one of 15 Aug 2000. |
| Photo credits: Wikimedia Commons | 3 | Right. Authors and licences match. |
| Photo credits: Unsplash | 2 | Status 401, human check. Not verified. |
| Poly Haven, three.js, Stanford, STIX, Google Fonts | 21 | All answer. The Poly Haven pages name individual authors, and the "forest floor" is a texture. Stanford's terms name research and scholarly use, not personal sites. |
| Music release pages and licence deeds | 12 | Right. Licences match. |
| Sounds, skins, software, buttons, icons, smilies | 79 | All answer. |
| Archived GeoCities pages given as GIF sources | 42 | All answer. Compared by file name only. |
| Bare `https://web.archive.org/` | 1 | Wrong target. See problem 13. |
