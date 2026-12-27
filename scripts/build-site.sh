#!/bin/sh
# build-site.sh OUT: build the whole site into OUT, with its search index.
#
# The same build as the live site's (.github/workflows/hugo.yaml runs this).
# Needs Hugo 0.123.0 extended (HUGO=path for another copy) and Node, for npx.
# OUT is emptied of what an earlier build left there.
set -eu

PAGEFIND_VERSION=1.6.0
HUGO="${HUGO:-hugo}"

[ $# -eq 1 ] || { echo "usage: $0 OUT" >&2; exit 2; }
case $1 in /*) out=$1 ;; *) out=$PWD/$1 ;; esac
cd "$(dirname "$0")/.."

if [ -e "$out" ] && [ ! -e "$out/sitemap.xml" ] && [ -n "$(ls -A "$out")" ]; then
  echo "$0: $out is not empty and not a site built earlier; leaving it alone" >&2
  exit 1
fi
rm -rf "$out"

"$HUGO" --gc --minify --destination "$out"

npm ci --ignore-scripts --no-audit --no-fund
cp node_modules/htmx.org/dist/htmx.min.js "$out/js/htmx-4.0.2.min.js"
cp node_modules/alpinejs/dist/cdn.min.js "$out/js/alpine-3.17.6.min.js"
cp node_modules/htmx.org/LICENSE "$out/js/htmx-LICENSE.txt"
node scripts/build-comparisons.mjs "$out"

npx -y "pagefind@$PAGEFIND_VERSION" --site "$out"
