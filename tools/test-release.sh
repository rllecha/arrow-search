#!/bin/bash
# Tests the commit-message rules and release versioning in a throwaway git repo.
#   tools/test-release.sh    (or: make test)
set -uo pipefail

tools=$(cd "$(dirname "$0")" && pwd)
hooks=$(cd "$tools/../.githooks" && pwd)
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT

passed=0 failed=0
pass() { passed=$((passed + 1)); echo "✓ $1"; }
fail() { failed=$((failed + 1)); echo "✗ $1"; }
expect_eq() { if [[ $2 == "$3" ]]; then pass "$1"; else fail "$1 (expected '$3', got '$2')"; fi; }
expect_contains() { if grep -qF -- "$3" <<< "$2"; then pass "$1"; else fail "$1 (missing '$3')"; fi; }

cd "$repo"
git init -q -b main
git config user.name test
git config user.email test@example.com
git config core.hooksPath "$hooks"
mkdir tools && cp "$tools"/*.sh tools/

commit() { git commit -q --allow-empty -m "$1" 2>/dev/null; }
next_version() { tools/next-release.sh "$repo/notes.md" | sed 's/^version=//'; }

# Commit-msg hook
for message in "Add stuff" "feat add colon" "feat:missing space" "Feat: capitalised type" "unknown: type"; do
    if commit "$message"; then fail "hook rejects '$message'"; else pass "hook rejects '$message'"; fi
done
for message in "feat: add thing" "fix(menu): fix thing" "feat!: break thing" "chore(deps)!: bump" \
               "Merge branch 'x'" 'Revert "feat: add thing"' "fixup! feat: add thing"; do
    if commit "$message"; then pass "hook accepts '$message'"; else fail "hook accepts '$message'"; fi
done

# Versioning: start fresh from a tagged release
git reset -q --hard "$(git rev-list --max-parents=0 HEAD)"
git tag v1.2.3

commit "docs: update readme"
expect_eq "docs only: no release" "$(next_version)" ""

commit "fix: correct rounding"
expect_eq "fix: patch release" "$(next_version)" "1.2.4"

commit "perf: faster reads"
expect_eq "perf: still a patch release" "$(next_version)" "1.2.4"

commit "feat(menu): add disk activity"
expect_eq "feat: minor release" "$(next_version)" "1.3.0"

notes=$(cat notes.md)
expect_contains "notes list features with scope" "$notes" "- **menu:** add disk activity"
expect_contains "notes list fixes" "$notes" "- correct rounding"
if grep -qF "## Install" notes.md; then fail "notes leave out install steps"; else pass "notes leave out install steps"; fi
if grep -qF "update readme" notes.md; then fail "notes leave out docs commits"; else pass "notes leave out docs commits"; fi

commit "refactor!: rename settings keys"
expect_eq "! makes a major release" "$(next_version)" "2.0.0"
expect_contains "notes list breaking changes" "$(cat notes.md)" "## Breaking changes"

git tag v2.0.0
git commit -q --allow-empty -m "fix: handle sleep" -m "BREAKING CHANGE: drops macOS 13"
expect_eq "BREAKING CHANGE footer makes a major release" "$(next_version)" "3.0.0"

git tag v3.0.0
commit "feat: one"
commit "fix: two"
expect_eq "highest bump wins" "$(next_version)" "3.1.0"

# No tags at all: the first release is 1.0.0, whatever the commits
git tag -d v1.2.3 v2.0.0 v3.0.0 >/dev/null
git reset -q --hard "$(git rev-list --max-parents=0 HEAD)"
commit "docs: first"
expect_eq "docs without tags still make the first release, 1.0.0" "$(next_version)" "1.0.0"
expect_contains "first release notes say so" "$(cat notes.md)" "First release."
commit "feat: second"
expect_eq "feat without tags is still 1.0.0" "$(next_version)" "1.0.0"

# check-commits
git tag v4.0.0
commit "docs: fine"
if tools/check-commits.sh v4.0.0 HEAD >/dev/null; then pass "check passes on good commits"; else fail "check passes on good commits"; fi
git commit -q --allow-empty --no-verify -m "bad message"
if tools/check-commits.sh v4.0.0 HEAD >/dev/null; then fail "check fails on a bad commit"; else pass "check fails on a bad commit"; fi
if tools/check-commits.sh 0000000000000000000000000000000000000000 HEAD~1 >/dev/null; then
    pass "unknown start falls back to the last tag"
else
    fail "unknown start falls back to the last tag"
fi

echo
echo "$passed passed, $failed failed"
[[ $failed == 0 ]]
