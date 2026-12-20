# Assets

Every file on the site that was not written for it, with where it came from and its licence. This file is made by
`node scripts/assets-md.mjs` from the logs in `assets/` (`shipped*.jsonl`); edit the logs, not this file.
The site is a personal, non-commercial project. 241 entries.

**105 entries have no open licence** (period artwork and sounds whose owners never stated one, or that are proprietary). They are marked in the Licence column and listed in QUESTIONS.md, with a one-step way to swap or remove them.

The originals of downloaded files are kept in `assets/source/` (not served).

## Front: photographs on the pages (stand-ins until Ryan supplies his own)

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/images/pages/research/picture/image.jpg` | stand-in picture for the research page | <https://unsplash.com/photos/uY1Z-UBd1h4> | Hakan Nural | Unsplash License |
| `public/images/pages/medicine/picture/image.jpg` | stand-in picture for the medicine page | <https://commons.wikimedia.org/wiki/File%3ANorthcarolinach.jpeg> | William Yeung | CC BY 2.0 |
| `public/images/pages/advocacy/picture/image.jpg` | stand-in picture for the advocacy page | <https://commons.wikimedia.org/wiki/File%3AMJK49493_Old_Well_%28Chapel_Hill%2C_North_Carolina%29.jpg> | Martin Kraft | CC BY-SA 4.0 |
| `public/images/pages/urc/picture/image.jpg` | stand-in picture for the urc page | <https://commons.wikimedia.org/wiki/File%3A2014-02-12_Wilson_Library_UNC-CH.jpg> | Bbfd | CC0 |
| `public/images/pages/writing/picture/image.jpg` | stand-in picture for the writing page | <https://unsplash.com/photos/Z5BQyc7aKTQ> | Unlimited Access | Unsplash License |
| `public/images/_small/pages/*/picture/*.webp` | smaller copies of the stand-in pictures on the front pages, made by scripts/images.mjs | the pictures in public/images/pages/, listed above with their sources | as the originals | as the originals |
| `public/images/home/headshot.jpg` | Ryan's portrait on the home page | Ryan's LinkedIn profile photo, <https://www.linkedin.com/in/ryan-parsaee-97822b252/> (saved from the photo viewer on 2026-12-19; cropped to 4:5) | not stated (Ryan's own profile photo) | not stated: Ryan's to approve or replace |

## Front: the forest

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/forest/data/fir_a.t*.pts, fir_b.t*.pts, fir_c.t*.pts` | the tall firs of the forest: points sampled from the model, reshaped and frosted by scripts/points/pack.py | <https://polyhaven.com/a/fir_tree_01> | Poly Haven | CC0 1.0 |
| `public/forest/data/yf_a.t*.pts, yf_b.t*.pts, yf_c.t*.pts` | the young firs: points sampled from the model | <https://polyhaven.com/a/fir_sapling_medium> | Poly Haven | CC0 1.0 |
| `public/forest/data/sap_a.t*.pts, sap_b.t*.pts, sap_c.t*.pts` | the fir saplings: points sampled from the model | <https://polyhaven.com/a/fir_sapling> | Poly Haven | CC0 1.0 |
| `public/forest/data/fern_a.t*.pts, fern_b.t*.pts` | the ferns: points sampled from the model | <https://polyhaven.com/a/fern_02> | Poly Haven | CC0 1.0 |
| `public/forest/data/grass_a.t*.pts, grass_b.t*.pts` | the grass: points sampled from the model | <https://polyhaven.com/a/grass_medium_01> | Poly Haven | CC0 1.0 |
| `public/forest/data/stump_a.t*.pts` | a tree stump: points sampled from the model | <https://polyhaven.com/a/tree_stump_01> | Poly Haven | CC0 1.0 |
| `public/forest/data/stump_b.t*.pts` | a tree stump: points sampled from the model | <https://polyhaven.com/a/tree_stump_02> | Poly Haven | CC0 1.0 |
| `public/forest/data/log_a.t*.pts` | the fallen trunk: points sampled from the model | <https://polyhaven.com/a/dead_tree_trunk> | Poly Haven | CC0 1.0 |
| `public/forest/data/rock_a.t*.pts, rock_b.t*.pts, rock_c.t*.pts` | the mossy rocks: points sampled from the model | <https://polyhaven.com/a/rock_moss_set_01> | Poly Haven | CC0 1.0 |
| `public/forest/data/root_a.t*.pts` | the roots: points sampled from the model | <https://polyhaven.com/a/pine_roots> | Poly Haven | CC0 1.0 |
| `public/forest/data/twig_a.t*.pts` | the dry branches: points sampled from the model | <https://polyhaven.com/a/dry_branches_medium_01> | Poly Haven | CC0 1.0 |
| `public/forest/data/ground.jpg` | the forest floor | <https://polyhaven.com/a/forrest_ground_03> | Poly Haven | CC0 1.0 |
| `public/forest/stills/*.webp, public/forest/card.jpg` | the still picture of the forest behind each page, and the picture shown when the site is shared | made for this site: photographed from the forest itself by scripts/stills.mjs; nothing downloaded | this project | none needed |
| `public/forest/data/find_angel.t0.pts, find_angel.t1.pts, find_angel.t2.pts` | the stone angel past the end of the Advocacy page: points sampled from the scan, coloured as weathered stone by scripts/points/finds.py | <https://graphics.stanford.edu/data/3Dscanrep/> (the model 'Lucy'); the 100,000-triangle copy was taken from <https://github.com/mrdoob/three.js/blob/r187/examples/models/ply/binary/Lucy100k.ply> | Stanford Computer Graphics Laboratory | Stanford 3D Scanning Repository terms, not an open licence: credit the Stanford Computer Graphics Laboratory; not for commercial use or a product for sale without their permission; Lucy is a Christian angel and is to be shown in good taste (not animated, morphed or shown breaking). The site shows her standing still. |
| `public/forest/data/find_pole.t0.pts, find_pole.t1.pts, find_pole.t2.pts` | the utility pole past the end of the URC@UNC page: points sampled from the model | <https://polyhaven.com/a/modular_electricity_poles> | Poly Haven | CC0 1.0 |
| `public/forest/data/find_tape.t0.pts, find_tape.t1.pts, find_tape.t2.pts` | the tape player past the end of the Writing page: points sampled from the model | <https://polyhaven.com/a/portable_cassette_player> | Poly Haven | CC0 1.0 |
| `public/forest/data/find_wings.t*.pts, find_star.t*.pts, find_disc.t*.pts` | the drawn wings and halo, the foil star and the compact disc | made for this site by scripts/points/finds.py; nothing downloaded | this project | none needed |
| `public/forest/data/forest.json` | where every tree, fern and find of the forest stands | made for this site by the scripts in scripts/points/; nothing downloaded | made for this site | the site's own |

## Blog: the machine frame and the walking star

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/star/star.webp, star.json` | the walking star on /heaven: its drawings on one sheet, and the list of where each drawing is | made for this site: drawn by prototypes/star/draw_star.py; nothing downloaded | made for this site | the site's own |

## Blog: music

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/audio/mystified-shifting-light.mp3` | music, track 1 of the machine's player: "Shifting Light" from Ghostly Radiance (2009); the whole recording, re-encoded as 128 kbps MP3 | <https://archive.org/details/ghostly_radiance> | mystified | CC BY 3.0 US (https://creativecommons.org/licenses/by/3.0/us/) |
| `public/heaven/audio/ghost-between-strings-back-to-the-cloud-factory.mp3` | music, track 2 of the machine's player: "Back To The Cloud Factory" from Ghostly Radiance (2009); changed: shortened to 4:00 with a fade, re-encoded as 128 kbps MP3 | <https://archive.org/details/ghostly_radiance> | The Ghost Between The Strings | CC BY 3.0 US (https://creativecommons.org/licenses/by/3.0/us/) |
| `public/heaven/audio/seetyca-yeesland-simplon.mp3` | music, track 3 of the machine's player: "Simplon" from Wallis E.P. (2008); changed: shortened to 4:00 with a fade, re-encoded as 128 kbps MP3 | <https://archive.org/details/Wallis> | Seetyca & Thom Yeesland | CC BY 3.0 US (https://creativecommons.org/licenses/by/3.0/us/) |
| `public/heaven/audio/epoq-lepidoptera.mp3` | music, track 4 of the machine's player: "Lepidoptera" from kahvi037 (year not stated); the whole recording, re-encoded as 128 kbps MP3 | <https://archive.org/details/kahvi037> | Epoq | CC BY 1.0 (https://creativecommons.org/licenses/by/1.0/) |
| `public/heaven/audio/aereal-connect.mp3` | music, track 5 of the machine's player: "Connect" from mtk049 (2001); the whole recording, unaltered but for re-encoding as 128 kbps MP3 | <https://archive.org/details/mtk049> | Aereal | CC BY-NC-ND 1.0 (https://creativecommons.org/licenses/by-nd-nc/1.0/): not for commercial use, not to be altered |
| `public/heaven/audio/aleksi-eeben-rocknroll-butterfly.mp3` | music, track 6 of the machine's player: "Rock'n'Roll Butterfly" from The White Box (2004); the whole recording, unaltered but for re-encoding as 128 kbps MP3 | <https://archive.org/details/mtk139-converted> | Aleksi Eeben | CC BY-NC-ND 3.0 (https://creativecommons.org/licenses/by-nc-nd/3.0/): not for commercial use, not to be altered |
| `public/heaven/audio/nullsleep-fluffy-nougat.mp3` | music, track 7 of the machine's player: "Fluffy Nougat" from Hello World (2001); the whole recording, unaltered but for re-encoding as 128 kbps MP3 | <https://archive.org/details/8bp017> | Nullsleep | CC BY-NC-ND 1.0 (https://creativecommons.org/licenses/by-nd-nc/1.0/): not for commercial use, not to be altered |
| `public/heaven/audio/lee-rosevere-stare-of-an-empty-house.mp3` | music, track 8 of the machine's player: "Stare Of An Empty House" from Play 2 (2007); the whole recording, re-encoded as 128 kbps MP3 | <https://archive.org/details/WM056> | Lee Rosevere | CC BY-NC-SA 2.5 (https://creativecommons.org/licenses/by-nc-sa/2.5/): not for commercial use |

## Blog: machine sounds

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/audio/ui/im-door-open.mp3` | machine sound "window-open" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/im_20191103> | AOL | none: this is the door-opening sound of AOL Instant Messenger. It belongs to AOL and carries no licence |
| `public/heaven/audio/ui/im-door-close.mp3` | machine sound "window-close" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/im_20191103> | AOL | none: this is the door-closing sound of AOL Instant Messenger. It belongs to AOL and carries no licence |
| `public/heaven/audio/ui/desk-error-stop.mp3` | machine sound "dialog-error" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Critical Stop. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-exclamation.mp3` | machine sound "dialog-warning" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Exclamation. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-question.mp3` | machine sound "dialog-question" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Question. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-asterisk.mp3` | machine sound "dialog-info" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Asterisk. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-menu-command.mp3` | machine sound "key-press" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Menu Command. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-maximize.mp3` | machine sound "nav" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Maximize. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/xp-hardware-insert.mp3` | machine sound "enter" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-xp-system-sounds-16-bit-44100-hz> | Microsoft | none: this is the Windows XP system sound Hardware Insert. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/im-goodbye.mp3` | machine sound "exit" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/im_20191103> | AOL | none: this is the sign-off sound of AOL Instant Messenger. It belongs to AOL and carries no licence |
| `public/heaven/audio/ui/desk-ding.mp3` | machine sound "star" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Ding. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/desk-minimize.mp3` | machine sound "counter-tick" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/windows-98-system-sounds> | Microsoft | none: this is the Windows 98 system sound Minimize. It belongs to Microsoft and carries no licence |
| `public/heaven/audio/ui/im-message.mp3` | machine sound "guestbook-sent" in the period set; levelled in loudness and re-encoded as MP3 | <https://archive.org/details/im_20191103> | AOL | none: this is the incoming-message sound of AOL Instant Messenger. It belongs to AOL and carries no licence |
| `public/heaven/audio/ui/hw-cd-tray-open.mp3` | machine sound "window-open" and "window-close" in the free set (the start and the end of it); levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/lartti/sounds/505383/> | lartti (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/toy-boink.mp3` | machine sound "dialog-error" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/Qvantor/sounds/882275/> | Qvantor (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/toy-typewriter-bell.mp3` | machine sound "dialog-warning" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/Mihacappy/sounds/868291/> | Mihacappy (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/toy-xylophone-sweep.mp3` | machine sound "dialog-question" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/DANMITCH3LL/sounds/232009/> | DANMITCH3LL (Freesound) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); changed: levelled in loudness and re-encoded as MP3 |
| `public/heaven/audio/ui/toy-chime-shine.mp3` | machine sound "dialog-info" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/Qvantor/sounds/879797/> | Qvantor (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-key-tactile.mp3` | machine sound "key-press" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/StavSounds/sounds/766640/> | StavSounds (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-key-mechanical.mp3` | machine sound "nav" in the free set (0.14 s of it); levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/bigmonmulgrew/sounds/378085/> | bigmonmulgrew (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-cassette-press.mp3` | machine sound "enter" in the free set (0.3 s of it); levelled in loudness and re-encoded as MP3, cut to its first 2 s | <https://freesound.org/people/220bluebulb/sounds/572138/> | 220bluebulb (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-cd-tray-mac.mp3` | machine sound "exit" in the free set (its first 1.3 s); levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/sandyrb/sounds/106369/> | sandyrb (Freesound) | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); changed: levelled in loudness and re-encoded as MP3 |
| `public/heaven/audio/ui/toy-sparkle.mp3` | machine sound "star" in the free set; levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/LilMati/sounds/462095/> | LilMati (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-mouse-click-single.mp3` | machine sound "counter-tick" in the free set (0.16 s of it); levelled in loudness and re-encoded as MP3, cut to its first 0.6 s | <https://freesound.org/people/Pixeliota/sounds/678248/> | Pixeliota (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/toy-casio-loop.mp3` | machine sound "guestbook-sent" in the free set (its first 2 s); levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/8bitmyketison/sounds/700357/> | 8bitmyketison (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-cd-spinup.mp3` | machine sound "cd-spinup" in both sets: the disc starting when the player is first played (its first 2.6 s, quietly); levelled in loudness and re-encoded as MP3, cut to its first 4.5 s | <https://freesound.org/people/607freesound/sounds/550459/> | 607freesound (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |
| `public/heaven/audio/ui/hw-cassette-clunk.mp3` | machine sound "tape-clunk" in both sets: the keys of the player (its first 0.16 s); levelled in loudness and re-encoded as MP3 | <https://freesound.org/people/Joao_Janz/sounds/477685/> | Joao_Janz (Freesound) | CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/) |

## Blog: Winamp skins

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/skins/dark-blue-eyup.wsz` | Winamp skin "Dark Blue": the skin Winamp opens with | <https://archive.org/details/winampskin_Dark_Blue_Eyup> | Eyüp (2002) | not stated |
| `public/heaven/skins/matrix-v1.wsz` | Winamp skin "MatriX v1.0", offered in Winamp's skin menu | <https://archive.org/details/winampskin_MatriX_v1_0> | Christo Holtshausen (Nighthawk) | not stated; its readme asks: "Please do not rip it" |
| `public/heaven/skins/clean-grey.wsz` | Winamp skin "Simply Clean Grey", offered in Winamp's skin menu | <https://archive.org/details/winampskin_Simply_Clean_Grey> | brsly (signed with a mail address only) | not stated |
| `public/heaven/skins/xpamp-silver.wsz` | Winamp skin "XPAMP Silver", offered in Winamp's skin menu; repacked when it was gathered (a Windows thumbnail cache left out, the files moved to the top of the archive) | <https://archive.org/details/winampskin_XPAMP_SILVER_SKIN> | COLDEMON (2003) | not stated; the Windows XP look is Microsoft's |
| `public/heaven/skins/macosx-aqua.wsz` | Winamp skin "Mac OS X Aqua", offered in Winamp's skin menu | <https://archive.org/details/winampskin_Apple_MacOSX_Aqua> | Mikael Westerberg (2000) | not stated as a licence; its readme says: "This skin may be copied freely as long as no changes are made." and that Aqua is Apple's |

## Blog: old web GIFs

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/gifs/new.gif` | old web GIF "new" for posts | <https://web.archive.org/web/20090821214755/http://geocities.com/SunsetStrip/Backstage/2096/> | see source | not stated |
| `public/heaven/gifs/new.png` | still frame of the file above, shown when nothing may move | frame 16 of the same file | see the file above | see the file above |
| `public/heaven/gifs/new-burst.gif` | old web GIF "new-burst" for posts (frame delays lengthened 1.8 times so that it flashes under three times a second) | <https://web.archive.org/web/20091027091333/http://geocities.com/egypt_qween3000/web/1.html> | see source | not stated |
| `public/heaven/gifs/new-burst.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/updated.gif` | old web GIF "updated" for posts | <https://web.archive.org/web/20091027075228/http://geocities.com/MotorCity/Freeway/2255/> | see source | not stated |
| `public/heaven/gifs/updated.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/star-spin.gif` | old web GIF "star-spin" for posts | <https://web.archive.org/web/20090829203211/http://geocities.com/Hollywood/Trailer/4458/mypage19.html> | see source | not stated |
| `public/heaven/gifs/star-spin.png` | still frame of the file above, shown when nothing may move | frame 15 of the same file | see the file above | see the file above |
| `public/heaven/gifs/star-gold.gif` | old web GIF "star-gold" for posts | <https://web.archive.org/web/20090829183300/http://geocities.com/tp_directory/altontowers_on-ride.html> | see source | not stated |
| `public/heaven/gifs/star-gold.png` | still frame of the file above, shown when nothing may move | frame 14 of the same file | see the file above | see the file above |
| `public/heaven/gifs/star-red.gif` | old web GIF "star-red" for posts | <https://web.archive.org/web/20090830093355/http://geocities.com/youth4sa/sami.html> | see source | not stated |
| `public/heaven/gifs/star-red.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/star-rainbow.gif` | old web GIF "star-rainbow" for posts (frame delays lengthened 1.2 times so that it flashes under three times a second) | <https://web.archive.org/web/20091022161536/http://geocities.com/themyhrmaids/hugh/hugh7.html> | see source | not stated |
| `public/heaven/gifs/star-rainbow.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/stars-row.gif` | old web GIF "stars-row" for posts | <https://web.archive.org/web/20090803180255/http://geocities.com/Petsburgh/Park/6731/books.htm> | see source | not stated |
| `public/heaven/gifs/stars-row.png` | still frame of the file above, shown when nothing may move | frame 6 of the same file | see the file above | see the file above |
| `public/heaven/gifs/sparkle.gif` | old web GIF "sparkle" for posts | <https://web.archive.org/web/20091021092914/http://geocities.com/arosaryforyou/ourladyoffatima.html> | see source | not stated |
| `public/heaven/gifs/sparkle.png` | still frame of the file above, shown when nothing may move | frame 7 of the same file | see the file above | see the file above |
| `public/heaven/gifs/sparkle-purple.gif` | old web GIF "sparkle-purple" for posts | <https://web.archive.org/web/20091026173938/http://www.geocities.com/ninthnebula10/pmc9.htm?action=view&current=xmenunlimited6.jpg&refPage=20&imgAnch=imgAnch21> | see source | not stated |
| `public/heaven/gifs/sparkle-purple.png` | still frame of the file above, shown when nothing may move | frame 2 of the same file | see the file above | see the file above |
| `public/heaven/gifs/twinkle.gif` | old web GIF "twinkle" for posts | <https://web.archive.org/web/20091023064232/http://geocities.com/SouthBeach/Wharf/9362/> | see source | not stated |
| `public/heaven/gifs/twinkle.png` | still frame of the file above, shown when nothing may move | frame 3 of the same file | see the file above | see the file above |
| `public/heaven/gifs/flame.gif` | old web GIF "flame" for posts | <https://web.archive.org/web/20091022094920/http://geocities.com/lowrider_girl/emailcollection1.html> | see source | not stated |
| `public/heaven/gifs/flame.png` | still frame of the file above, shown when nothing may move | frame 31 of the same file | see the file above | see the file above |
| `public/heaven/gifs/under-construction.gif` | old web GIF "under-construction" for posts | <https://web.archive.org/web/20091024034714/http://geocities.com/SiliconValley/Lab/9783/altri-servizi.htm> | see source | not stated |
| `public/heaven/gifs/under-construction.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/construction-sign.gif` | old web GIF "construction-sign" for posts | <https://web.archive.org/web/20091027181452/http://geocities.com/jpdetroitusa/privacypolicy.html> | see source | not stated |
| `public/heaven/gifs/construction-sign.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/email.gif` | old web GIF "email" for posts | <https://web.archive.org/web/20091024071230/http://geocities.com/ecc_ain_shams/consultancy/roads.html> | see source | not stated |
| `public/heaven/gifs/email.png` | still frame of the file above, shown when nothing may move | frame 7 of the same file | see the file above | see the file above |
| `public/heaven/gifs/mailbox.gif` | old web GIF "mailbox" for posts | <https://web.archive.org/web/20090831060800/http://geocities.com/fzwbaseball/varsityscheduleandresults.html> | see source | not stated |
| `public/heaven/gifs/mailbox.png` | still frame of the file above, shown when nothing may move | frame 5 of the same file | see the file above | see the file above |
| `public/heaven/gifs/welcome.gif` | old web GIF "welcome" for posts | <https://web.archive.org/web/20090801005928/http://geocities.com/Heartland/Farm/6250/Image9.htm> | see source | not stated |
| `public/heaven/gifs/welcome.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/skull.gif` | old web GIF "skull" for posts | <https://web.archive.org/web/20090831190134/http://geocities.com/homer3142/scripts/forntheren.html> | see source | not stated |
| `public/heaven/gifs/skull.png` | still frame of the file above, shown when nothing may move | frame 18 of the same file | see the file above | see the file above |
| `public/heaven/gifs/skeleton.gif` | old web GIF "skeleton" for posts | <https://web.archive.org/web/20090808145659/http://geocities.com/goth_wanker/awards2.html> | see source | not stated |
| `public/heaven/gifs/skeleton.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/alien.gif` | old web GIF "alien" for posts | <https://web.archive.org/web/20091027174234/http://geocities.com/jahrusalem/index.html> | see source | not stated |
| `public/heaven/gifs/alien.png` | still frame of the file above, shown when nothing may move | frame 10 of the same file | see the file above | see the file above |
| `public/heaven/gifs/globe.gif` | old web GIF "globe" for posts | <https://web.archive.org/web/20090729145754/http://geocities.com/worldhlthspecialists/> | see source | not stated |
| `public/heaven/gifs/globe.png` | still frame of the file above, shown when nothing may move | frame 2 of the same file | see the file above | see the file above |
| `public/heaven/gifs/earth.gif` | old web GIF "earth" for posts | <https://web.archive.org/web/20090729224614/http://www.geocities.com/al_haqa/situs_islam_lainnya_left.html> | see source | not stated |
| `public/heaven/gifs/earth.png` | still frame of the file above, shown when nothing may move | frame 9 of the same file | see the file above | see the file above |
| `public/heaven/gifs/cd.gif` | old web GIF "cd" for posts | <https://web.archive.org/web/20091023070504/http://geocities.com/AtomicMLM/> | see source | not stated |
| `public/heaven/gifs/cd.png` | still frame of the file above, shown when nothing may move | frame 3 of the same file | see the file above | see the file above |
| `public/heaven/gifs/cd-small.gif` | old web GIF "cd-small" for posts | <https://web.archive.org/web/20090830134122/http://geocities.com/Tokyo/Bay/8032/MAINdisc.htm> | see source | not stated |
| `public/heaven/gifs/cd-small.png` | still frame of the file above, shown when nothing may move | frame 8 of the same file | see the file above | see the file above |
| `public/heaven/gifs/boombox.gif` | old web GIF "boombox" for posts | <https://web.archive.org/web/20091026192215/http://geocities.com/hindimusicemporium/> | see source | not stated |
| `public/heaven/gifs/boombox.png` | still frame of the file above, shown when nothing may move | frame 3 of the same file | see the file above | see the file above |
| `public/heaven/gifs/headphones.gif` | old web GIF "headphones" for posts | <https://web.archive.org/> | see source | not stated |
| `public/heaven/gifs/headphones.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/butterfly.gif` | old web GIF "butterfly" for posts | <https://web.archive.org/web/20090810030336/http://geocities.com/lightwings5/index2.html> | see source | not stated |
| `public/heaven/gifs/butterfly.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/angel.gif` | old web GIF "angel" for posts | <https://web.archive.org/web/20091027095311/http://geocities.com/samrahazhar/ahmadshomepage.html> | see source | not stated |
| `public/heaven/gifs/angel.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/dove.gif` | old web GIF "dove" for posts | <https://web.archive.org/web/20090806125904/http://geocities.com/bluanner/aslongaswelove1.html?1018440245640> | see source | not stated |
| `public/heaven/gifs/dove.png` | still frame of the file above, shown when nothing may move | frame 6 of the same file | see the file above | see the file above |
| `public/heaven/gifs/halo.gif` | old web GIF "halo" for posts | <https://web.archive.org/web/20091028074900/http://www.geocities.com/angeljulie2/show3.html> | see source | not stated |
| `public/heaven/gifs/halo.png` | still frame of the file above, shown when nothing may move | frame 4 of the same file | see the file above | see the file above |
| `public/heaven/gifs/wings.gif` | old web GIF "wings" for posts | <https://web.archive.org/web/20091021133250/http://geocities.com/angel_cesspool/Artbook.html> | see source | not stated |
| `public/heaven/gifs/wings.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/moon.gif` | old web GIF "moon" for posts | <https://web.archive.org/web/20090829022241/http://geocities.com/noel77477/index> | see source | not stated |
| `public/heaven/gifs/moon.png` | still frame of the file above, shown when nothing may move | frame 1 of the same file | see the file above | see the file above |
| `public/heaven/gifs/smiley.gif` | old web GIF "smiley" for posts | <https://web.archive.org/web/20090728012148/http://es.geocities.com/theleftpunk/pomy.htm> | see source | not stated |
| `public/heaven/gifs/smiley.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/cool.gif` | old web GIF "cool" for posts | <https://web.archive.org/web/20090829114719/http://geocities.com/theband1927/1927-Lyrics-AllTheStars.html> | see source | not stated |
| `public/heaven/gifs/cool.png` | still frame of the file above, shown when nothing may move | frame 16 of the same file | see the file above | see the file above |
| `public/heaven/gifs/counter.gif` | old web GIF "counter" for posts | <https://web.archive.org/web/20090724185709/http://es.geocities.com/codekes/todo/empresas/empresas.htm> | see source | not stated |
| `public/heaven/gifs/counter.png` | still frame of the file above, shown when nothing may move | frame 2 of the same file | see the file above | see the file above |
| `public/heaven/gifs/arrow.gif` | old web GIF "arrow" for posts | <https://web.archive.org/web/20091027022854/http://ar.geocities.com/la_cuchilla2003/1939.htm> | see source | not stated |
| `public/heaven/gifs/arrow.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/rainbow-line.gif` | old web GIF "rainbow-line" for posts | <https://web.archive.org/web/20091025095524/http://www.geocities.com/mivanqua2001/earth_wind_and_fire.html> | see source | not stated |
| `public/heaven/gifs/rainbow-line.png` | still frame of the file above, shown when nothing may move | frame 7 of the same file | see the file above | see the file above |
| `public/heaven/gifs/hearts-line.gif` | old web GIF "hearts-line" for posts | <https://web.archive.org/web/20091022184337/http://geocities.com/princess_lailani2000/HUGGIES.html> | see source | not stated |
| `public/heaven/gifs/hearts-line.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/eye.gif` | old web GIF "eye" for posts | <https://web.archive.org/web/20090830061055/http://geocities.com/Heartland/Plains/3927/nabors.html> | see source | not stated |
| `public/heaven/gifs/eye.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/floppy.gif` | old web GIF "floppy" for posts | <https://web.archive.org/web/20090725111200/http://ar.geocities.com/santiago_1967/a_programas_bajar.html> | see source | not stated |
| `public/heaven/gifs/floppy.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/gifs/computer.gif` | old web GIF "computer" for posts | <https://web.archive.org/web/20090727002719/http://geocities.com/computerfiles/> | see source | not stated |
| `public/heaven/gifs/computer.png` | still frame of the file above, shown when nothing may move | frame 3 of the same file | see the file above | see the file above |
| `public/heaven/gifs/enter.gif` | old web GIF "enter" for posts | <https://web.archive.org/web/20091025221806/http://geocities.com/prismrain/> | see source | not stated |
| `public/heaven/gifs/enter.png` | still frame of the file above, shown when nothing may move | frame 7 of the same file | see the file above | see the file above |

## Blog: buttons, icons, avatars and period stylesheets

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/ui/icons/msg-error-32.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_error-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-warning-32.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_warning-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-information-32.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_information-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-question-32.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_question-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-error-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_error-2.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-warning-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_warning-2.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-information-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_information-2.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/msg-question-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/msg_question-2.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/notepad-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/notepad-3.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/world-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/world-5.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/cd-audio-cd-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/cd_audio_cd-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/users-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/users-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/mailbox-world-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/mailbox_world-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/write-file-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/write_file-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/help-book-big-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/help_book_big-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/loudspeaker-rays-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/loudspeaker_rays-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/directory-favorites-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/directory_favorites-5.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/computer-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/computer-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/console-prompt-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/console_prompt-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/user-world-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/user_world-0.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/icons/directory-closed-16.png` | icon in the small windows | <https://win98icons.alexmeub.com/icons/png/directory_closed-1.png> | see source | not stated (Microsoft Windows 98/95 icon artwork; collected by win98icons.alexmeub.com) |
| `public/heaven/ui/88x31/guestbook.gif` | 88 x 31 button in the machine's tray | <https://web.archive.org/web/20091025122110/http://geocities.com/kingandi/upgrades.html> | see source | not stated |
| `public/heaven/ui/88x31/guestbook.png` | still frame of the file above, shown when nothing may move | frame 6 of the same file | see the file above | see the file above |
| `public/heaven/ui/88x31/winamp.gif` | 88 x 31 button in the machine's tray | <https://cyber.dabamos.de/88x31/winamp4.gif> | see source | not stated |
| `public/heaven/ui/88x31/winamp.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/ui/88x31/netscape.gif` | 88 x 31 button in the machine's tray | <https://cyber.dabamos.de/88x31/netscape_now.gif> | see source | not stated |
| `public/heaven/ui/88x31/netscape.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/ui/88x31/notepad.gif` | 88 x 31 button in the machine's tray | <https://cyber.dabamos.de/88x31/built_notepad.gif> | see source | not stated |
| `public/heaven/ui/88x31/notepad.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/best-viewed-with-eyes.gif` | 88 x 31 button "best-viewed-with-eyes" for posts | <https://cyber.dabamos.de/88x31/best_viewed_with_eyes.gif> | see source | not stated |
| `public/heaven/buttons/best-viewed-with-eyes.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/best-viewed-800x600.gif` | 88 x 31 button "best-viewed-800x600" for posts | <https://cyber.dabamos.de/88x31/800x600a.gif> | see source | not stated |
| `public/heaven/buttons/best-viewed-800x600.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/made-with-notepad.gif` | 88 x 31 button "made-with-notepad" for posts | <https://cyber.dabamos.de/88x31/notepad6.gif> | see source | not stated |
| `public/heaven/buttons/made-with-notepad.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/no-frames.gif` | 88 x 31 button "no-frames" for posts | <https://cyber.dabamos.de/88x31/noframes2.gif> | see source | not stated |
| `public/heaven/buttons/no-frames.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/any-browser.gif` | 88 x 31 button "any-browser" for posts | <https://cyber.dabamos.de/88x31/anyie_anim.gif> | see source | not stated |
| `public/heaven/buttons/any-browser.png` | still frame of the file above, shown when nothing may move | frame 11 of the same file | see the file above | see the file above |
| `public/heaven/buttons/geocities.gif` | 88 x 31 button "geocities" for posts | <https://cyber.dabamos.de/88x31/geocities-official.gif> | see source | not stated |
| `public/heaven/buttons/geocities.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/netscape-now.gif` | 88 x 31 button "netscape-now" for posts | <https://cyber.dabamos.de/88x31/netscape_now2.gif> | see source | not stated |
| `public/heaven/buttons/netscape-now.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/internet-explorer.gif` | 88 x 31 button "internet-explorer" for posts | <https://cyber.dabamos.de/88x31/ie_anim.gif> | see source | not stated |
| `public/heaven/buttons/internet-explorer.png` | still frame of the file above, shown when nothing may move | frame 3 of the same file | see the file above | see the file above |
| `public/heaven/buttons/made-on-a-mac.gif` | 88 x 31 button "made-on-a-mac" for posts | <https://cyber.dabamos.de/88x31/macbutton.gif> | see source | not stated |
| `public/heaven/buttons/made-on-a-mac.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/midi-files.gif` | 88 x 31 button "midi-files" for posts | <https://cyber.dabamos.de/88x31/midi_files_now.gif> | see source | not stated |
| `public/heaven/buttons/midi-files.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/built-listening-to-winamp.gif` | 88 x 31 button "built-listening-to-winamp" for posts | <https://cyber.dabamos.de/88x31/winamp3.gif> | see source | not stated |
| `public/heaven/buttons/built-listening-to-winamp.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/get-flash.gif` | 88 x 31 button "get-flash" for posts | <https://cyber.dabamos.de/88x31/adobe_getflash3.gif> | see source | not stated |
| `public/heaven/buttons/get-flash.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/quicktime.gif` | 88 x 31 button "quicktime" for posts | <https://cyber.dabamos.de/88x31/qtime4.gif> | see source | not stated |
| `public/heaven/buttons/quicktime.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/realplayer.gif` | 88 x 31 button "realplayer" for posts | <https://cyber.dabamos.de/88x31/realplay.gif> | see source | not stated |
| `public/heaven/buttons/realplayer.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/java.gif` | 88 x 31 button "java" for posts | <https://cyber.dabamos.de/88x31/javanow.gif> | see source | not stated |
| `public/heaven/buttons/java.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/too-cool.gif` | 88 x 31 button "too-cool" for posts | <https://cyber.dabamos.de/88x31/tcnow.gif> | see source | not stated |
| `public/heaven/buttons/too-cool.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/sign-my-guestbook.gif` | 88 x 31 button "sign-my-guestbook" for posts | <https://cyber.dabamos.de/88x31/signguest.gif> | see source | not stated |
| `public/heaven/buttons/sign-my-guestbook.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/buttons/web-ring.gif` | 88 x 31 button "web-ring" for posts | <https://cyber.dabamos.de/88x31/atari_webring.gif> | see source | not stated |
| `public/heaven/buttons/web-ring.png` | still frame of the file above, shown when nothing may move | frame 0 of the same file | see the file above | see the file above |
| `public/heaven/avatars/smile.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_smile.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/biggrin.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_biggrin.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/cool.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_cool.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/wink.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_wink.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/razz.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_razz.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/surprised.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_surprised.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/confused.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_confused.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/neutral.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_neutral.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/lol.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_lol.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/mrgreen.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_mrgreen.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/geek.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_e_geek.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/avatars/rolleyes.gif` | face a guest book entry can carry | <https://github.com/phpbb/phpbb/blob/release-3.0.14/phpBB/images/smilies/icon_rolleyes.gif> | see source | GPL-2.0 (phpBB 3.0.14) |
| `public/heaven/ui/w98.css` | the Windows 98 look of the small windows, kept to elements inside .w98 | <https://github.com/jdan/98.css> (npm package 98.css; rewritten by scripts/heaven/periodcss.mjs) | Jordan Scales | MIT |
| `public/heaven/ui/wxp.css` | the Windows XP look, kept to elements inside .wxp | <https://github.com/botoxparty/XP.css> (npm package xp.css; rewritten by scripts/heaven/periodcss.mjs) | Adam Hammad | MIT |
| `public/heaven/ui/ms_sans_serif.woff2` | the pixel typeface of the small windows, used where the visitor has no Tahoma | <https://fontstruct.com/fontstructions/show/1384746> (as shipped inside the 98.css package) | "lou" on FontStruct | CC BY-SA 3.0 |
| `public/heaven/ui/ms_sans_serif_bold.woff2` | the bold weight of the same pixel typeface | <https://fontstruct.com/fontstructions/show/1384862> (as shipped inside the 98.css package) | "lou" on FontStruct | CC BY-SA 3.0 |

## Blog: stickers and photographs

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/heaven/stickers/chrome-star.webp` | sticker for posts on /heaven: a fat rounded star in liquid pink chrome | made for this site with Blender (modelled and rendered by the script); the only thing not made here is the studio environment map that lights it: <https://polyhaven.com/a/studio_small_09> (Sergej Majboroda, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/stickers/foil-star.webp` | sticker for posts on /heaven: a flat five-pointed star of creased holographic foil | made for this site with Blender (modelled and rendered by the script); the only thing not made here is the studio environment map that lights it: <https://polyhaven.com/a/studio_small_08> (Sergej Majboroda, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/stickers/chrome-blob.webp` | sticker for posts on /heaven: a dripping heart in liquid chrome | made for this site with Blender (modelled and rendered by the script); the only thing not made here is the studio environment map that lights it: <https://polyhaven.com/a/studio_small_03> (Greg Zaal, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/stickers/cd.webp` | sticker for posts on /heaven: a compact disc seen at a slight angle, its playing side a rainbow | made for this site with Blender (modelled and rendered by the script; the rainbow is computed from the disc's grooves); the only thing not made here is the studio environment map that lights it: <https://polyhaven.com/a/studio_small_08> (Sergej Majboroda, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/stickers/wings.webp` | sticker for posts on /heaven: a small pair of pale feathered wings | made for this site with Blender (every feather is drawn and laid by the script); nothing downloaded | this project | none needed |
| `public/heaven/stickers/tape-player.webp` | sticker for posts on /heaven: a silver portable cassette player | made for this site with Blender from the model <https://polyhaven.com/a/portable_cassette_player> (Mateusz Sadek, CC0 1.0), repainted silver, with the maker's name on it painted over; lit by the environment map <https://polyhaven.com/a/studio_small_08> (Sergej Majboroda, CC0 1.0) | this project | CC0 1.0 (model and environment map) |
| `public/heaven/photos/demo-everything-a-post-can-do/desk-at-night.jpg` | flash photograph for the demo post on /heaven: a beige computer on a desk at night | made for this site with Blender (every object is modelled by the script, then put through a made-up cheap camera: flash, noise, JPEG); nothing downloaded for it; the poster on the wall reuses the chrome-star sticker's render, which was lit by <https://polyhaven.com/a/studio_small_09> (Sergej Majboroda, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/photos/demo-everything-a-post-can-do/cd-player-on-the-bed.jpg` | flash photograph for the demo post on /heaven: a portable disc player and headphones on a checked bedspread | made for this site with Blender (every object is modelled by the script, then put through a made-up cheap camera: flash, noise, JPEG); nothing downloaded for it; the cover in the disc case reuses the chrome-blob sticker's render, which was lit by <https://polyhaven.com/a/studio_small_03> (Greg Zaal, CC0 1.0) | this project | none needed for the picture; the environment map is CC0 1.0 |
| `public/heaven/photos/demo-everything-a-post-can-do/tape-player-on-the-windowsill.jpg` | flash photograph for the demo post on /heaven: a silver cassette player on a windowsill at night | made for this site with Blender (the room, window, cactus and boxes are modelled by the script, then put through a made-up cheap camera: flash, noise, JPEG); the cassette player and the loose cassette are the model <https://polyhaven.com/a/portable_cassette_player> (Mateusz Sadek, CC0 1.0), repainted silver, with the maker's name on it painted over | this project | CC0 1.0 (the model); none needed for the rest |

## Everything else

| File | What it is | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| `public/favicon.svg` | the icon in the browser tab: the blue box on fog | made for this site; nothing downloaded | made for this site | the site's own |

## In the code

| What | Package | Source | Author | Licence |
| --- | --- | --- | --- | --- |
| STIX Two Text (font, front) | `@fontsource/stix-two-text 5.3.1` | <https://github.com/stipub/stixfonts> | STI Pub companies, Tiro Typeworks | SIL OFL 1.1 |
| Michroma (font, lettering on the machine) | `@fontsource/michroma 5.3.1` | <https://fonts.google.com/specimen/Michroma> | Vernon Adams | SIL OFL 1.1 |
| three.js (draws the forest) | `three 0.187.0` | <https://threejs.org/> | three.js authors | MIT |
| 98.css (Windows 98 look of the small windows) | `98.css 0.1.21` | <https://github.com/jdan/98.css> | Jordan Scales | MIT |
| XP.css (Windows XP look) | `xp.css 0.2.6` | <https://github.com/botoxparty/XP.css> | Adam Hammad | MIT |
| Webamp (the Winamp that opens from the tray) | `webamp 2.3.1` | <https://github.com/captbaritone/webamp> | Jordan Eldredge | MIT |
| Astro, Keystatic, Markdoc, React (site and editor) | `astro 7.5.2` | <https://astro.build/> | their authors | MIT |
