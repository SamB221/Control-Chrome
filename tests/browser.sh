#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
chrome=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
temp=$(mktemp -d)
node tests/browser.mjs "$temp/url" &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -rf "$temp"' EXIT
while [ ! -s "$temp/url" ]; do
    kill -0 "$server"
    sleep 0.1
done
for host in www old 'www?dark' 'old?dark'; do
    set --
    case "$host" in *dark) set -- --force-dark-mode ;; esac
    "$chrome" "$@" --headless --disable-background-networking --no-first-run \
        --user-data-dir="$temp/profile" --dump-dom "$(cat "$temp/url")/r/$host" > "$temp/result"
    grep -o '<title>[^<]*</title>' "$temp/result"
    grep -q '<title>PASS</title>' "$temp/result"
done
