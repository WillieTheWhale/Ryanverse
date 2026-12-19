#!/bin/sh
# fetch.sh: download the CC0 environment maps, textures and models these pictures were made with.
# Run from the repo root:  sh assets/source/back/pictures/fetch.sh
# Every archive goes into its own folder under assets/source/back/pictures/_dl/ . Nothing downloaded is executed.
set -e
DL="assets/source/back/pictures/_dl"
get() {  # get <folder> <url>
  mkdir -p "$DL/$1"
  f="$DL/$1/$(basename "$2")"
  [ -s "$f" ] || curl -sS -L -m 300 -A "asset-fetch/1.0" -o "$f" "$2"
  echo "$f"
}
# environment maps (Poly Haven, CC0)
get hdri-studio_small_09 https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/studio_small_09_2k.exr
get hdri-studio_small_03 https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/studio_small_03_2k.exr
get hdri-studio_small_08 https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/studio_small_08_2k.exr
