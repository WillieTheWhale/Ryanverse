# Source this before running node/npm in this repo:  source scripts/env.sh
# Astro 7 needs Node >= 22.23.4. This picks the newest Node 24 that nvm has installed.
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  NODE_DIR=$(ls -d "$HOME"/.nvm/versions/node/v24.* 2>/dev/null | sort -V | tail -1)
  [ -n "$NODE_DIR" ] && export PATH="$NODE_DIR/bin:$PATH"
fi
export BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
