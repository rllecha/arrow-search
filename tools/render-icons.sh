#!/usr/bin/env bash
# Renders icon.svg into every icon-<size>.png named in manifest.json.
# Needs ffmpeg and a Chromium browser: Playwright's is found on its own, or set CHROME=<binary>.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${CHROME:-}" ]; then
  for c in "$HOME"/Library/Caches/ms-playwright/chromium-*/*/*.app/Contents/MacOS/* \
           "$HOME"/.cache/ms-playwright/chromium-*/*/chrome; do
    if [ -x "$c" ]; then CHROME=$c; fi
  done
fi
[ -n "${CHROME:-}" ] || { echo "No browser found; set CHROME=<binary>" >&2; exit 1; }

tmp=$(mktemp -d)
pid=
trap '[ -z "$pid" ] || kill "$pid" 2>/dev/null || true; rm -rf "$tmp" 2>/dev/null || true' EXIT

for size in $(grep -oE 'icon-[0-9]+\.png' manifest.json | grep -oE '[0-9]+'); do
  echo "<!doctype html><body style='margin:0'><img src='file://$PWD/icon.svg' width=$size height=$size style='display:block'>" > "$tmp/icon.html"
  "$CHROME" --headless=new --user-data-dir="$tmp/profile" --no-first-run --hide-scrollbars \
    --force-device-scale-factor=1 --default-background-color=00000000 --allow-file-access-from-files \
    --window-size=600,600 --screenshot="$tmp/$size.png" "file://$tmp/icon.html" > "$tmp/log" 2>&1 &
  pid=$!
  # Chrome sometimes stays open after the screenshot, so don't wait for it forever
  for _ in $(seq 40); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.5
  done
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  pid=
  [ -s "$tmp/$size.png" ] || { cat "$tmp/log" >&2; exit 1; }
  # A window can't be as small as an icon, so crop it out of the corner
  ffmpeg -v error -y -i "$tmp/$size.png" -vf "crop=$size:$size:0:0" -frames:v 1 -pix_fmt rgba -update 1 "icon-$size.png"
  echo "Rendered icon-$size.png"
done
