#!/bin/sh
# build.sh: make every picture again, from nothing but the scripts in this folder.
# Run from the repo root after `source scripts/env.sh`:   sh assets/source/back/pictures/build.sh
# Needs the three environment maps (sh assets/source/back/pictures/fetch.sh) and the Poly Haven cassette player
# that is already in assets/source/front/models/heavy/portable_cassette_player/. About two minutes on the Apple GPU.
# The stickers come first: the desk's poster and the disc case on the bed are made from two of them.
set -e
P=assets/source/back/pictures
R="sh $P/run.sh"
F="python3 -I $P/finish.py"

# stickers -> public/heaven/stickers/<name>.webp (cut-outs, longest side 480, under 45 KB)
$R star.py  --res 960 --samples 96  && $F sticker chrome-star --bloom 0.3 --sat 1.08
$R blob.py  --res 960 --samples 256 && $F sticker chrome-blob --bloom 0.25
$R cd.py    --res 960 --samples 400 && $F sticker cd --sat 1.15 --contrast 0.15
$R foil.py  --res 960 --samples 256 && $F sticker foil-star --sat 1.1 --contrast 0.1
$R wings.py --res 1440 --samples 200 && $F sticker wings --exposure 0.55 --contrast 0.3 --photo --soft 0.5 --grain 0.02 --jpeg 80 --cool 0.9
$R tape.py  --res 960 --samples 256 && $F sticker tape-player --exposure 0.05 --contrast 0.15 --photo --soft 0.35 --grain 0.012

# flash photographs -> public/heaven/photos/demo-everything-a-post-can-do/<name>.jpg (640 x 480, quality 72)
$R photo_desk.py --res 1280 --samples 200
$F photo photo-desk --as desk-at-night --exposure -0.15 --wb 0.92,1.0,1.04 --vignette 0.16 --contrast 0.2 --noise 1.15 --glare 0.3 --star 0.03
$R photo_bed.py --res 1280 --samples 200
$F photo photo-bed --as cd-player-on-the-bed --exposure -0.25 --wb 0.91,1.0,1.02 --vignette 0.32 --contrast 0.3 --noise 1.2 --seed 11
$R photo_sill.py --res 1280 --samples 200
$F photo photo-sill --as tape-player-on-the-windowsill --exposure 0.2 --wb 0.96,1.0,1.03 --hot 60 --noise 1.2 --vignette 0.22 --seed 5 --glare 0.9 --star 0.025 --smear 0.03

# contact sheets -> prototypes/pictures/sheet.png and sheet-stickers.png
$F sheet
$F sheet-stickers
