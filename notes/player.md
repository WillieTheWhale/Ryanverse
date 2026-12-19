# The machine's music player, Winamp and interface sounds

State on 19 December 2026. Everything here is served by the site itself; nothing is loaded from another host.

## What each file does

| File | What it is |
| --- | --- |
| `src/heaven/player/Player.astro` | The markup. `<Player />` is the bay player (two decks of 275 x 116: player, playlist). `<Player compact />` is the one-row player for the phone. With scripting off the bay is a playlist of links to the files. |
| `src/heaven/player/player.css` | The look. Every rule starts with `.rp-player`, so it cannot leak into the machine. |
| `src/heaven/player/plain.css` | The plain version (low road and scripting off). Its rules are written with `.PLAIN`; `Player.astro` turns that into `html.low-road` and, inside `@media (scripting: none)`, `html:root`. |
| `src/heaven/player/player.ts` | The player. Exports `initPlayer(root)`, and for Winamp `onDeck`, `handOver`, `follow`, `takeBack`, `isAway`. |
| `src/heaven/player/tracks.ts` | The eight tracks (title, artist, album, year, file, seconds, licence, source), `clock()` and `credit()`. |
| `src/heaven/player/winamp.ts` | Webamp, loaded only when asked for. Exports `launchWinamp()`, `closeWinamp()`, `winampStatus()`, `skins`. |
| `src/heaven/sounds.ts` | Interface sounds: `sound(name)`, `setSoundOn(boolean)`, `isSoundOn()`. |
| `src/heaven/sounds.json` | Which file each sound name plays, in two sets. `"set"` picks the set. |
| `public/heaven/audio/*.mp3` | The 8 tracks (26,945,650 bytes), byte for byte the gathered files. |
| `public/heaven/audio/ui/*.mp3` | The 27 sound files that `sounds.json` names (656,409 bytes). Nothing unmapped is shipped. |
| `public/heaven/skins/*.wsz` | Five Winamp skins (204,397 bytes), unmodified. |
| `src/devpages/player.astro` | Test page at `/dev/player/`: bay, one-row player, Winamp keys, a key per sound, form fields. Flags: `?only=bay|compact|sounds`, `?s=<scale>`, `?lr`. |
| `prototypes/player/tools/` | `check.mjs` (the checks), `shots.mjs` (the pictures), `weigh.mjs` (script sizes), `lib.mjs` (shared). |
| `prototypes/player/shots/` | 28 pictures. `prototypes/player/check-chromium.txt` is the output of the last full check. |

## How it is put together

**One audio element.** `player.ts` makes a single `<audio id="rp-audio" preload="none">` in `<body>` the first time `initPlayer` runs, and keeps it for the life of the page. Every player on the page (bay, one-row, the list on the music page) is a *view* of the same state, so they always agree, and music keeps playing when the screen's content is swapped.

**`initPlayer(root)`** binds one view. Call it for every `[data-player]` element, as often as you like: a root that is already bound is not bound twice, and a view whose root has left the document is dropped at the next repaint. `Machine.astro` and `machine.ts` already do this (`bindPlayers`), also after each screen swap. A view may be the bay (`data-player="bay"`), the one-row player, or any element that holds `a[data-i]` links (the music page's list): the links become buttons and the current one gets `aria-current`.

**State** is on each root as `data-state`: `stopped`, `loading`, `playing`, `paused`, `away` (Winamp has the tape). `machine.ts` watches it to show the phone's dock.

**Nothing starts by itself.** No source is set on the audio element until a key is pressed. Track, whole second and volume are kept in sessionStorage under `rp-player` as `{i,t,v}`; after a reload the deck shows that place, paused, and Play goes on from there.

**Keys.** All controls are real buttons or range inputs with names. Position: arrows 5 s, Page keys 30 s, Home and End. Volume: arrows 5 percent. A track that ends starts the next; after the last the deck stops and cues track 1.

**Announcements.** `document.dispatchEvent(new CustomEvent('rp:say', { detail: 'now playing: …' }))`, and the same text goes into a visually hidden `role="status"` region (`#rp-player-says`). Media Session metadata and handlers are set while the deck plays.

**Motion.** The tape line moves one character three times a second (CSS `steps()`), the disc turns once in 2.6 s, the loading mark blinks once a second. Under `prefers-reduced-motion` all three are off.

**Winamp.** `launchWinamp()` imports `webamp/lazy` (the bundle without Milkdrop and without the tag reader) on first call, renders it into `<body>` (outside the zoomed machine, z-index 95), with Dark Blue as its skin and all five in its Skins menu, and the same eight tracks. The deck hands over: it pauses, drops its source, shows "playing in Winamp", and Winamp takes the same track at the same second and volume. Once a second the deck follows Winamp's track. Closing Winamp (its own close button, the deck's Winamp key, `closeWinamp()`, or the window getting narrower than 860 px) gives the place back to the deck, which then waits for Play. Under 860 px `launchWinamp()` opens nothing, says why and resolves. It rejects only if the chunk cannot be loaded; `machine.ts` then goes to `/heaven/music/`.
Webamp's own global hotkeys are off. `winamp.ts` handles keys only when the focus is inside Winamp and not in a field: z x c v b (previous, play, pause, stop, next), arrows (volume, 5 s), r, s, Escape (focus back to the key that opened it). Typing anywhere else is untouched.
Winamp is placed next to an element with `data-winamp-here` if the page has one, else left of the bay, else in the middle.

**Sounds.** `sound('nav')` and so on. Nothing is fetched, decoded or made before the visitor's first press or key. A file is fetched on first use and kept. At most three sounds start in any second; a fourth is dropped. On or off is in localStorage under `rp-sound` as `on` or `off` (what `sfx.ts` writes too). The player itself plays `tape-clunk` on its keys and `cd-spinup` on the first play.

## How to add a track

1. Put the MP3 in `public/heaven/audio/`.
2. Add an entry to `tracks` in `src/heaven/player/tracks.ts`. `seconds` is the length in whole seconds, rounded down (`ffprobe -v error -show_entries format=duration -of csv=p=0 file.mp3`); Winamp shows the same figure. Set `changed` if the recording was cut.
3. Append one line to `assets/shipped.jsonl` (`file, use, source, author, license, original`); the credits page reads it.
4. Nothing else: the bay, the one-row player, the music page, Winamp, the track count and the total time all read `tracks`. The bay shows eight rows (seven on the smallest machine) and scrolls for more.
5. `prototypes/player/tools/check.mjs` expects eight tracks (it stops at line 24 otherwise) and uses tracks 6 to 8 for the end of the tape: change those numbers with the list.

Check the licence first. A recording under a no-derivatives licence must be shipped whole.

## How to change a sound, or the whole set

`src/heaven/sounds.json`: each name has a `"period"` and a `"free"` clip. A clip is a file name in `public/heaven/audio/ui/`, or `{ file, at, for, fade, gain }` to play part of it. `"set": "free"` switches every name to the openly licensed stand-ins; the 13 Microsoft and AOL files can then be deleted from `public/heaven/audio/ui/` and from the ledger. `"volume"` is the level of all of them.

A skin is added by putting the `.wsz` in `public/heaven/skins/` and adding it to `skins` in `winamp.ts`; the first entry is the one Winamp opens with.

## Licences (the ledger has one line per file)

- **Music.** All eight are Creative Commons and allow a personal, non-commercial site with the artist named. Three are NC-ND (Aereal, Aleksi Eeben, Nullsleep): they are shipped whole. Two were shortened to 4:00 with a fade when gathered (The Ghost Between The Strings, Seetyca & Thom Yeesland; CC BY 3.0 US, which allows it if said). No track was left out.
- **Period sounds.** 9 are Windows 98 and Windows XP system sounds and 4 are AOL Instant Messenger sounds. They belong to Microsoft and AOL and carry no licence. The free set exists so they can be dropped with one word.
- **Free sounds.** From Freesound: two CC BY 4.0 (sandyrb, DANMITCH3LL; credited), the rest CC0.
- **Skins.** None states a licence. Authors as their readme files give them. MatriX asks "Please do not rip it"; Mac OS X Aqua says it "may be copied freely as long as no changes are made" (none were made). XPAMP and Aqua copy looks that are Microsoft's and Apple's. A sixth skin, Sony 2000 SE, was taken out after this was written: the readme inside it holds its author's old bank details, and it shows the SONY name three times.
- **Webamp** 2.3.1 is MIT (already on the credits page).

## Which skin, and why

Dark Blue. Seen over the real machine at 1440 x 900 next to Sony 2000 SE and MatriX: it uses the machine's two blues and its outline drawing, and stays readable at its fixed 275 px over both the black screen and the blue wing. Sony 2000 SE has chrome like the bezels but is a trademark three times over; MatriX is hard to read.

## What was tested

`node prototypes/player/tools/check.mjs`, Chromium (headless, muted), against the dev server, after the last change: **11 of 11 passed; 272 requests, all to 127.0.0.1:4321, none to another host.**

1. Nothing before a press: 4 s idle, audio paused with no source, 0 calls to `play()`, 0 AudioContexts, 0 audio, sound, skin or Webamp requests.
2. Keyboard: Play, Pause, Next, Stop by Enter or Space; position 0.31 to 16.02 s with three ArrowRight; volume 0.8 to 0.7 to 0.75; playlist rows and the one-row player.
3. Next track by itself 5.3 s after seeking to 5 s before the end; after the last track: stopped, track 1 cued.
4. Reload at 42.77 s of track 3, volume 0.5: afterwards paused, no source, 0 calls, 0 audio requests, display 00:42; Play goes on from 42.01 s. Reload while playing: nothing starts.
5. Winamp: sounding 167 ms after the key (warm cache), took over at 21.2 s where the deck was at 21.17 s; 3 windows, 8 tracks; only the Dark Blue skin fetched; typing in an input, a textarea and an editable block untouched; its keys work with the focus inside; dragging works; closing hands back at 8.5 s, paused; reload while it played: nothing starts.
6. Under 860 px: 0 Webamp requests, 0 windows; narrowing an open Winamp to 800 px closes it.
7. Six skins in the menu, six files fetched from `/heaven/skins/`, six different looks, no parse error. (Run before Sony 2000 SE was taken out; there are five now, and `check.mjs` still expects six.)
8. Sounds: 15 names, 27 files mapped and 27 shipped; 15 presses 450 ms apart give 15 sounds from 1 AudioContext; 12 presses in a burst give 3; off stays off over a reload.
9. Reduced motion: tape, disc and loading mark have no animation; with motion the tape makes 3.00 steps a second.
10. Names and states: 16 controls in the bay, 2 in the one-row player (48 x 48 px), none without a name.
11. Scripting off: 8 links, no keys; 8 of 8 files answer 200 as audio/mpeg.

`tsc --noEmit -p .`: 0 errors. Sizes (esbuild, minified, gzip): player 4,463 bytes; sounds 1,489; Winamp's own code 2,841; the Webamp bundle 193,387 (573,794 raw).

Also tried on the real pages earlier the same day: the bay in the machine at 1440 x 900 and 1024 x 640, the dock at 390 x 844, the music page's list, music going on across a screen swap, the low road, Winamp beside the bay. The pictures in `prototypes/player/shots/` were looked at.

## What was not tested

- **Nobody has heard any of it.** All runs were muted. A person should listen for: the disc spin-up under the first seconds of music (`cd-spinup`, gain 0.5); the cut points of the sliced free sounds (`hw-cd-tray-open` from 2.16 s, `hw-cassette-press` from 0.7 s, `hw-mouse-click-single` from 0.37 s, `hw-key-mechanical` from 0.09 s); whether `desk-minimize` (0.05 s) is audible at all; the loudness of the two sets against each other and against the music (`"volume": 0.6`); the seam when Winamp takes over in the middle of a track and when the deck takes it back; and loudness from track to track (they are not levelled).
- Safari and Firefox were not run, nor a real phone or a screen reader (names, roles and states were read from the accessibility tree only). If a browser refuses to let Winamp start right after the hand-over, the deck says "winamp: press play in winamp."; that path was not seen happening.
- `@media (scripting: none)` needs Chrome 120, Safari 17 or Firefox 113. The skins are unzipped with the browser's `DecompressionStream`; no browser without it was tried.

## Things to know

- The dev server reloads open pages whenever any file in the repo is written. The tools block the reload socket; still, do not edit while a check runs.
- A headless Chromium registers with the Mac's media keys and can be paused from outside. `lib.mjs` switches that off, and `check.mjs` repeats a check whose diary shows an outside pause.
- The site has no Content-Security-Policy. One would have to allow `blob:` and `data:` images and inline styles for Webamp.
- Webamp's context menu has a "Webamp…" entry that links to webamp.org. It is an ordinary link; nothing is loaded from there.
- Seen on the lead's side, not changed: the plain version is 448 px wide on a phone because of `footer.console .con-a .s`; the console line cuts the long "winamp: open. keys while it has the focus: …" message; two 404s at load on `/heaven/` that are not the player's.
