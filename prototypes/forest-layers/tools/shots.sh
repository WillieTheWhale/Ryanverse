#!/bin/zsh
# usage: tools/shots.sh [prefix]   (run from anywhere; writes into shots/)
REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$REPO" && source scripts/env.sh
U=http://127.0.0.1:4500/prototypes/forest-layers/index.html
O=prototypes/forest-layers/shots
P=${1:-}
for t in 0 0.25 0.5 0.75 1; do
  tt=$(printf "%03d" $(( ${t}*100 )))
  node scripts/shot.mjs "$U?bare&t=$t" $O/${P}t$tt.png --w 1440 --h 900 --wait 3000 --quiet &
  node scripts/shot.mjs "$U?bare&t=$t" $O/${P}m-t$tt.png --w 390 --h 844 --dpr 3 --mobile --wait 3000 --quiet &
  wait
done
node scripts/shot.mjs "$U?t=0" $O/${P}t000-column.png --w 1440 --h 900 --wait 3000 --quiet &
node scripts/shot.mjs "$U?t=0" $O/${P}m-t000-column.png --w 390 --h 844 --dpr 3 --mobile --wait 3000 --quiet &
node scripts/shot.mjs "$U?bare&t=0&light=0.5" $O/${P}t000-light050.png --w 1440 --h 900 --wait 3000 --quiet &
node scripts/shot.mjs "$U?bare&t=0&light=0.5" $O/${P}m-t000-light050.png --w 390 --h 844 --dpr 3 --mobile --wait 3000 --quiet &
wait
