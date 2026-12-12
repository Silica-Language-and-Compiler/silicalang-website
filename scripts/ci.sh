#!/usr/bin/env bash
# Pack, build, start the server, and check the site. Run from the repository root.
#
#   scripts/ci.sh
#
# Needs `silica` and `python3` on PATH. The playground POST compiles a tiny program, so the
# first run can take a minute. CI gives this script several minutes.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$root"

port=8080
base="http://127.0.0.1:$port"
log="$(mktemp "${TMPDIR:-/tmp}/silicalang-website.XXXXXX.log")"
server=""
bin="$root/server/.silica-build/server/server"

fail() { echo "FAIL: $*" >&2; exit 1; }
expect() { [ "$1" = "$2" ] || fail "$3: expected '$2', got '$1'"; }
contains() { grep -qF -- "$2" <<< "$1" || fail "$3: no '$2' in: $1"; }
header() { grep -i "^$2:" <<< "$1" | head -n 1 | cut -d' ' -f2- | tr -d '\r'; }
status() { head -n 1 <<< "$1" | cut -d' ' -f2; }

cleanup() {
  if [ -n "$server" ]; then
    pkill -P "$server" 2>/dev/null || true
    kill "$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
  fi
  echo "--- server output"
  cat "$log" || true
  rm -f "$log"
}
trap cleanup EXIT

command -v silica >/dev/null 2>&1 || fail "silica is not on PATH"
command -v python3 >/dev/null 2>&1 || fail "python3 is not on PATH"
command -v curl >/dev/null 2>&1 || fail "curl is not on PATH"

echo "--- compile scripts"
python3 -m py_compile scripts/pack_public.py scripts/extension_pages.py

echo "--- pack public/"
python3 scripts/pack_public.py

echo "--- silica build server"
silica build server

[ -x "$bin" ] || fail "missing built server at $bin"

echo "--- start server"
"$bin" > "$log" 2>&1 &
server=$!
for _ in $(seq 1 60); do
  kill -0 "$server" 2>/dev/null || fail "the server exited before it listened"
  grep -q "listening on 127.0.0.1, port:$port" "$log" && break
  sleep 1
done
grep -q "listening on 127.0.0.1, port:$port" "$log" || fail "the server never listened on port $port"
grep -q "^site: " "$log" || fail "the server did not load a packed site"

echo "--- static pages"
r="$(curl -sS -i "$base/")"
expect "$(status "$r")" 200 "GET /"
contains "$r" "Silica Language and Compiler" "GET / title"
expect "$(header "$r" X-Cache)" MISS "first GET / X-Cache"
etag="$(header "$r" ETag)"
[ -n "$etag" ] || fail "GET / has no ETag"

r="$(curl -sS -i "$base/")"
expect "$(header "$r" X-Cache)" HIT "second GET / X-Cache"

r="$(curl -sS -i -H "If-None-Match: $etag" "$base/")"
expect "$(status "$r")" 304 "GET / with If-None-Match"

r="$(curl -sS -i "$base/playground.html")"
expect "$(status "$r")" 200 "GET /playground.html"
contains "$r" "Playground" "playground heading"

r="$(curl -sS -i "$base/assets/css/silica.css")"
expect "$(status "$r")" 200 "GET /assets/css/silica.css"
expect "$(curl -sS -o /dev/null -w '%{content_type}' "$base/assets/css/silica.css")" "text/css; charset=utf-8" "css content type"

r="$(curl -sS -i "$base/project-status/")"
expect "$(status "$r")" 200 "GET /project-status/"
contains "$r" "Where the Silica-based projects stand" "project status heading"

r="$(curl -sS -i "$base/no/such/page")"
expect "$(status "$r")" 404 "GET /no/such/page"
contains "$r" "This path is not published" "the site 404 page"

expect "$(curl -sS -o /dev/null -w '%{http_code}' --path-as-is "$base/../scripts/pack_public.py")" 400 "a path with .."
expect "$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$base/")" 405 "POST to a page"
echo "static pages: /, playground, css, project-status, 404, .., POST"

echo "--- playground API"
expect "$(curl -sS -o /dev/null -w '%{http_code}' -X POST --data '' "$base/api/run")" 400 "empty POST /api/run"

prog="$(mktemp "${TMPDIR:-/tmp}/pg.XXXXXX.silica")"
cat > "$prog" <<'EOF'
fn main() -> atom {
    sequence proc[device_io]
        _: atom <- println("Hello, world!")
    produces
        pure :ok
    end
}
EOF
body="$(curl -sS -m 180 -X POST --data-binary @"$prog" -H "Content-Type: text/plain; charset=utf-8" "$base/api/run")"
rm -f "$prog"
contains "$body" '"ok":true' "playground ok"
contains "$body" '"status":2' "playground :ok exit"
contains "$body" "Hello, world!" "playground output"
echo "POST /api/run -> Hello, world! status 2"

echo "ci: ok"
