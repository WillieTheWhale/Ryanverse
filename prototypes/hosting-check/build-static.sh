#!/bin/sh
# Q7 variant: fully static Astro build (no adapter, no Keystatic, no src/pages/api) into ./dist,
# made from a temporary copy of the project without the API routes (they live in api-worker/ instead).
set -e
cd "$(dirname "$0")"
rm -rf .static-build dist
mkdir .static-build
cp -R src public astro.config.mjs keystatic.config.ts .static-build/
rm -rf .static-build/src/pages/api
(cd .static-build && SITE_MODE=static ../node_modules/.bin/astro build --outDir ../dist)
rm -rf .static-build
