#!/bin/sh
# run.sh <script.py> [arguments]: run one of the picture scripts in Blender, without a window.
# Blender on macOS now and then dies while starting the GPU; one retry is enough.
# Run from the repo root after `source scripts/env.sh`:   sh assets/source/back/pictures/run.sh star.py --res 960
HERE="$(cd "$(dirname "$0")" && pwd)"
S="$1"; shift
LOG="$HERE/heavy/tmp/blender.log"
mkdir -p "$HERE/heavy/tmp"
for try in 1 2 3; do
  if "$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 --python "$HERE/$S" -- "$@" > "$LOG" 2>&1; then
    grep -E "RENDERED|field_mesh|^NOTE" "$LOG" | sed 's/.*pictures\///'
    exit 0
  fi
  if grep -q "Traceback" "$LOG"; then                 # a mistake in the script: trying again will not help
    grep -E "Error|Traceback|line [0-9]+" "$LOG" | sed 's/.*pictures\///' | head -12
    echo "FAILED: $S"; exit 1
  fi
done
echo "FAILED: $S (see $LOG)"; exit 1
