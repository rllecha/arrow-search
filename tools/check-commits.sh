#!/bin/bash
# Fails if any commit in a range doesn't follow Conventional Commits.
#   tools/check-commits.sh <from> <to>
# If <from> is unknown (a new branch or a force push), checks everything since the
# last tag, or just <to> when there is no tag (older history predates the rule).
set -euo pipefail
source "$(dirname "$0")/commit-format.sh"

from=${1:-}
to=${2:-HEAD}
if [[ -z $from || $from =~ ^0+$ ]] || ! git cat-file -e "$from^{commit}" 2>/dev/null; then
    from=$(git describe --tags --abbrev=0 --match 'v[0-9]*' "$to" 2>/dev/null || echo "$to~1")
fi

bad=0
while IFS= read -r sha; do
    subject=$(git log -1 --format=%s "$sha")
    if is_conventional "$subject"; then
        echo "✓ $(git rev-parse --short "$sha") $subject"
    else
        echo "✗ $(git rev-parse --short "$sha") $subject"
        bad=1
    fi
done < <(git rev-list --reverse "${from:+$from..}$to")

if [[ $bad == 1 ]]; then
    echo
    commit_format_help
    exit 1
fi
