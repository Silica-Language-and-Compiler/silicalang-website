#!/usr/bin/env bash
# Packs a release for deploy/silicalang-deploy: the built server, the packed site and the commit.
# Run from the repository root on Linux x86-64, after scripts/ci.sh has built all three.
#
#   scripts/release.sh <commit> <out.tar.gz> [server binary]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
revision="$1"
out="$2"
server="${3:-$root/server/.silica-build/server/server}"

[ -x "$server" ] || { echo "release: no built server at $server" >&2; exit 1; }
[ -f "$root/__ignore__site/manifest.sildat" ] || { echo "release: the site is not packed" >&2; exit 1; }

staging="$(mktemp -d "${TMPDIR:-/tmp}/silicalang-release.XXXXXX")"
trap 'rm -rf "$staging"' EXIT
cp "$server" "$staging/server"
cp -R "$root/__ignore__site" "$staging/__ignore__site"
printf '%s' "$revision" > "$staging/REVISION"
# COPYFILE_DISABLE keeps macOS from adding its own metadata files.
COPYFILE_DISABLE=1 tar -czf "$out" -C "$staging" server __ignore__site REVISION
echo "$out: $(wc -c < "$out" | tr -d ' ') bytes, $revision"
