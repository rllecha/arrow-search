#!/bin/bash
# Works out the next version from the Conventional Commits since the last tag:
#   feat -> minor, fix/perf -> patch, "!" or "BREAKING CHANGE:" -> major.
# With no tag yet, the next version is the first release, 1.0.0, whatever the commits.
# Prints "version=X.Y.Z", or "version=" when nothing warrants a release,
# and writes release notes (the changes only; install steps live in the README)
# to the given file.
#   tools/next-release.sh [notes-file]
set -euo pipefail

notes_file=${1:-/dev/null}
last=$(git describe --tags --abbrev=0 --match 'v[0-9]*' 2>/dev/null || true)
current=${last#v}
IFS=. read -r major minor patch <<< "${current:-0.0.0}"

bump=none
breaking="" features="" fixes=""
pattern='^([a-z]+)(\(([^)]*)\))?(!)?: (.+)$'

while IFS= read -r sha; do
    subject=$(git log -1 --format=%s "$sha")
    [[ $subject =~ $pattern ]] || continue
    type=${BASH_REMATCH[1]} scope=${BASH_REMATCH[3]} bang=${BASH_REMATCH[4]} description=${BASH_REMATCH[5]}
    line="- ${scope:+**$scope:** }$description ($(git rev-parse --short "$sha"))"$'\n'

    if [[ -n $bang ]] || git log -1 --format=%b "$sha" | grep -qE '^BREAKING[ -]CHANGE:'; then
        breaking+=$line
        bump=major
    elif [[ $type == feat ]]; then
        features+=$line
        [[ $bump == major ]] || bump=minor
    elif [[ $type == fix || $type == perf ]]; then
        fixes+=$line
        [[ $bump == none ]] && bump=patch
    fi
done < <(git rev-list --reverse "${last:+$last..}HEAD")

if [[ -z $last ]]; then
    version=1.0.0
else
    case $bump in
        major) version="$((major + 1)).0.0" ;;
        minor) version="$major.$((minor + 1)).0" ;;
        patch) version="$major.$minor.$((patch + 1))" ;;
        none)  echo "version="; exit 0 ;;
    esac
fi
echo "version=$version"

{
    [[ -z $last ]] && printf 'First release.\n\n'
    [[ -n $breaking ]] && printf '## Breaking changes\n\n%s\n' "$breaking"
    [[ -n $features ]] && printf '## New\n\n%s\n' "$features"
    [[ -n $fixes ]] && printf '## Fixes\n\n%s\n' "$fixes"
    true  # keeps the status 0 when there are no fixes (set -e)
} > "$notes_file"
