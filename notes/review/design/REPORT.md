# Design review

Reviewer: `design`. Chromium with a real GPU, plus one WebKit pass. Window sizes 390×844 (touch), 768×1024, 1440×900, 2560×1440. All evidence is in `shots/` beside this file; scripts and logs are in this folder. I was stopped before I finished, so section 3 is longer than I would like. I sent **no** guest book entries.

## 1. Problems, most serious first

### Broken or unreadable

**1. Must fix. The pop-up's OK button has no visible label.** `/heaven/` post, "open me", seen at 1440 and 390. The label is white on cream. A visitor sees an empty button. `shots/z-popup-xp-1440.png`, `shots/ph390-popup-1.png`. Give the XP button dark text.

**2. Must fix. The pop-up opens on top of the button next to it.** `/heaven/`, 1440. The window lands over "and me" and over the paragraph that explains it; my click on "and me" hit the pop-up instead. On the phone it covers the heading and the text jumps about 65 px when it opens. `shots/w1440-popup-open-me.png`, `shots/ph390-popup-1.png`. Open it clear of its own buttons.

**3. Must fix. The walking star covers things people need to read and press.** `/heaven/`, every page, 1440 and 390. In one 75 s lap it walks over the "heaven!" title, then along the bottom over "Sign guestbook", "WINAMP" and "Netscape"; on the phone over the Music, Posts, Links and Menu keys. It is also cut by the window edge at the top and left (sprite at y = −2, x = −2). `shots/z-star-overlaps-1440.png`, `shots/m1440-lap-sheet.jpg`, `shots/b390-posts-02.png`, `shots/b390-posts-05.png`. Clicks passed through at the one moment I tested; the labels under it still cannot be read. Give it a track that avoids the controls and keep it inside the window.

**4. Must fix. Two empty rectangles in the front's first view.** `/`, all sizes. The headshot place is an empty grey box (168×210) and the door is an empty blue box in the sky. Together they read as two pictures that failed to load. `shots/f1440-home-00.png`, `shots/f390-home-00.png`. The headshot needs a real photo before launch; see the answer to (a) for the door.

**5. Should fix. The status line cuts the start of long messages.** `/heaven/` after "do not press", 1440. It shows "ɔu pressed it. this is /heaven/credits/". `shots/z-status-clipped-1440.png`. Shorten the message or scroll it.

**6. Should fix. Window text is uneven at 1440.** The pixel font is scaled 1.2×, so letters are unevenly spaced: "Is this a real post?" reads as "rea post". `shots/z-popup-xp-1440.png`. Scale the small windows by whole numbers only. On the phone the same dialogs are sharp but 11 px with 75×23 px buttons, small for a thumb.

**7. Should fix. The help note cannot be got back.** `/heaven/`, 1440. Closing the Notepad window ("six keys. one screen…") removes it for good; it did not return after reload. It is the only place that explains ENTER, LR and snd. `shots/w1440-notepad-closed.png`. Reopen it from a key or restore it on reload.

**8. Should fix. The forest is drawn at low resolution, worst on Retina screens.** Front, all pages. The canvas is 1152×720 for a 1440×900 window at both 1× and 2× (so 0.4 of the device pixels on a MacBook), 1351×760 at 2560×1440, 465×620 at 768×1024, 280×608 at 390×844. Foliage shows as stair-stepped blocks beside sharp text. `shots/z-dpr2-home-crop.png`, `shots/z-dpr2-research-end-crop.png`, `shots/z-f2560-trees-1to1.png`. Scrolling held 60 fps at both, so there is room to raise it.

**9. Should fix. The plain version is harder to read than the machine.** `/heaven/` with LR on. Body text is Verdana 13 px at every size (the machine shows 15.6 px at 1440 and 15 px on the phone). At 1440 a heading is pushed right beside a sticker and the rainbow rule is squeezed beside the star GIF; the switch back to the machine is at the very bottom, and the Notepad window floats over the empty black. `shots/p1440-lr-scroll-03.png`, `shots/p1440-lr-scroll-05.png`, `shots/ph390-lr-sheet.jpg`. Set 16 px, clear the floats, put the switch at the top.

**10. Should fix. Undated rows read as sub-items.** `/advocacy/`, `/medicine/`, `/cv/`, all sizes. "Student Advisory Committee", "Founder, weekend science camp", "Co-founder, GVTutors", "Chemistry teaching assistant", "Free clinic in Durham" and the first Education row have an empty date cell, so each looks like a detail of the row above. "Present" and "– present" are both used. The PDF breaks a page inside Advocacy, leaving "Co-founder, GVTutors" alone on page 2. `shots/f1440-advocacy-01.png`, `shots/f1440-cv-00.png`, `cv-as-served.pdf`. Date every row or mark it "undated".

**11. Should fix, unsure if intended. Two blog items look broken.** The Profile picture is a black box with a red-X icon (`shots/b390-profile-00.png`). The guest book's LED bar has text too dark to read (`shots/b390-guestbook-00.png`); I may have caught it in an off state.

**12. Should fix, not confirmed. Opening Winamp moves the whole machine up about 10 px.** `/heaven/music/`, 1440. Compare `shots/p1440-winamp-0.png` and `shots/p1440-winamp-4.png`. I did not find the cause.

### Weak rather than broken

**13. Should fix. The blog is tidy, not crazy.** See answer (b).

**14. Should fix. On a phone the front spends the top 28% on forest and an empty blue box.** `/`, 390. The name starts at y ≈ 405 of 844. `shots/f390-home-00.png`. Halve the band.

**15. Could fix. The way out is a hard cut.** EXIT goes from black to white in one frame at about 240 ms, with the status line cut mid-word. `shots/exit-1440-sheet.jpg`. A 200 ms fade would do.

**16. Could fix. Leftover menu at the top.** Front, scrolled past the paper: "Writing / CV" and the footer stay stuck at the top edge. `shots/f1440-home-02.png`, `shots/f2560-home-02.png`.

**17. Could fix. The blog credits page is about 36 screens long** (16,722 px inside a 460 px screen at 1440), and "do not press" leads there. `shots/b1440-credits-00.png`.

**18. Could fix. Wasted width at 768.** The blog becomes a 507 px handheld with 130 px of grid each side. `shots/b768-posts-00.png`.

## The two questions

**(a) Does the front read as calm and credible to a professor within five seconds? Calm: yes. Credible: not yet.** Name, field, a two-paragraph bio and a fixed plain menu are all in the first view in a scholarly serif. Nothing moves at rest (zero pixels changed over 5 s). There is no loading screen: first paint at 52 ms, and on an 8 Mbit/s line the still picture gives way to the live forest after about 7 s with 0.3% of pixels changing (`shots/z-slow-home-sheet.jpg`). What undercuts it is the pair of empty rectangles (problem 4) and a contact line that offers only LinkedIn. With a real headshot the grey box goes; the blue box will still look like a missing image to someone who does not hover. A faint hint at rest would fix that without giving the door away.

**(b) Does the blog look crazy while posts stay comfortable to read? Comfortable: mostly. Crazy: no.** Reading is fine at 1440 and up (15.6 to 19.5 px, about 54 characters a line, white on near-black) and on the phone (15 px, 36 characters). It is cramped at 1280×720 (13.4 px) and the screen is only 31% of a 1440 window. Chromium shows no scrollbar there, WebKit does (`shots/webkit-blog-00.png`). As for crazy: it is a clean, symmetrical, two-colour console, very close to Ryan's Godzilla and Pepsi World images, and well made. But the first view is one neat post (`shots/b1440-first.png`). The stickers, GIFs, marquee, pop-ups and rainbow text are all inside the demo post, below the fold. Nothing is crooked, overlapping or hand-lettered as in pins `02-geocities-cat-page-ie.jpg`, `04-grey-y2k-personal-site.jpg`, `36-vh1-homepage-2000.png`, `23-chrome-cutouts.jpg`, `30-pink-chrome-y2k-cutouts.jpg`, `05-milk-poured-from-space-collage.jpg`.

## Against what Ryan asked for

- Headshot place: present, empty. Nominal until a photo is in.
- Four activities with a picture: present and easy to point to. The pictures are grey stock photos of buildings.
- Bio: present, first thing on the page. Good.
- Contact at the bottom: on every page, but only "LinkedIn". Nominal.
- Easy to add tabs: not judged from the running site.
- Hidden way in: the best thing on the site. Blue box top right of Home, label on hover and focus, a 3 s white-out, the same at all four sizes; instant with reduced motion. `shots/door-1440-sheet-a.jpg`, `shots/door-2560-sheet.jpg`, `shots/door-390-sheet.jpg`. Only on Home and the 404.
- Blog, lots of links: one orderly page of 7 links. Works, but is not "lots".
- Blog, easy writing: the demo post shows what a post can hold. I did not see the editor.
- Blog, look crazy: see (b).
- Nooks: a find past the end of Research (a CD that turns, `shots/z-cd-over-time.png`), Medicine (foil star), Advocacy (stone angel), URC (pole with drawn wings), Writing (tape player). None on Home, CV or Credits. Best at 2560 (`shots/z-f2560-sheet-a.jpg`); small and faint on a phone (`shots/z-f390-finds.jpg`).

## Against the pins

The front belongs to them: `10-blue-box-heaven-foggy-treetops.jpg` almost exactly (Home and 404), `07` and `08` (the white-out), `21-spinning-cd.gif`, `20-foil-star-over-face.jpg`, `15-stone-angel-in-field.jpg`, `18-pylon-with-drawn-wings.jpg`, `28-sony-walkman-stick.jpg`. What is missing is all warmth and colour: nothing of the gold light in `32`, `33`, `34`, `37`, `40`, or the colour of `06` and `11`. The blog has `13-yellow-star-walking.jpg`, `17`, `12`, `03` (dialogs and windows), `22` and `27` (smiley picker), `29-cyan-mirror-selfie.jpg` (photo look), and the counter, buttons and player of `04`. It lacks the handmade mess named in (b).

## 2. Checked and found sound

- No console or page errors on any front or blog page, apart from the expected 404.
- Front type and colour: STIX Two Text loads, body 17/25.5 px, 52 to 67 characters a line, contrast 14:1.
- Front layout at all four sizes: no sideways scroll, figures and tables reflow. At 2560 the paper stays 880 px wide on the left.
- No loading screen; the still-to-live swap is invisible; 60 fps while scrolling at 1× and 2×.
- Fallbacks: reduced motion and no JavaScript show a still picture; the blog without JavaScript is the plain version; WebKit draws both parts (`shots/z-fallbacks-sheet.jpg`).
- The 404 page, including `/heaven/` addresses that do not exist.
- All six blog keys, ENTER, snd, URGENT, the dialog replies, the Netscape button, the player and playlist, and music carrying on across pages.
- Phone blog: six 48 px keys, a Menu sheet with Profile, Archive, Credits, sounds, plain version and Urgent, and a mini player that stays put (`shots/ph390-menu-open.png`, `shots/ph390-player-on-posts.png`).
- The machine is sharp at 2560 (`shots/z-b2560-topleft-1to1.png`).
- The CV PDF matches the page's type and content.

## 3. What I could not check

- The three research figures in use. I saw them at rest only; my test was cut off.
- Whether the star can itself be clicked, and what that does.
- The blog's small windows, Winamp and plain version at 768 and 2560; the blog credits page beyond its first frame.
- Touch sizes of the front menu on a phone (rows look about 30 px apart; not measured).
- The guest book form being sent. I sent nothing.
- A real phone, a real Retina screen, Safari on iOS. Everything here is emulated.
- Sound. I can see that audio plays, not hear it.
- How easy it is to add a tab or a post. That is the editor and the source, which I did not open.
- Outside links. I did not visit them.
