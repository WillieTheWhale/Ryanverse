# Accessibility review (a11y): WCAG 2.2 AA

**This review is incomplete.** I was stopped before about half the brief was covered; section 3 lists what was not reached. Everything in sections 1 and 2 was measured on the running site at http://127.0.0.1:4330. Paths are relative to `notes/review/a11y/`.

**Nothing I tested blocks a keyboard or screen-reader user outright.** Every control met in the Tab walks could be reached, none trapped focus, and the hidden door works by keyboard. Problems 1 and 2 come closest: in both, a sighted keyboard user cannot see where focus is. The places where an outright block is most likely were not reached: the small windows (Urgent, pop-ups, Netscape, Winamp), the phone Menu, the guest book's error path, and the site with scripting off.

I sent **no** guest book entries. No text on the site addressed the reviewer.

## 1. Problems, most serious first

### Must fix

**1. The Close button of every Windows-98 window has no focus indicator (2.4.7)**
- Where: `/heaven/`, 1440×900 and 390×844. Controls: Close on "heaven.txt - Notepad" (shown on the blog at desktop size), Close on "Dialog: Question", Close on "Dialog: Error".
- Measured: screenshot of the button plus a 16 px margin, with focus and without. 0 pixels differ. Every other blog control that could be measured changes 75 to 8,300.
- Why: a sighted keyboard user loses track of focus on the one control that dismisses a window.
- Evidence: `data/tabwalk-c1440.log` (h-posts stops 13, 16, 45), `data/tabwalk-c390.log` (h-posts stops 5, 8), `shots/focus/c1440-h-posts/013.png`, `045.png`.
- Fix: give `.title-bar-controls button:focus-visible` the lime outline the other controls have.

**2. On phones the small player bar hides the focused link on the Music page (2.4.11)**
- Where: `/heaven/music/`, 390×844. The bar with Play and Next track lies over the bottom 48 px of the screen (y 617 to 665).
- Measured: after each Tab, 25 points across the focused control were tested with `elementFromPoint`. Three links were covered at all 25 by the bar: "Where it was published" (stops 14 and 20) and "every other credit" (stop 26). A fourth was covered at 10 of 25.
- Why: focus scrolls to the bottom edge of the screen and lands under the bar, so the link and its ring cannot be seen at all.
- Evidence: `data/tabwalk-c390.log` (h-music), `shots/focus/c390-h-music/014.png`, `020.png`, `026.png`.
- Fix: `scroll-padding-bottom` on `#screen` equal to the bar's height, or take the bar out of the screen's area.

**3. The door's label is cut off or missing on windows 1021 to about 1400 px wide (1.4.4)**
- Where: `/`, control `a#door` ("< heaven!"), on hover and on keyboard focus.
- Measured (`getBoundingClientRect` plus screenshots): at 1280×720 the label spans x 1203 to 1373, so it reads "< he". At 1100×800 and 1024×768 it starts past the right edge and the box itself is cut (66 of 148 px showing at 1024). The door is `position: fixed` and the page does not scroll sideways, so it cannot be brought into view. It fits at 1440, and at 768, 390 and 320 where the narrow layout moves it left. The 1400 px limit is calculated from the page's CSS, not measured.
- Why: the label is the door's only visible name. A 1440 px window zoomed to between 112% and 141% gives these widths, so zooming loses it. The accessible name is unaffected.
- Evidence: `shots/door-clipped-sheet.png`, `shots/door-focus-1280.png`, `-1100.png`, `-1024.png`.
- Fix: put the label under or left of the box when there is no room to its right.

### Should fix

**4. The "URGENT" label falls to 1.59:1 in the dim half of its blink (1.4.3)**
- Where: every blog page, 1440×900, `button.urgent`. Text is 7.5 CSS px (9 px on the glass).
- Measured: `#ff5a34` at 0.32 opacity on `#0b0d11` = 1.59:1 in one capture, 6.26:1 lit in another. Animation `urgent`, 1.4 s, infinite. How long each phase lasts was not measured.
- Evidence: `data/contrast-1440.log` (h-music, h-post), `data/motion-c-normal-1440.json`.
- Fix: keep the text at full strength and blink only the lamp.

**5. Fig. 3 slider and the sentence under it disagree (4.1.2, 1.3.1). Unsure whether it settles.**
- Where: `/research/`, 1440×900, slider "Amount of lactisole".
- Seen 1.5 s after the figure scrolled into view, without touching it: `aria-valuetext="2.1 times the halving amount; response 32%"`, while the `aria-live` sentence read "Lactisole: 1 × the halving amount. Response: 50% of full size." The screenshot shows the knob between 1 and 10.
- Evidence: `shots/research-fig-taste-1440.png`.
- Fix: update the sentence whenever the knob moves, including when the figure moves it itself.

**6. Two switches whose visible text is not in their accessible name (2.5.3)**
- Where: blog console, 1440×900. "snd:on" is named "Machine sounds" (axe `label-content-name-mismatch`). "LR" is named "Low road: plain version" (Chromium and WebKit trees).
- Why: "click snd" and "click LR" fail in voice control.
- Evidence: `data/axe-chromium.json`, `data/ax/chromium-d-h-posts.txt`.

**7. Playlist rows in the right-hand player are 313.6 × 13.5 px with no gap (2.5.8)**
- Where: all eight blog pages, 1440×900, eight buttons each (axe `target-size`). Not flagged at 390×844, where that player is not shown.
- Larger track buttons (22 px rows) exist only on `/heaven/music/`.
- Evidence: `data/axe-chromium.json`.

**8. WebKit exposes a phone-only "Menu" button at desktop size. Unsure, needs a look.**
- Where: `/heaven/`, 1440×900. WebKit's tree has `button "Menu"` (`button.hk.hk6`); Chromium's does not. I did not find out whether it is visible or focusable in WebKit.
- Evidence: `data/ax/webkit-d-h-posts.txt`.

**9. At phone size the blog has no `h1` and an empty banner (1.3.1, 2.4.6)**
- Where: blog pages, 390×844. The "heaven!" heading is not rendered and the handheld header is `aria-hidden`, so the first heading is an `h2` and the site's name is never read out.
- Evidence: `data/ax/chromium-m-h-posts.txt`, `data/ax/webkit-m-h-posts.txt`.

### Could fix

10. **Lists lose their list role in WebKit** (1.3.1). `ul.panels`, `ul.pieces`, the contact list, the playlist `ol` and the post's `ul.meta` come out as "group". Add `role="list"`. `data/ax/webkit-d-home.txt`.
11. **Link text that does not stand alone.** "photograph" ×5 and "model" ×14 on `/credits/`, "Where it was published" ×8 on `/heaven/music/`, "PDF" on `/cv/`. Each passes 2.4.4 through its list item.
12. **Console focus order** is ENTER, LR, EXIT, snd, but snd sits left of LR on screen (2.4.3). `data/tabwalk-c1440.log`, h-posts stops 21 to 24.
13. **The door leaves the Tab order and the accessibility tree** once the home page is scrolled far enough for it to go out of view (`visibility: hidden`). From the top it is always the second stop. Measured with `scripts/door3.mjs`; its output was not saved.
14. **Titles.** `/heaven/` and the post share "heaven! / Demo: everything a post can do". A missing blog address gets the front's "Not found · Ryan Parsaee" page. `data/crawl.json`, `data/ax/chromium-d-h-404.txt`.
15. **`/cv.pdf` is untagged**: a byte search finds no `/StructTreeRoot` and no `/MarkInfo`. It does have `/Lang` and `/Title`. The HTML page holds the same content.
16. **Very small text on the machine**: 5.5 px ("trk", "len"), 6 to 6.5 px ("Winamp", "Player", "Playlist", "Vol"), 9 px (keys, playlist), times 1.2 at 1440×900. Contrast passes. `data/contrast-1440x900.json`.

## 2. Checked and found sound

- **The door by keyboard** (`/`, 1440×900): second Tab stop, 2 px dotted outline, label appears on focus, Enter opens `/heaven/`. Role link, name "< heaven!" in both browsers' trees. `shots/door-normal-1440-focused.png`.
- **No flashing when the door opens** (2.3.1): mean luminance per frame rises once from 0.77 to 1.00 over 1.2 s, then falls once to 0.11 over 1.5 s. With reduced motion it navigates in 7 ms with no bloom. `data/door-luminance-normal-1440.json`, `-reduced-1440.json`.
- **No keyboard trap**: Tab walks of all 18 pages at 1440×900 and 390×844 in Chromium wrapped to the top (17 of 18 at each size; `/heaven/credits/` stopped at my 140-press cap). No focused control was off screen once scrolling settled, and none was fully covered apart from problem 2.
- **Front focus rings**: 2 px `#0000EE`, 9.4:1 by pixel difference at every stop measured.
- **Text contrast**: every text run on the nine front pages is 6.7:1 or better at both sizes (median over the glyph box). Blog body 17.7:1, links 16:1, key labels 8 to 9:1, playlist 5.2 to 6.9:1, "do not press" 4.86:1, placeholder 4.61:1. 404 door label 6.6:1.
- **axe-core** (A and AA tags, 2.0 to 2.2): no violations on any front page at either size; on the blog only problems 6 and 7. Its "incomplete" contrast items on the figures I measured myself.
- **No automatic motion on the front** at 1440×900: 0 pixels changed over 7 frames one second apart (9 pages normal; 7 pages with reduced motion).
- **Zoom**, `/` and `/heaven/` only: text grows 17 → 34 → 64 device px (front) and 14.1 → 27 → 54 (blog) at 100/200/400%; no sideways scrolling at 320×256. `data/zoom-h-posts_home.json`.
- **Research figures reachable by keyboard**: Tab reaches the radio group (six named stops) and both sliders (named, with value text) at both sizes.
- **Structure**: `lang="en"`, skip links, named landmarks, `aria-current` in both menus, one `h1` per page (blog: desktop only).
- **Guest book markup**: every field has a bound label, the avatar group has a legend, required and autocomplete attributes are set, the honeypot is hidden from everyone.
- **Consistent help** (3.2.6): the contact block is the last two Tab stops on all eight front pages. No sign-in anywhere (3.3.8) and the form is one step (3.3.7).

## 3. Not checked (stopped before reaching them)

- **Scripting off.** Not started.
- **Small windows**: Urgent, the two pop-ups, Netscape, Winamp. Escape, focus return, dragging (2.5.7), modality: none tested.
- **Guest book in use**: errors, how they are announced, success message, focus afterwards.
- **Pause or stop for the blog's motion (2.2.2).** Measured: 0.2% to 0.6% of pixels change every second on every blog page, endlessly (lamps, caret, marquee, rainbow text, GIFs, two canvases, the star). Whether "Low road" or reduced motion stops it was not tested; the run was cut off. `data/motion-c-normal-1440.json`.
- **Sound (1.4.2).** "Machine sounds" is on by default. Whether anything plays unprompted was not tested.
- **Music controls on phones.** At 390×844 Play and Next track (48×48) are in the Tab order on `/heaven/music/` only. No pause, stop or volume control was seen at that size, and no player control at all on the other blog pages. Not tested while a track plays.
- **Operating the research figures** with arrow keys, and what is announced.
- **Phone Menu**, ENTER, "do not press", the player in use, live-region announcements.
- **Focus indicator on the three figure controls** and ring contrast on the machine's keys and trays: my measure could not separate the ring from the key's own lamp.
- **Rainbow text contrast**, and the door's label and box over the trees at phone size.
- Text spacing (1.4.12), 200% text only, orientation, hover and focus content (1.4.13), target sizes at phone size by my own measurement, zoom on the other 16 pages, a WebKit keyboard walk.
- Alt texts beyond home, research and the demo post.
- Real screen readers. Only the browsers' accessibility trees were read.
