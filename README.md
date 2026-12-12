# silicalang.org

The public website for [Silica](https://github.com/Silica-Language-and-Compiler/silica), at silicalang.org. The HTTP server, the static pages, and the playground are all Silica. There is no other application process.

The copy and look come from the organization GitHub Pages site [`Silica-Language-and-Compiler.github.io`](https://github.com/Silica-Language-and-Compiler/Silica-Language-and-Compiler.github.io) (home, project status, CSS, JS, and icons), plus a playground that was not on that site.

`pack_public.py` also renders each sibling `extension-*/README.md` into `/extensions/<name>/` (fs, io, process, and the rest). Relative README links point at the GitHub repo.

It listens on `127.0.0.1:8080`. For a host that should accept other machines, change `listen_address()` in `dangerous_website.silica` to `"listen:any:8080"`.

## Run

Pack `public/` into storage backings, then start the server from this folder or from the `silica-lang` tree:

```console
$ python3 pack_public.py
$ silica run .
```

From the parent folder:

```console
$ python3 silicalang-website/pack_public.py
$ silica run silicalang-website
```

Open <http://127.0.0.1:8080>. The playground is `/playground.html`. It `POST`s the editor buffer to `/api/run`; the server writes a temporary `.silica` file under `/tmp/silica-www` and runs the installed `silica` CLI (`$HOME/.silica/bin/silica`). Combined stdout and stderr come back as JSON.

The first playground run compiles a program, so it can take tens of seconds. Runs share one worker and a queue of four; further requests get `429`. A run that has not finished in 60 seconds is reported as timed out.

## Layout

| Path | Role |
| ---- | ---- |
| `dangerous_website.silica` | TCP listener, sessions, static files, playground actor |
| `http.silica`, `site.silica`, `text.silica` | HTTP/1.1, the page cache, byte helpers |
| `playground.silica` | JSON answers and `process@:spawn` argument packing |
| `public/` | The site (org pages, assets, playground) |
| `pack_public.py` | Turns `public/` into `__ignore__site/*.sildat` |
| `silica.bom` | `process`, `io`, and `fs` extensions |

Silica has no file API: pages are read through `(:store)` carriers on the packed backings, the same way as `silica-examples/complex-web-server`.

## Playground API

`POST /api/run` with the program as the body (plain text, at most 32 KiB).

```json
{"ok":true,"status":2,"output":"Hello, world!\n","timed_out":false,"error":""}
```

`status` is the process exit status (`:ok` is 2). On failure `ok` is false and `error` explains why (empty program, busy queue, `silica` missing, and so on).
