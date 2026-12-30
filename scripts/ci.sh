#!/usr/bin/env bash
# Build and pack the site, build and start the server, and check them. Run from the repository root.
#
#   scripts/ci.sh
#
# Needs `silica`, `python3` and `npm` (Node 22.18 or later) on PATH. The playground POST compiles a tiny program, so the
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
command -v npm >/dev/null 2>&1 || fail "npm is not on PATH"

echo "--- compile scripts"
python3 -m py_compile scripts/pack_public.py

echo "--- build web/"
(
  cd web
  export ASTRO_TELEMETRY_DISABLED=1
  npm ci
  npm test
  npm run build
)

echo "--- run the playground examples"
examples="$(mktemp -d "${TMPDIR:-/tmp}/pg-examples.XXXXXX")"
cp web/src/examples/*.silica "$examples/"
# sand.silica calls SSE2 instructions, for the production server. NEON has the same ones for ARM.
case "$(uname -m)" in
  arm64 | aarch64) sed 's/sse2_/neon_/g' web/src/examples/sand.silica > "$examples/sand.silica" ;;
esac
for program in "$examples"/*.silica; do
  name="$(basename "$program")"
  code=0
  silica run "$program" > "$examples/out.txt" 2>&1 || code=$?
  # 0 is a successful `main() -> int64`; 2 is the :ok of a `main() -> atom`.
  [ "$code" = 0 ] || [ "$code" = 2 ] || { cat "$examples/out.txt" >&2; fail "example $name: exit $code"; }
  echo "$name: exit $code"
done
rm -rf "$examples"

echo "--- pack web/dist/"
python3 scripts/pack_public.py

echo "--- silica build server"
silica build server

[ -x "$bin" ] || fail "missing built server at $bin"

# Silica's 128 KiB thread stacks are too small for this server on Linux: deploy/thread-stack.c says
# why, and adds the room. The production service loads it too.
preload=()
if [ "$(uname -s)" = Linux ]; then
  shim="$(mktemp -d "${TMPDIR:-/tmp}/thread-stack.XXXXXX")/thread-stack.so"
  cc -Wall -Wextra -Werror -shared -fPIC -O2 -o "$shim" deploy/thread-stack.c
  preload=(env "LD_PRELOAD=$shim")
fi

echo "--- start server"
# Same start as silica-examples/complex-web-server/ci.sh: `silica run` is the parent,
# the built binary is its child. After the build above this is a cache hit.
${preload[@]+"${preload[@]}"} silica run server > "$log" 2>&1 &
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

css="$(grep -o '/_astro/[^"]*\.css' web/dist/index.html | head -n 1)"
[ -n "$css" ] || fail "the home page links no stylesheet"
expect "$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$base$css")" "200 text/css; charset=utf-8" "GET $css"

# A font is the only binary file type the build adds: check that its bytes survive the packing.
font="$(cd web/dist && find _astro -name "*.woff2" | sort | head -n 1)"
expect "$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$base/$font")" "200 font/woff2" "GET /$font"
curl -sS "$base/$font" | cmp - "web/dist/$font" || fail "GET /$font: the bytes differ from the build"

expect "$(curl -sS -o /dev/null -w '%{http_code}' "$base/extensions/")" 200 "GET /extensions/"

r="$(curl -sS -i "$base/project-status/")"
expect "$(status "$r")" 200 "GET /project-status/"
contains "$r" "Where the Silica-based projects stand" "project status heading"

r="$(curl -sS -i "$base/no/such/page")"
expect "$(status "$r")" 404 "GET /no/such/page"
contains "$r" "This path is not published" "the site 404 page"

expect "$(curl -sS -o /dev/null -w '%{http_code}' --path-as-is "$base/../scripts/pack_public.py")" 400 "a path with .."
expect "$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$base/")" 405 "POST to a page"
echo "static pages: /, playground, css, font, extensions, project-status, 404, .., POST"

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
