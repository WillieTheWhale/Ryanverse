# Known issues

Four reviewers who had not seen the build went through the finished site on 19 December 2026: a first-time visitor,
a designer, an accessibility check against WCAG 2.2 AA, and a fact check against the plan's fact list. Their reports
are in this folder (`visitor/`, `design/`, `a11y/`, `facts/`; each `REPORT.md` names screenshots and measurements that
were not kept in the repository). This page lists what was fixed afterwards and what is still open.

## Fixed after the reviews

- **The home page had an empty frame where the portrait goes.** It now shows Ryan's LinkedIn profile photo. He has
  not approved it (QUESTIONS.md, section 3).
- **Dates the fact list does not give.** A bare "Present" stood beside two undated roles (Carolina Scientific, the
  Community Empowerment Fund presidency); undated roles now show no date. "Co-founded in October 2025" is now
  "co-founder since October 2025". The free clinic and the Chancellor's committee are no longer worded as current.
- **The pop-up's OK button had an invisible label** (white on cream). It is black now.
- **Close buttons of the small windows showed no focus mark.** They do now.
- **Press areas in the player** (playlist rows, the position slider, the sound switch) were under 24 px. They pass
  at four window sizes. The sound switch also has its visible text in its name.
- **The phone's blinking cursor ignored the reduced-motion setting.** It respects it now.
- **On phones the door's box was glitchy.** Script moved it every frame to follow a place among the trees, so it
  slid sideways across the page while scrolling, and it lost its place whenever the address bar hid or came back
  (it could end up off the screen). In a narrow window the box is now part of the page: the browser scrolls it away
  with the band of forest. Beside the sheet, on wide windows, it still hangs among the trees, and it now keeps its
  place when the window is resized while scrolled. If the live forest gives up, the box is released.
- **On tablet-sized windows the forest jumped** (about 700 px in one frame) when the sheet reached the top of the
  window. It glides now.
- **The blog's LR key is gone.** It switched the blog to a plain version and remembered the choice, and the only
  way back was one small link at the foot of a long page. The owner asked for it to be removed. The key, its
  entry in the phone's menu and the stored choice are gone, and the frame was rendered again without the key (the
  status display now runs up to EXIT). A choice stored by the old key is ignored. The plain version is still what a
  browser with scripting off is given.

## Open: needs Ryan

- **The words are not his.** The bio and sixteen first-person sentences on Research, Medicine, Advocacy, URC@UNC and
  Writing were written for him from his public profiles. Nothing on the pages says they are drafts.
- **Open questions shown as settled.** Both Hong Kong roles "to present"; the title "Clinician" at ImpactHK; "first
  conference held in October 2026"; "Co-founder" where the conference's own site says Director; the exact name of
  the Coca-Cola Scholars recognition; the free clinic's name and dates; "Feb 2026" beside a Phillips Ambassador
  page dated April 2026. QUESTIONS.md has each of these.
- **Fig. 1 on Research** gives his lab question a mechanism (butyrate, L cells, the vagus nerve) that the fact list
  does not. It is labelled an illustration, but his supervisor should see it first.
- **No e-mail address anywhere.** The only contact is LinkedIn. The slot is under Site settings.
- **Nothing in the blog is his yet.** The one post is the builder's demo, and the five links and the tape were
  chosen by the builder from his reference images. The profile has no picture: the box with the broken-image
  mark is the placeholder until he adds one.
- **The CV** has no dates or degree on the UNC entry, and several undated roles on Advocacy, Medicine and the CV
  read as sub-items of the row above.

## Open: design and behaviour

- The blog's plain version, which browsers with scripting off are given, sets its text smaller (13 px) than the
  machine does.
- The pop-up window opens on top of the button beside the one that opened it.
- The walking star passes over the title and the bottom buttons.
- The status line cuts the first letter of long messages.
- The help note (Notepad) cannot be reopened once closed.
- The pixel font is unevenly spaced at the 1.2× scale used on a 1440 px window.
- The forest is drawn at 1152×720 for a 1440×900 window, which is soft on Retina screens.
- On a phone the home page spends the top quarter on forest and the door's box.
- The small pictures in the home page's work list are not links; only the titles are.
- Outside links open in the same tab.
- The blog credits page is very long. Its count of parts (210) disagrees with its list (172), and one source link
  goes to the Wayback Machine's front page.
- Opening Winamp may shift the machine about 10 px (seen once, not confirmed).

## Open: accessibility

- On phones the small player bar can hide the focused link on the Music page.
- The door's label is cut off on windows between about 1021 and 1400 px wide.
- "URGENT" falls to 1.59:1 contrast in the dim half of its blink.
- Fig. 3's slider and the sentence under it can disagree.
- WebKit shows the phone's Menu button to assistive technology at desktop size.
- At phone size the blog has no `h1`.
- In the blog's plain version (scripting off) a focusable region ("Screen") is off screen.
- With reduced motion, two animated smileys in guest book entries still play.
- `scripts/a11y.mjs` reports the Research figures' sliders as showing no focus mark. This may be a limit of the
  script (the mark is drawn on the slider's thumb), and nobody checked by eye.
- `/cv.pdf` is untagged. The page `/cv/` holds the same content.

## Not tested by anyone

- A real phone, Firefox, a screen reader, and the sound by ear.
- Scripting off, the small windows' keyboard behaviour, and the guest book's error messages were outside the
  accessibility review (the blog's own test covers scripting off and the windows).
- One run of the blog test in WebKit gave 104 of 106; the next runs gave 106 of 106 and the failure was not found.

## The first copy on GitHub Pages

- It has no login, counter or guest book (GitHub Pages has no server code), and nothing Ryan changes shows there. It is to
  become a redirect to the real address.
