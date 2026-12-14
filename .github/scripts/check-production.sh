#!/usr/bin/env bash
# Checks that a site serves the latest GitHub release of the repository, as production-check.yml does every day:
#   - /version.json announces the version of the latest release (its tag, x.y.z);
#   - every file of projects/web/src/assets/ in that tag is served under /assets/ with the same SHA-256 (the build
#     copies the folder as is): the clinical data is the one the release published, and nothing edited it on the server;
#   - every script and stylesheet that index.html references answers (a partial deploy leaves a blank page);
#   - http:// redirects with a 301 to https://, and the certificate expires in more than CERTIFICATE_DAYS days.
# curl fails on an invalid certificate or a domain that no longer answers, which fails the checks that need it.
#
# Usage: check-production.sh [<site url>]   (https://recos-diet.yann-disanto.com by default)
# Needs curl, jq, sha256sum, openssl and gh, authenticated (GH_TOKEN in CI, the GITHUB_TOKEN is enough: the release
# and the tag are public). GITHUB_REPOSITORY (owner/name) defaults to recos-diet/recos-diet.
# Writes a Markdown report, in French like the issues, on stdout. Exit status 1 when a check fails.
set -uo pipefail

site=${1:-https://recos-diet.yann-disanto.com}
site=${site%/}
host=${site#*://}
host=${host%%/*}
repository=${GITHUB_REPOSITORY:-recos-diet/recos-diet}
assets_dir=projects/web/src/assets
certificate_days=${CERTIFICATE_DAYS:-14}
# no request waits more than this, in seconds
curl_options=(--silent --show-error --fail --max-time 30 --retry 2)

failures=0
pass() { echo "- ✅ $*"; }
fail() { echo "- ❌ $*"; failures=$((failures + 1)); }
# a value read from the server, quoted as code: printable characters without backtick, 80 at most
# shellcheck disable=SC2016 # literal backticks
quote() { printf '`%s`' "$(printf '%s' "$1" | tr -cd '[:print:]' | tr -d '`' | cut -c1-80)"; }
# the first line of a command's error, to quote it
first_line() { head -n 1 | tr -d '\r'; }

echo "## Contrôle de $site"
echo
echo "$(date -u '+%Y-%m-%d %H:%M UTC'), dépôt \`$repository\`."
echo

# the latest release: neither a draft nor a prerelease
if tag=$(gh api "repos/$repository/releases/latest" --jq .tag_name 2>&1); then
  echo "Dernière release : \`$tag\`."
else
  echo "Dernière release : illisible."
  echo
  fail "lecture de la dernière release : $(printf '%s' "$tag" | first_line)"
  tag=
fi
echo

echo "### Version servie"
echo
if [ -z "$tag" ]; then
  fail "non vérifiée, faute de release"
elif ! version_json=$(curl "${curl_options[@]}" "$site/version.json" 2>&1); then
  fail "\`/version.json\` ne répond pas : $(printf '%s' "$version_json" | first_line)"
else
  served=$(printf '%s' "$version_json" | jq -r '.version // empty' 2>/dev/null)
  if [ "$served" = "$tag" ]; then
    pass "\`/version.json\` annonce \`$served\`"
  elif [ -z "$served" ]; then
    fail "\`/version.json\` ne donne pas de version"
  else
    fail "\`/version.json\` annonce $(quote "$served") au lieu de \`$tag\` : la production ne sert pas la dernière release"
  fi
fi
echo

echo "### Fichiers d'\`assets/\` du tag"
echo
if [ -z "$tag" ]; then
  fail "non vérifiés, faute de release"
elif ! assets=$(gh api "repos/$repository/contents/$assets_dir?ref=$tag" \
  --jq '.[] | select(.type == "file") | .name' 2>&1); then
  fail "liste des fichiers du tag illisible : $(printf '%s' "$assets" | first_line)"
elif [ -z "$assets" ]; then
  fail "aucun fichier dans \`$assets_dir\` du tag \`$tag\`"
else
  served_file=$(mktemp)
  trap 'rm -f "$served_file"' EXIT
  while IFS= read -r name; do
    if ! expected=$(gh api "repos/$repository/contents/$assets_dir/$name?ref=$tag" \
      -H 'Accept: application/vnd.github.raw' | sha256sum | cut -d' ' -f1); then
      fail "\`$name\` : contenu du tag illisible"
    elif ! error=$(curl "${curl_options[@]}" --output "$served_file" "$site/assets/$name" 2>&1); then
      fail "\`$name\` : $(printf '%s' "$error" | first_line)"
    else
      served_hash=$(sha256sum < "$served_file" | cut -d' ' -f1)
      if [ "$served_hash" = "$expected" ]; then
        pass "\`$name\` identique au tag"
      else
        fail "\`$name\` diffère du tag (SHA-256 servi \`${served_hash::12}…\`, attendu \`${expected::12}…\`)"
      fi
    fi
  done <<< "$assets"
fi
echo

echo "### Scripts et feuilles de style d'\`index.html\`"
echo
if ! index=$(curl "${curl_options[@]}" "$site/" 2>&1); then
  fail "\`/\` ne répond pas : $(printf '%s' "$index" | first_line)"
else
  # relative urls only: an absolute one (http://, //) is not part of the build
  bundles=$(printf '%s' "$index" | grep -oE '(src|href)="[^"]+\.(js|css)"' | cut -d'"' -f2 \
    | grep -vE '^([a-z]+:)?//' | sort -u)
  if [ -z "$bundles" ]; then
    fail "\`index.html\` ne référence aucun script ni feuille de style"
  else
    while IFS= read -r bundle; do
      if error=$(curl "${curl_options[@]}" --output /dev/null "$site/${bundle#/}" 2>&1); then
        pass "$(quote "$bundle") répond"
      else
        fail "$(quote "$bundle") : $(printf '%s' "$error" | first_line)"
      fi
    done <<< "$bundles"
  fi
fi
echo

echo "### HTTPS"
echo
redirect=$(curl --silent --show-error --max-time 30 --output /dev/null \
  --write-out '%{http_code} %{redirect_url}' "http://$host/" 2>&1)
if [ "$redirect" = "301 https://$host/" ]; then
  pass "\`http://$host/\` redirige en 301 vers \`https://$host/\`"
else
  fail "\`http://$host/\` ne redirige pas en 301 vers \`https://$host/\` (réponse : $(quote "$redirect"))"
fi
certificate=$(openssl s_client -connect "$host:443" -servername "$host" </dev/null 2>/dev/null | openssl x509 2>/dev/null)
if [ -z "$certificate" ]; then
  fail "certificat illisible"
else
  expiry=$(printf '%s\n' "$certificate" | openssl x509 -noout -enddate)
  expiry=${expiry#notAfter=}
  if printf '%s\n' "$certificate" | openssl x509 -noout -checkend $((certificate_days * 86400)) >/dev/null; then
    pass "certificat valable jusqu'au $expiry"
  else
    fail "certificat expiré ou expirant dans moins de $certificate_days jours ($expiry) : son renouvellement a échoué"
  fi
fi
echo

if [ "$failures" -eq 0 ]; then
  echo "**Tous les contrôles passent.**"
else
  echo "**$failures contrôle(s) en échec.**"
  exit 1
fi
