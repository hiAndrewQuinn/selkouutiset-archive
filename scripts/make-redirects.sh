#!/bin/sh
# make-redirects.sh SITE OUT: what the old address serves.
#
# The site moved from hiandrewquinn.github.io/selkouutiset-archive/ to
# finnish.andrew-quinn.me/selkouutiset-archive/. GitHub Pages cannot send a real
# redirect to another site's folder, so OUT gets, for every page of the built
# SITE, a small page that sends its reader to the same day at the new address,
# and a 404.html that does it for any other address. Search engines treat an
# instant refresh as a permanent move. Everything that is not a page (feeds,
# JSON) stays as it is: the programs that read those do not follow such pages.
set -eu

NEW="https://finnish.andrew-quinn.me/selkouutiset-archive/"

[ $# -eq 2 ] || { echo "usage: $0 SITE OUT" >&2; exit 2; }
site=$1 out=$2
[ -f "$site/index.html" ] || { echo "$0: no built site in $site" >&2; exit 1; }
[ ! -e "$out" ] || { echo "$0: $out exists already" >&2; exit 1; }

mkdir -p "$out"
(cd "$site" && find . -type d ! -path './pagefind*' ! -path './taskusanakirja*' ! -path './quinn*') |
  (cd "$out" && xargs -d '\n' mkdir -p)
(cd "$site" && find . -type f ! -name '*.html' ! -path './pagefind/*' ! -path './taskusanakirja/*' ! -path './quinn/*' ! -path './css/*' ! -path './js/*' -print0) |
  tar -C "$site" --null -T - -cf - | tar -C "$out" -xf -

(cd "$site" && find . -name '*.html' ! -path './pagefind/*') | sed 's#^\./##' |
  awk -v new="$NEW" -v out="$out" '
    # The addresses are dates and the like; refuse anything that would need escaping.
    /[^A-Za-z0-9._\/-]/ { print "make-redirects: unexpected name: " $0 > "/dev/stderr"; bad = 1; exit }
    {
      url = $0; sub(/(^|\/)index\.html$/, "/", url); sub(/^\//, "", url); url = new url
      file = out "/" $0
      printf "<!doctype html>\n<html lang=\"en\">\n<meta charset=\"utf-8\">\n<title>Moved to finnish.andrew-quinn.me</title>\n<link rel=\"canonical\" href=\"%s\">\n<script>location.replace(\"%s\" + location.search + location.hash)</script>\n<meta http-equiv=\"refresh\" content=\"0; url=%s\">\n<p>The archive has moved: <a href=\"%s\">%s</a></p>\n</html>\n", url, url, url, url, url > file
      close(file); n++
    }
    END { if (bad) exit 1; print n " redirects to " new }'

cat > "$out/404.html" <<EOF
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Moved to finnish.andrew-quinn.me</title>
<meta name="robots" content="noindex">
<script>
  const path = location.pathname.replace(/\/{2,}/g, "/").replace(/^\/selkouutiset-archive\/?/, "");
  location.replace("$NEW" + path + location.search + location.hash);
</script>
<p>The archive has moved: <a href="$NEW">$NEW</a></p>
</html>
EOF
