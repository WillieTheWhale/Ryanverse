# Machine frame prototype (`/heaven`)

Open `http://127.0.0.1:4500/prototypes/machine/index-polish.html` (the static server on port 4500 serves the
repo root). Plain HTML, CSS and JS: no build step, no external requests. All content is placeholder ("Demo post").

Query flags, for screenshots: `?lr` low road on, `?win` sample window open, `?menu` handheld menu open.

## 19 December 2026: no LR key

The machine had a round blue key marked LR ("low road") between the status line and EXIT, which switched the
page to its plain version. The owner asked for it to be removed. It is gone from the model (`machine.py`: the
key and its LOW ROAD legend; the status display now runs up to 16 px before EXIT), from `slice.py`, from both
pages here and from `machine.js`. The plain version itself stays, for browsers with scripting off and behind
`?lr`. The rest of this page was written while the key existed; its rows have been taken out of the tables.

## Frozen files and `polish.css`

`index.html`, `machine.css`, `handheld.css` and `machine.js` are frozen (they are being ported) and were not
touched by the polish pass. Neither was any number in `layout.json` or `hh-layout.json`: both files are
byte-identical to the ones from before the pass, so every new image has the size and place of the old one.

The pass lives in three places: the images in `img/`, the generated `frame.css`, and one new hand-written
file, `polish.css`. `index.html` does not link it. `index-polish.html` is `index.html` plus this one line
(`shots.mjs` writes it each time it runs):

```html
<link rel="stylesheet" href="polish.css">   <!-- after frame.css, machine.css and handheld.css -->
```

**The port needs that line.** The key caps are silver now, and without `polish.css` their labels are still
white: 2.0 : 1. `polish.css` holds the label colours, the scrolling in small windows, the lamp of a
handheld key under the mouse or the keyboard focus, and one fix for the low road.

For the port (`src/heaven/frame/`, which held the old `frame.css`, the old 28 images and an empty
`polish.css` when this was written), three things drop in together: `frame.css`, `polish.css` and
`img/*.webp`. There are 32 images now (34 while there was an LR key); the new names from the pass are
`nav_down`, `enter_down`, `exit_down`, `hh-keys_lit` and `hh-keys_down`, and the new `frame.css` asks for them.

Every machine rule in `polish.css` is written `:where(html:not(.low-road)) ...`, so it weighs no more than
the rule of `machine.css` or `handheld.css` it replaces and wins only by coming later. A low-road rule that
starts with `html.low-road`, or with `html:not(.js)` for scripting off, beats it wherever it is loaded.
This was tested with the port's `lowroad.css` laid over this page with scripting off, before and after the
style sheets: the section links stay acid green and white. (A first version of `polish.css`, with the
heavier `html:not(.low-road)`, turned them dark on black when the low-road style came first.)

## How the frame is built

The machine is modelled as a height field with numpy (`hf.py`, `parts.py`, `machine.py`, `handheld.py`),
turned into a mesh and rendered by Blender Cycles with an orthographic camera looking straight down
(`render.py`). Because of that camera, 1 layout px of the model is exactly 2 px of the render, and a
rectangle in the model is the same rectangle in the page.

Three passes are rendered and mixed afterwards (`post_lib.py`, `slice.py`), so lamp states and the amount of
silver are changed without rendering again:

- `light`: key light and studio environment, every lamp off.
- `ring`: the machine lit only by a ring of light around the zenith (9 to 50 degrees from straight up).
- `emit`: the lamps alone, with the light they throw on the parts around them.

Each machine is rendered twice: as it stands, and with every key held down (`--pressed`).
Everything lives in `assets/source/back/machine/`; full-size results are in `render/` there.

## The coordinates files

- `layout.json` (written by `machine.py`): the master is 1312 x 788 layout px. It lists the cut lines and the
  rectangle of every screen and control (screen glass, six nav keys, counter, bay, connection display,
  nameplate, URGENT, ENTER, status line, EXIT, four 88 x 31 trays).
- `hh-layout.json` (written by `handheld.py`): the same for the phone device (390 px wide).
- `frame.css` is **generated** from those two files by `slice.py`. It holds the slice backgrounds, the grid
  tracks, the position of every live element and the lit and pressed sprites. Do not edit it; hand-written
  styles are in `machine.css`, `handheld.css` and `polish.css`.

## How it is cut, and what stretches

```
left wing 192     centre (1fr)                         right wing 340
A   120 fixed     hood 88:   ramp 1fr | crest 420 | ramp 1fr      A   120 fixed
R1  1fr STRETCH   screen:    silver bezel as a 9-slice            R1  1fr STRETCH
M   268 fixed                (border-image, corners 44 x 30)      M   268 fixed
R2  1fr STRETCH   console A 79: ENTER 146 | status 1fr | 176      R2  1fr STRETCH
B   120 fixed     console B 57: ramp 1fr | trays 400 | ramp 1fr   B   120 fixed
```

- Fixed pieces hold everything with character: corners, nav keys, counter, player bay, nameplate, keys.
- Stretch pieces hold only things that are uniform along the stretch (cable troughs, grooves, bezel bars,
  the status window) or S-curves of the outline that start and end flat. Wing and centre meet in a groove.
- Each slice carries 1 px of its neighbour on the right and bottom and is drawn that much larger, so a
  rounding gap at a fractional zoom shows the right pixels.
- On top of the stretch, `machine.js` zooms the whole frame (CSS `zoom`, 0.72 to 1.5). The frame is never
  smaller than 1180 x 700 layout px and never larger than 1380 x 960; past that it floats on the grid.
  The post text follows the zoom but never goes below 12 px, and the column is capped at 35 em. When the
  screen is wider than 56 em an index pane appears beside the column instead of empty glass.
- Under 860 px wide the page is the handheld: three bands (top fixed, middle stretched, keypad fixed),
  zoomed to the phone's width. It is its own render, not the cockpit shrunk.

## Silver

The camera looks straight down, so flat brushed metal mirrored the dark ceiling of the lighting set-up and
read as gunmetal. The `ring` pass is the fix. It is added to the `light` pass **on metal pixels only**
(weighted by the model's metal channel), with a gain of 0.95 (`RING` in `slice.py`). A first try with the
ring in the environment itself also greyed the blue body (saturation 0.73 to 0.65 on the wing), which is
why it became a separate pass. Three things changed in the model too: the grilles are perforated silver
plate instead of black, the handheld body is satin silver metal instead of grey paint, and the brush
streaks are fainter (0.18 instead of 0.30; 0.16 on the handheld).

Mean colour of the same patch before and after, from `render/machine@2x.png` and `render/handheld@2x.png`:

| patch | before | after |
|---|---|---|
| screen glass (both devices) | `#0b0e11` | `#0b0e11` |
| blue: wing, hood, console | `#2a459d` `#213991` `#1c3594` | `#29459d` `#213991` `#1c3594` |
| blue keypad of the handheld | `#2346ab` | `#2046ab` |
| bezel, top bar / left bar | `#74787e` / `#62666d` | `#bec3cb` / `#b3b9c2` |
| section key caps | `#595d67` | `#adb4c0` |
| speaker grille | `#17191e` | `#878e99` |
| handheld body, top / bottom | `#b0b3c3` / `#b8bbcc` | `#ced3dc` / `#d4d9e2` |
| handheld bezel / key caps | `#51555c` / `#545862` | `#abb1b9` / `#a3aab7` |

## Lamps and pressed keys

The lenses are dark glass now, and the base picture has every control lamp idle. Luminance at the centre of
a lamp, idle and lit (1 = white):

| lamp | before: idle, lit | after: idle, lit |
|---|---|---|
| section key jewel | 0.145, 0.282 | 0.042, 0.266 |
| ENTER | 0.188, 0.272 | 0.039, 0.253 |
| EXIT | 0.196, 0.262 | 0.067, 0.247 |

EXIT idles a little brighter than the rest on purpose (it is the way out). The factors are `IDLE` and `LIT`
at the top of `slice.py`.

Sprites, all rendered: a lit sprite is the control with only its own lamp on; a pressed sprite (`_down`) is
the control held down with its lamp on. Both fade to transparent at the edge of their box.

| file | what |
|---|---|
| `nav_lit`, `nav_down` | the six section keys (lit on hover, keyboard focus and for the current section) |
| `enter_lit`, `enter_down`, `exit_lit`, `exit_down` | ENTER, EXIT |
| `pills_lit` | the four pill lights of the hood |
| `hh-keys_lit`, `hh-keys_down` | the six handheld keys (they replace the CSS glow) |

`frame.css` gives each control both sprites as two background layers, the pressed one loaded but drawn at
size 0, and swaps them on `:active`. The 1 px label shift of the frozen style sheets is kept. The handheld
keys light for the current section and while held, as before; `polish.css` adds keyboard focus, and hover
on devices that have one (a narrow desktop window).

## Labels

White on a silver cap would be 2.0 : 1, so `polish.css` prints the key legends in dark ink (`#0b0e14`) in
every state; the lamp shows the current section, not the colour of the label. ENTER and EXIT are white
while idle and dark red ink (`#2a0200`) while lit or held. `slice.py` measures each label colour against
the pixels under the text and prints the table (mean, and the worst 5 % of those pixels):

| label | idle | lit | held down |
|---|---|---|---|
| six section keys, ink | 8.2 to 9.6 (worst 6.3) | the same | the same |
| ENTER | white 10.5 (9.7) | ink 6.6 (5.6) | ink 6.6 (5.6) |
| EXIT | white 8.1 (7.1) | ink 6.0 (5.3) | ink 6.0 (5.3) |
| handheld keys, ink | 8.6 to 9.1 (worst 7.2) | the same | the same |
| handheld EXIT | white 8.1 (7.0) | ink 6.0 (5.1) | ink 6.0 (5.1) |

Below a zoom of about 0.86 the label type grows in layout px to stay 8 px on screen, and GUEST BOOK ran 7 to
10 px past the end of its cap (it already did before the pass, in white on the dark well). `polish.css`
tightens the tracking as the zoom falls; at the floor it fits with 0.6 px to spare.

## Small windows

An earlier version of this file said that a desktop window smaller than 850 x 504 crops the frame. That was
never measured and it was wrong. Measured on the frozen page:

- 900 x 520 is above the zoom floor (zoom 0.743): the whole frame fits, EXIT included. `shots/machine-900x520.png`.
- Below the floor the frame did not crop, it squeezed its stretch zones: at 900 x 400 the screen was 205 px
  tall and everything was still inside the window. Only under about 366 px of height was the bottom cut off.
- The handheld in a short window (a phone held sideways, 844 x 390) squeezed its screen to 32 px.

`polish.css` now gives the frame a minimum height (600 layout px for the desktop frame, 520 for the
handheld) and lets the page scroll down to the console instead: `shots/machine-900x400.png` and
`machine-900x400-bottom.png`, `shots/handheld-844x390.png` and `handheld-844x390-bottom.png`. Every control
can be reached. Between 860 and 879 px of width the desktop frame still squeezes as before (with a classic
scrollbar the script and the media queries would disagree about the width there).

## Measured (by `shots.mjs`, on `index-polish.html`)

| window | zoom | frame px | screen px | text px | characters per full line |
|---|---|---|---|---|---|
| 1024 x 768 | 0.87 | 1024 x 767 | 522 x 533 | 12 | 60 to 74, median 67 |
| 1440 x 900 | 1.20 | 1418 x 877 | 723 x 553 | 14.4 | 60 to 74, median 67 |
| 2560 x 1440 | 1.50 | 2070 x 1404 | 1203 x 999 | 18 | 60 to 74, median 67 |
| 900 x 520 | 0.74 | 899 x 520 | 470 x 319 | 12 | 60 to 74, median 67 |
| 900 x 400 (page scrolls 32 px) | 0.72 | 900 x 432 | 484 x 238 | 12 | 60 to 74, median 67 |
| 390 x 844 (handheld) | 1.00 | 390 x 844 | 338 x 544 | 14 | 34 to 46, median 40 |
| 844 x 390 (handheld, page scrolls) | 1.30 | 507 x 676 | 439 x 286 | 14 | 47 to 58, median 54 |

No page scrollbars and no cropped control at the sizes without a note, nor at 1280 x 720, 1920 x 1080,
3440 x 1440, 1440 x 600, 360 x 740 and 430 x 932 (also in `shots/`). Handheld keys are 114 x 48 layout px
(44 px tall on a 360 px phone). Checked in Chromium and, by eye, in WebKit (a section key, EXIT and a
handheld key held down, 900 x 400 scrolled, 390 x 844). Not checked in Firefox or on a real phone.

Weight. All frame images in `img/`: **34 WebP files, 298.9 kB (291.9 KiB)** (32 files and 291.6 kB
since the LR key was removed; the figures after this one were not measured again); before the pass 28 files,
248.5 kB. Over the wire, without compression: a laptop downloads 36 files, 292 kB in all, of which the frame
is 29 WebP files, 218 kB (before: 31 files, 272 kB; frame 203 kB). A phone downloads 12 files, 156 kB (the
device is 5 WebP files, 81 kB; before: 3 files, 46 kB, the rest is its two key sprites) and none of the
desktop slices. Nothing is requested from another host.

Before and after pictures of the pass are in `shots/compare/`.

## Grain: tried, not kept

Two overlays were tried on the frame only (slices and bezel; not the glass, not the text), at 1180 x 700,
where the zoom is exactly 1: a random luminance grain of 3 %, and a 4 x 4 ordered dither of 10 % that stays
on the screen's pixel grid at any zoom. Neither looks better beside the two reference screenshots, so
neither is in the page. Both references are smooth and soft (a low-resolution video capture, and flat
shaded vector art): what dates them is softness and few colours, not grain. On the frame the grain is
close to invisible at 1:1 and, when made strong enough to see, turns the brushed silver sandy; the dither
shows as a faint weave on the blue.

- `shots/compare/5-grain-before.png`, `5-grain-after-grain.png`, `5-grain-after-dither.png`: the same crop, 1:1.
- `shots/compare/5-grain-beside-references.png`: those three under 1:1 crops of the two references.
- `assets/source/back/machine/grain_trial.py` writes both overlays as CSS files, to look at them again
  (`shots.mjs --css`). Baking grain into the WebP files was not tried: noise does not compress.

## What is left rough

- The ring of light is a look, not physics: it reaches metal pixels only, so the blue gloss and the glass do
  not reflect it.
- The lit sprite of a section key or handheld key covers the jewel and fades out along the cap, so the far
  end of the cap does not pick up the glow (it keeps the sprite sheets small).
- Pressed handheld keys on an iPhone: Safari has long shown `:active` only when the page listens for touches,
  and `machine.js` (frozen) does not. If the keys do not go down on a real phone, one line in the port fixes
  it: `document.addEventListener('touchstart', () => {}, { passive: true })`. Not tested on a real phone.
- The player, playlist and 88 x 31 buttons are CSS stand-ins. The bay is 275 x 232.
- The small printed labels on the frame (VISITORS, CONNECTION) are about 5 px at 1024 wide: decoration only.
- The styled scrollbar is Chromium and Safari only; Firefox gets its thin standard one. Firefox was not tested
  (CSS `zoom` needs Firefox 126 or newer).
- Low road is a class on `<html>` and is not remembered between visits. The grid does not react to touch.
- Found in the frozen CSS and fixed in `polish.css` for `html.low-road`: on the low road, pointing at EXIT
  drew its lamp sprite over the section links at the top of the page. A low road switched on another way
  needs the same rule under its own selector; in the port's `lowroad.css` that is part of one line,
  `.LR :is(.key,.exit)::before{content:none}`.

## How to re-render

```sh
source scripts/env.sh                      # from the repo root: Node 24 and $BLENDER
cd assets/source/back/machine
python3 -I machine.py  heavy/m.npz   --ss 2 --json layout.json       # 4 s: model + coordinates
python3 -I machine.py  heavy/mp.npz  --ss 2 --pressed                # 3 s: the same, every key held down
"$BLENDER" -b --python render.py -- heavy/m.npz   heavy/m   --scale 2 --samples 128    # 36 s: three passes
"$BLENDER" -b --python render.py -- heavy/mp.npz  heavy/mp  --scale 2 --samples 128    # 46 s
python3 -I handheld.py heavy/hh.npz  --ss 2 --json hh-layout.json    # 1 s
python3 -I handheld.py heavy/hhp.npz --ss 2 --pressed                # under 1 s
"$BLENDER" -b --python render.py -- heavy/hh.npz  heavy/hh  --scale 2 --samples 128    # 8 s
"$BLENDER" -b --python render.py -- heavy/hhp.npz heavy/hhp --scale 2 --samples 128    # 6 s
python3 -I slice.py                        # 53 s: writes render/*, ../../../../prototypes/machine/img/*.webp,
                                           #       frame.css, copies of both layout files, the contrast table
```

These nine commands were run in this order from an empty `heavy/` (Apple M4 Max, Blender 5.2.1; 157 s in
all) to make the shipped images, and gave the 34 files and 298.9 kB above. (When the LR key was removed,
only the two cockpit models, their two renders and `slice.py` were run again: 120 s, 32 files, 291.6 kB. The
other cockpit slices came out within render noise of the old ones, not byte-identical.) The two layout files came out
byte-identical to the ones from before the pass, and a second run of `slice.py` gave byte-identical images.
`heavy/` is git-ignored and holds about 530 MB after a full run. It keeps the render passes (`*_light.npy`,
`*_ring.npy`, `*_emit.npy`, `*_metal.npy`), so `slice.py` can be run again on its own. Without the pressed
passes it leaves out the `_down` sprites and their rules; without the handheld passes, the handheld.
`slice.py` writes the new images to `heavy/slices/` and moves them into `img/` at the end, so the page is
never left with half a set.

Screenshots: `node prototypes/machine/shots.mjs` (all 28, into `shots/`), or `node prototypes/machine/shots.mjs machine-1440x900`.
Any size: `node prototypes/machine/shots.mjs 900x520` (desktop) or `844x390m` (phone). `--plain` shoots the
frozen `index.html` without `polish.css`.

Michroma is under the SIL Open Font License 1.1 (`assets/source/back/machine/fonts/Michroma-LICENSE.txt`).
