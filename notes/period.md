# Period study: measured notes

Scripts: `notes/period/_scripts/` (measure.mjs, detail.mjs, wbshot.mjs, dshot.mjs; raw page source in `_scripts/raw/`, per-page JSON beside them). Wayback was rate-limited and often refused connections, so several captures have missing images. Every gap is listed.

## Part A: the three scholar sites (live, measured at 1440 and 390)

| | nickyee.com | consc.net | its.caltech.edu/~kip |
|---|---|---|---|
| Build | Dreamweaver template, 9 nested tables (3 deep), sliced GIFs, one `style.css` | WordPress theme, floats, no tables | One HTML 3.2 table at 90% width, image maps, `<font>` tag |
| Frame | 940x698 centred, fixed; page 1440x900 with no scroll; at 390 it scrolls sideways (980 wide) | Header+content box 1040 wide centred on a photo background, 15px orange `#DD9933`-ish border | 90% wide (1424 at 1440), fixed images; at 390 scrolls sideways (980) |
| Body type | Verdana 11px, white, `#002B50` page, `#1A4162` content cell | Quicksand 15px / 24.75px, `#666`, white box | Arial 10pt (13.3px) `#191970` on white |
| Text measure | 455px centre column, about 52 characters at 16px (about 38 for the 11px intro) | Text 980px wide (about 85 characters beside the photo, about 114 full width); inner padding 30px | About 70 characters of address block; sparse |
| Headings | GIF images (condensed face), 27px high | h1 22.5px / 600 / lowercase `#000`; site name 35px / 700 `#DD6E00` lowercase | Name banner GIF 600x100; h1 14pt red unused |
| Links | `#6DDD17` bold, no underline, visited the same, hover `#73BEFF` underline, active `#FFF` | `#F26800`, no underline, hover unchanged | `:link` black underlined, visited gray `#808080` |
| Menu | Right column 238px, three GIF sub-heads (Research, Fun, About Me), 3 items each, 18px square bullet GIF; left 231px column holds logo and "contact / cv / papers" | Horizontal bar in the 118px dark header: home, about, books, papers, multimedia, resources, activities, search icon; 17px / 500 white, current page orange; mobile uses a hamburger | Left 191x330 GIF image map, 10 items, right-aligned: Biographical Sketch, Curriculum Vitae, Publications, Current Research, Courses Taught, Lectures on the Web, PhD Students Mentored, Interstellar the Movie, Post-Pandemic Science, Technical Writing Tips |
| Images | portrait 153x153, book 150x232, Amazon button 150x24 | portrait 242x240 (150x108 on mobile), covers 141x215 | sketch 257x339, quote GIF 450x150, links GIF 320x20 |
| Weight | 30 requests, 258 KB | 29 requests, 4.66 MB (home), 26 requests, 3.5 MB (students) | 8 requests, 73 KB |
| Page height | 900 (1440), 2120 (390) | 2274 / 3680 (1440), 4237 / 4751 (390) | 928 (1440) |

Screenshots: `period/nickyee-1440-first.png`, `-1440-full.png`, `-390-first.png`, `-390-full.png`; `period/chalmers-home-*`, `chalmers-students-*`, `chalmers-menu-hover.png`; `period/kip-*`.

**Personal touch.** Nick Yee: the whole page is a tinted tribal-pattern panel set, with a Chinese-character name tile (余健倫) beside a handwritten-style logotype. It says "a person made this", not a template. Chalmers: a full-bleed photograph of desert dunes behind a plain white column, with lowercase names and orange as the only colour. Kip Thorne: a pencil portrait of him and a red italic quotation set as an image, on an otherwise 1990s table page (his own drawing and words, not a logo).

## Part B: period pages

Captured with images unless noted. Screenshots at 1024x768 plus full page.

| Page | Width / layout | Structure | Type and colours | Widgets and extras |
|---|---|---|---|---|
| **Pepsi World, 19 Dec 1996** `period/pepsi-1996-1024.png` (**all six images 503'd, alt text only**) | Fixed 629px, flush left, no centring; page `#000000` | No tables. Three rows of sliced images in `<NOBR>`: 629x111 (What's New, image map) / 168+288+173 x 96 / 168+461 x 100 | Body `BACKGROUND=greenmesh.gif`, text `#FFFFFF`, link `#FFFF00`, vlink `#FFFFFF`. Default Times; one `<H2>` "If you have the Shockwave plug-in - CLICK HERE" | Image maps and server-side `ISMAP`; 2 external links `TARGET=_blank`; no counters |
| **Godzilla: The Series, 27 Nov 1999** `period/godzilla-1999-1024.png` (about half the console images missing; header, scanner and footer logos loaded) | Table 585px fixed, left; header table 47% | Header table 2 cells (75x63 spacer + 440x52 title + 440x11 strapline); a 585px console table sliced into about 12 GIFs (352+108+129 top row 50 high, side strips 34x227, 99x227, a 181x195 scanner grid, 318+138 Shockwave strip 69 high, footer row 46 high) | `bgcolor #000000`, text/link/vlink all `#33FF00`; default Times bold 16px; footer `<font size=-3>` (about 9px) | Flash/Shockwave gate script `MM_checkPlugin`, `<base>` to `spe.sony.com`; "©1998 Columbia TriStar Interactive"; 90x60 studio logo |
| **GeoCities "ChattyDeb Dolls", 31 Aug 1997** `period/geo-chattydeb-1997-1024.png` | Fluid, no table; content block limited by the oocities wrapper (805px) | None. Floated 61x61 corner JPGs, 58x124 side GIFs, `<CENTER>`, a `<PRE>` for body copy | `BODY BACKGROUND=bkg1.gif` (starfield tile) `bgcolor 000000`, text `ffffff`, link and vlink `0000FF` (invisible on black); `<FONT SIZE=4/5>`, `<H1><pre>` monospace | `<EMBED src=doll.mid autostart=true 10x10>`; counter GIF `counter.gif?tricon-reg-counts1000`; Guestbook link; `lowsrc` on every image; 528x29 divider GIFs `lights.gif`/`lightsr.gif`; no marquee |
| **GeoCities "The Lost Boys", updated 6 Feb 1999** `period/geo-lostboys-1999-1024.png` (about 38 external images missing: awards, banner) | Fluid, text full width; 581x24 divider GIF; 468px GeoGuide table at top | 2 tables: the 468x(about 37) GeoGuide bar (cellpadding 0, bgcolor `#FFFFFF`) and the web-ring row (90%, 3 cells) | Tiled `tex17.gif` background, text `#FF0000`, link `#CCCCCC`, vlink `#00FF00`; `<FONT SIZE=+3>` links, `+0` blurbs, `<B>` throughout | "You are Visitor Number" + 100x20 CGI counter; "Sign My Guestbook" / "View My Guestbook" with 88x31 Lpage button; Vampyres web ring 150x75 prev/next; 468x60 LinkExchange banner plus 468x16 logo; 71x69 award GIF; 32x32 bullet icons; "Last updated: February 6, 1999"; "Free Home Pages at GeoCities" |
| **LiveJournal "Boxer" style, 9 Jun 2004** `period/lj-whitaker-2004-1024.png`, `-full.png` (5840 px tall) | Fixed 800px, left aligned; blank to the right at 1024 | Table per entry: header row 800 wide, date cell right-aligned, body cell, icon row 20x21 | Page `#FFFFFF`; olive title block; entry `#E5E5E5`, date bar `#666666`, white 11px sans text; link `#0000FF`/vlink `#0000FF` default | Userpic 100x75 centred in a half-width cell; "Current Music:" bold label line under the entry, Leave-a-comment / Memory icons 20x21; nav tabs are 110px grey blocks. No mood icon in this capture |
| **UBB Classic forum index (UBBCentral), 16 Dec 2001** `period/ubb-central-2001-1024.png` | Fluid 100% (tables `width=100%`) | 4 table types: 1px-spaced outer, cellpadding 4 inner; 3 levels deep | Body `#FFFFFF`, link and vlink `#000080`, alink `#800000`; header band `#336699`; cell fills `#EFEFEF` / `#E5E5E5` / `#EBD6AD`; Verdana (`<font face="Verdana, Arial">`) `size=1` (10px) for 53 runs, `size=2` for 26 | Row layout: Forum / Topics / Posts / Last Post / Moderators; "Registered Members: 22368"; 144x16 banner. A thread page was not obtainable |
| **MySpace profile (Tom), 11 Mar 2006** (HTML only; screenshot not captured) | Fixed 800px table, centred; content 435px | 10 tables, `cellspacing 0`, bordered inner table `border=1 bordercolor=FFFFFF` | Body `#E5E5E5`, link/vlink `#4E607B`; header table `#003399`; panel fills `#D5E8FB` and `#B1D0F0`, borders `#6699CC`; Verdana/Geneva 10px | Phrases: "Tom's Friend Space", "View All of Tom's Friends", "Last Login:", "View All Blog Entries", "Contacting" |
| **VH1.com, 18 Oct 2000** (HTML only; screenshot not captured; see `references/pinterest/36-vh1-homepage-2000.png`) | Fixed 761px (nested 759 and 189px columns) | 46 tables; 3 columns of 189; nav strip of 25px GIFs (74, 82, 78, 70, 78, 46, 59, 75, 90 wide) with `imgFlip` mouse-over | Body white, nav bar `#000000`, cells `#CCCCCC`; Verdana `size=1`; external stylesheets `/hp.css`, `/nav/style.css` | 5 `window.open` calls, chat launch script, 2 `<embed>`, VBScript block |
| **nin.com, 29 Feb 2000** (HTML only) | 100% x 100% table centring a Flash movie 550x400 on `#000000`; `<OBJECT>`+`<EMBED>` | Not a sliced layout, so item 8 is not met | | Title "nine inch nails" |

Reference images (proportions of image): Pepsi World 1248x750: What's New bar in the top 15% centred (x 20-80%); left window x 0-22% / y 12-62%, centre screen x 22-75%, right window x 75-96%; Enter bar y 58-77% starting at x 3%; caption overlay y 80-92%; rest is green mesh. Godzilla 624x722: logo y 2-10% centred; console x 3-86% / y 13-60% (screen takes about 85% of its width, scanner grid at 45-72% across, H.E.A.T. strip at the right 8%); green bold text y 62-70%; two 90x60 studio logos at 40-53% across, y 75-82%; footer text 8px centred to 50% across. `01-convention-site-2002.png` 1502x1376: banner y 0-19%, tab row 19-23% (10 tabs 150px each), left 280px grey column x 1-19% with black title bars, centre text x 23-77% at about 20px, right column x 81-99%. `04-grey-y2k-personal-site.jpg`: three columns about 17% / 52% / 18%, 1-px dotted frames, monospace text, buttons 200x40 in a stack. `36-vh1-homepage-2000.png` 830x910: banner 0-7%, nav 12-16%, three columns at x 1-25%, 25-67%, 67-98%; four-column row at y 52-72%.

## Details that make a page read as real, 1997 to 2006

1. A tiled background on a bare `<BODY BACKGROUND>` with unreadable default-blue links (ChattyDeb, `0000FF` on black).
2. `lowsrc=` on every image (ChattyDeb).
3. `<FONT SIZE=+3>` link headings next to `+0` blurbs (Lost Boys).
4. A 468px-wide strip at the top: GeoGuide bar and a 468x60 banner with a 468x16 logo under it (Lost Boys).
5. "You are Visitor Number" followed by a 100x20 counter image (Lost Boys).
6. "Sign My Guestbook" / "View My Guestbook" with the 88x31 Lpage button (Lost Boys).
7. A 150x75 prev/next web ring row (Lost Boys).
8. A 528x29 or 581x24 divider GIF in place of `<HR>` (ChattyDeb, Lost Boys).
9. A 10x10 hidden `<EMBED>` MIDI that autostarts (ChattyDeb).
10. Preformatted body copy in monospace with hand-typed line breaks (ChattyDeb).
11. "Last updated: February 6, 1999" (Lost Boys).
12. Whole interface as sliced GIFs in `<NOBR>` rows, no tables (Pepsi World); a plugin-detect gate and a "click here if you have Shockwave" fallback (Pepsi, Godzilla).
13. Footer at 9px `font size=-3`: "©1998 Columbia TriStar Interactive. All Rights Reserved." (Godzilla).
14. Verdana 10px for everything on a forum, `#336699` header, `#EFEFEF`/`#E5E5E5` alternating cells (UBB).
15. "Current Music:" in bold, with userpic and 20x21 icon row (LiveJournal).

## Details of the three scholar pages worth keeping

- Nick Yee: 11px Verdana, 455px column of about 38 characters, bold links in one green with no visited colour change, hover blue underline; three short sub-heads with three bullets each; a 238px side menu.
- Chalmers: 15px / 1.65 line height, orange `#F26800` links, no underline, lowercase site name 35px bold, 7 top menu items in 17px, current item orange, 1040px box on a photographic ground, 30px inner padding.
- Kip Thorne: 10pt Arial navy `#191970`; menu is a 191px image column; links black and underlined, visited gray; everything on a 90% table.

## What a faithful period blog has that a retro pastiche gets wrong

- It is made from slices and tables, with real width (629, 761, 800), not a modern fluid grid with a pixel font.
- Default blue and purple links stay, even where unreadable.
- Text is mostly Times, Verdana 10 to 11px or Courier. No custom web fonts, and no line-height tuning.
- Counters, guestbook links, 88x31 buttons, a web ring and "last updated" are real content near the foot.
- Backgrounds are small tiles with obvious seams.
- Pages are heavy and unbalanced: left aligned, with dead space on the right at 1024.
- Missing pieces show: alt text, broken images, a plugin gate.
- Dates and "Current Music" read as plain labelled lines, not styled badges.
