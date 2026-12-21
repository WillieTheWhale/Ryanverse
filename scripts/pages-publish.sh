#!/bin/sh
# Publishes pages-dist/ (made by "npm run pages") as the repository's gh-pages branch, which GitHub Pages serves.
#
#   npm run pages -- https://<the address of the site> && sh scripts/pages-publish.sh
#
# The branch holds one commit: each publish replaces the one before it, so the built files never pile up in the
# history. The main branch is not touched.
set -eu
cd "$(dirname "$0")/.."
[ -f pages-dist/index.html ] || { echo 'pages-publish: nothing to publish. Run "npm run pages -- <address>" first.' >&2; exit 1; }
remote=$(git remote get-url origin)
from=$(git rev-parse --short HEAD)
name=$(git config user.name)
mail=$(git config user.email)
cd pages-dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$mail" commit -q -m "Pages copy of $from"
git push -f "$remote" gh-pages
rm -rf .git
echo "pages-publish: pushed $(find . -type f | wc -l | tr -d ' ') files as gh-pages (from $from)"
