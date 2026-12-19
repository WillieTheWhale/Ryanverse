#!/bin/zsh
cd "${0:A:h}/.."
enc(){ in=$1; out=$2; artist=$3; title=$4; album=$5; year=$6; trim=$7
 if [ -n "$trim" ]; then af="-t $trim -af afade=t=out:st=$((trim-4)):d=4"; else af=""; fi
 ffmpeg -v error -y -i "_dl/music/$in" ${=af} -map 0:a -map_metadata -1 -codec:a libmp3lame -b:a 128k -id3v2_version 3 -metadata artist="$artist" -metadata title="$title" -metadata album="$album" -metadata date="$year" "music/$out"
}
enc shifting-light.mp3 mystified-shifting-light.mp3 "mystified" "Shifting Light" "Ghostly Radiance" 2009
enc cloud-factory.mp3 ghost-between-strings-back-to-the-cloud-factory.mp3 "The Ghost Between The Strings" "Back To The Cloud Factory" "Ghostly Radiance" 2009 240
enc simplon.mp3 seetyca-yeesland-simplon.mp3 "Seetyca & Thom Yeesland" "Simplon" "Wallis E.P." 2008 240
enc lepidoptera.mp3 epoq-lepidoptera.mp3 "Epoq" "Lepidoptera" "kahvi037" 2000
enc connect.mp3 aereal-connect.mp3 "Aereal" "Connect" "mtk049" 2001
enc butterfly.mp3 aleksi-eeben-rocknroll-butterfly.mp3 "Aleksi Eeben" "Rock'n'Roll Butterfly" "The White Box" 2004
enc nougat.mp3 nullsleep-fluffy-nougat.mp3 "Nullsleep" "Fluffy Nougat" "Hello World" 2001
enc empty-house.mp3 lee-rosevere-stare-of-an-empty-house.mp3 "Lee Rosevere" "Stare Of An Empty House" "Play 2" 2007
