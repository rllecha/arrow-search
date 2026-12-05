# Shared Conventional Commits rules, sourced by the commit-msg hook and CI.
# https://www.conventionalcommits.org

COMMIT_TYPES="feat|fix|perf|refactor|docs|style|test|build|ci|chore|revert"
COMMIT_PATTERN="^($COMMIT_TYPES)(\([[:alnum:]._/-]+\))?!?: [^ ].*"

# True if a commit subject follows the format. Git's own merge and revert
# messages are allowed too.
is_conventional() {
    [[ $1 =~ $COMMIT_PATTERN ]] || [[ $1 =~ ^Merge\  ]] || [[ $1 =~ ^Revert\ \" ]]
}

commit_format_help() {
    cat <<HELP
Commit messages must follow Conventional Commits:

    <type>(<optional scope>): <description>

Types: ${COMMIT_TYPES//|/, }

Examples:
    feat: support Bing results                  (new version: 1.2.0 -> 1.3.0)
    fix(google): skip hidden map previews       (new version: 1.2.0 -> 1.2.1)
    feat!: remove the images toggle             (new version: 1.2.0 -> 2.0.0)
    docs: explain the release process           (no new release)
HELP
}
