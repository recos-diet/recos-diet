#!/usr/bin/env bash
# Compares two sites that serve the same build, file by file: the IONOS hosting and its Cloudflare Pages project, before
# the switch of the domain (docs/migration-cloudflare-pages.md). For each url, the status, the SHA-256 of the content
# and the headers of .htaccess must match. check-production.sh checks the latest release, which the staging only serves
# right after it is published: this script validates the staging at any time, and the production along with it.
#
# Usage: compare-sites.sh <reference url> <candidate url>
#   compare-sites.sh https://recos-diet-staging.yann-disanto.com https://recos-diet-staging-xyz.pages.dev
# Run from the root of the repository: the routes come from projects/web/src/_redirects, the names of the data files
# from projects/web/src/assets. Needs curl and sha256sum. Exit status 1 when a difference is found.
#
# Accepted differences, by design (docs/migration-cloudflare-pages.md, « Écarts connus »):
#   - Content-Type: same media type, with or without charset; text/javascript and application/javascript;
#   - Cache-Control: Pages sends public, max-age=0, must-revalidate where Apache sends none;
#   - an unknown url: Apache serves index.html (200), Pages 404.html (404); both lead to the home page;
#   - X-Robots-Tag: noindex on *.pages.dev only, checked on its own.
set -uo pipefail

if [ $# -ne 2 ]; then
  echo "Usage: $0 <reference url> <candidate url>" >&2
  exit 2
fi
reference=${1%/}
candidate=${2%/}
compared_headers=(cache-control x-content-type-options x-frame-options referrer-policy permissions-policy
  strict-transport-security access-control-allow-origin content-type)
pages_default_cache_control='public, max-age=0, must-revalidate'

failures=0
pass() { echo "- ✅ $*"; }
fail() { echo "- ❌ $*"; failures=$((failures + 1)); }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# fetch <site> <path> <name>: $work/<name>.body, $work/<name>.headers (lower-case names), prints the status
fetch() {
  curl --silent --max-time 30 --retry 2 --output "$work/$3.body" --dump-header "$work/$3.raw" \
    --write-out '%{http_code}' "$1$2"
  tr -d '\r' < "$work/$3.raw" | awk -F': ' 'NF > 1 { name = tolower($1); sub(/^[^:]*: /, ""); print name ": " $0 }' \
    > "$work/$3.headers"
}
header() { grep -m 1 "^$1: " "$work/$2.headers" | cut -d' ' -f2-; }
# the media type, without its parameters; the two names of JavaScript as one
media_type() { local type=${1%%;*}; type=${type// /}; [ "$type" = application/javascript ] && type=text/javascript; echo "$type"; }

# compare <path> <content: yes|no>
compare() {
  local path=$1 with_content=$2 reference_status candidate_status differences=() name expected actual
  reference_status=$(fetch "$reference" "$path" reference)
  candidate_status=$(fetch "$candidate" "$path" candidate)
  [ "$reference_status" = "$candidate_status" ] || differences+=("statut $reference_status ≠ $candidate_status")
  if [ "$with_content" = yes ] && [ "$reference_status" = 200 ] && \
    [ "$(sha256sum < "$work/reference.body")" != "$(sha256sum < "$work/candidate.body")" ]; then
    differences+=("contenu différent")
  fi
  for name in "${compared_headers[@]}"; do
    expected=$(header "$name" reference)
    actual=$(header "$name" candidate)
    case $name in
      content-type) [ "$reference_status" = 200 ] || continue
        expected=$(media_type "$expected"); actual=$(media_type "$actual") ;;
      cache-control) [ "$reference_status" = 200 ] || continue
        [ -z "$expected" ] && [ "$actual" = "$pages_default_cache_control" ] && continue ;;
    esac
    [ "$expected" = "$actual" ] || differences+=("$name « $expected » ≠ « $actual »")
  done
  if [ ${#differences[@]} -eq 0 ]; then
    pass "\`$path\` ($reference_status)"
  else
    fail "\`$path\` : $(IFS=';'; echo "${differences[*]}")"
  fi
}

echo "## Comparaison de $candidate à $reference"
echo
echo "### Fichiers et routes"
echo
if ! index=$(curl --silent --show-error --fail --max-time 30 "$reference/" 2>&1); then
  fail "\`/\` de la référence ne répond pas : $(printf '%s' "$index" | head -n 1)"
  exit 1
fi
paths=(/ /version.json /3rdpartylicenses.txt)
while read -r route _; do paths+=("$route"); done < <(grep -vE '^\s*(#|$)' projects/web/src/_redirects)
while IFS= read -r bundle; do paths+=("/${bundle#/}"); done < <(printf '%s' "$index" \
  | grep -oE '(src|href)="[^"]+\.(js|css)"' | cut -d'"' -f2 | grep -vE '^([a-z]+:)?//' | sort -u)
for theme in projects/web/src/themes/*/; do paths+=("/theme-$(basename "$theme").css"); done
for asset in projects/web/src/assets/*; do paths+=("/assets/$(basename "$asset")"); done
for path in "${paths[@]}"; do compare "$path" yes; done
echo

echo "### Fichiers absents (404 attendu des deux côtés)"
echo
for path in /main-ABSENT00.js /styles-ABSENT00.css /assets/absent.json /media/absent-ABSENT00.svg; do
  compare "$path" no
done
echo

echo "### Adresse inconnue (mène à l'accueil)"
echo
for site in "$reference" "$candidate"; do
  status=$(fetch "$site" /page-inconnue unknown)
  if [ "$status" = 200 ] && grep -q '<app-root' "$work/unknown.body"; then
    pass "$site : l'application (200), dont la route \`**\` mène à l'accueil"
  elif [ "$status" = 404 ] && grep -q 'url=/"' "$work/unknown.body"; then
    pass "$site : 404.html (404), qui mène à l'accueil"
  else
    fail "$site : réponse $status inattendue"
  fi
done
echo

echo "### Indexation"
echo
for site in "$reference" "$candidate"; do
  fetch "$site" / robots > /dev/null
  robots=$(header x-robots-tag robots)
  expected_robots=
  [[ $site == *.pages.dev ]] && expected_robots=noindex
  if [ "$robots" = "$expected_robots" ]; then
    pass "$site : X-Robots-Tag « $robots »"
  else
    fail "$site : X-Robots-Tag « $robots » au lieu de « $expected_robots »"
  fi
done
echo

if [ "$failures" -eq 0 ]; then
  echo "**Les deux sites servent la même chose.**"
else
  echo "**$failures écart(s).**"
  exit 1
fi
