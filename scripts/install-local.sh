#!/bin/bash
# Personal build: package this checkout for Linux and install it over
# ~/.local/share/omamail/Omamail, then start it again in the background.
# The official install is kept once as Omamail.upstream-* the first time.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
nsh package --target linux -o "$out"

dest="$HOME/.local/share/omamail"
bin="$dest/Omamail/Omamail"
pkill -xf "$bin.*" || true
for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -xf "$bin.*" >/dev/null || break; sleep 0.5; done
rm -rf "$dest/Omamail"
cp -a "$out/Omamail" "$dest/Omamail"

setsid uwsm-app -- "$bin" --background >/dev/null 2>&1 < /dev/null &
echo "Installed $(git rev-parse --short HEAD) to $dest/Omamail, running in the background."
