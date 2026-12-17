#!/usr/bin/env bash
# Builds the GitHub Pages site into <dir>: the privacy policy at privacy/, and a
# home page that sends visitors to the repository.
# Renders PRIVACY.md with GitHub's Markdown API, so it needs gh, signed in
# (or GH_TOKEN set).
#   tools/build-pages.sh site
set -euo pipefail
cd "$(dirname "$0")/.."

out=${1:?usage: tools/build-pages.sh <dir>}
repo=$(gh repo view --json url -q .url)
rm -rf "$out"
mkdir -p "$out/privacy"

page() { # <title> <body html>
  cat <<EOF
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$1</title>
<style>
  :root { color-scheme: light dark; }
  body {
    max-width: 44rem; margin: 3rem auto; padding: 0 1.25rem;
    font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
  }
  h1 { font-size: 1.9rem; line-height: 1.25; }
  h2 { font-size: 1.3rem; margin-top: 2rem; }
  code { font-size: .9em; padding: .1em .3em; border-radius: 4px; background: rgba(127, 127, 127, .15); }
  a { color: #0b57d0; }
  @media (prefers-color-scheme: dark) { a { color: #a8c7fa; } }
</style>
</head>
<body>
$2
</body>
</html>
EOF
}

body=$(gh api markdown -f mode=gfm -f text="$(cat PRIVACY.md)")
page "Arrow Search · Privacy policy" "$body" > "$out/privacy/index.html"
page "Arrow Search" "<h1>Arrow Search</h1>
<p>Browse Google results with the arrow keys. See the <a href=\"$repo\">repository</a> and the <a href=\"privacy/\">privacy policy</a>.</p>" > "$out/index.html"
echo "Built $out"
