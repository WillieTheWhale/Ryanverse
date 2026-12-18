#!/bin/zsh
# Contact sheet of every place in the forest at the start, middle and end of its rail.
# usage: scripts/places-sheet.sh <base url> <out dir> [w h]
U=$1; O=$2; W=${3:-960}; H=${4:-600}; mkdir -p $O
n=0
for p in home research medicine advocacy urc writing cv lost spare-a spare-b spare-c; do
  for t in 0 0.5 1; do
    node scripts/shot.mjs "$U/?place=$p&bare&t=$t" $O/$p-$t.png --w $W --h $H --wait 6500 --quiet >/dev/null 2>&1 &
    n=$((n+1)); if (( n % 9 == 0 )); then wait; fi
  done
done
wait
python3 -I - "$O" <<'P'
import sys
from PIL import Image, ImageDraw
O=sys.argv[1]
places=['home','research','medicine','advocacy','urc','writing','cv','lost','spare-a','spare-b','spare-c']
w,h=480,300
sheet=Image.new('RGB',(w*3+20,(h+6)*len(places)),(40,40,40)); d=ImageDraw.Draw(sheet)
for r,p in enumerate(places):
    for c,t in enumerate(['0','0.5','1']):
        try: im=Image.open(f'{O}/{p}-{t}.png').convert('RGB').resize((w,h))
        except Exception as e: continue
        sheet.paste(im,(c*(w+10),r*(h+6)))
    d.text((6,r*(h+6)+4),p,fill=(0,0,200))
sheet.save(f'{O}/sheet.png'); print(sheet.size)
P
