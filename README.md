# silicalang.org

The public website for [Silica](https://github.com/Silica-Language-and-Compiler/silica), at silicalang.org. The HTTP server and the playground are Silica; there is no other application process. The pages are built ahead of time with [Astro](https://astro.build) and [shadcn/ui](https://ui.shadcn.com) into static files that the server reads.

Each extension's page is rendered from its sibling checkout, `../extension-*/README.md`. A checkout without those siblings skips the pages and links to GitHub instead.

It listens on `127.0.0.1:8080`. For a host that should accept other machines, change `listen_address()` in `server/dangerous_website.silica` to `"listen:any:8080"`.

## Run

From this folder:

```console
$ (cd web && npm ci && npm run build)
$ python3 scripts/pack_public.py
$ silica run server
```

Building the site needs Node 22.18 or later.

Open <http://127.0.0.1:8080>. The playground is `/playground.html`. It `POST`s the editor buffer to `/api/run`; the server writes a temporary `.silica` file under `/tmp/silica-www` and runs the installed `silica` CLI (`$HOME/.silica/bin/silica`). Combined stdout and stderr come back as JSON.

The first playground run compiles a program, so it can take tens of seconds. Runs share one worker and a queue of four; further requests get `429`. A run that has not finished in 60 seconds is reported as timed out.

### Working on the pages

```console
$ silica run server          # in one terminal: runs the playground's programs
$ cd web && npm run dev      # in another: http://localhost:4321, reloads as you edit
```

| To change | Edit |
| --------- | ---- |
| The home page | `web/src/pages/index.astro` |
| The project status page | `web/src/content/project-status.md` |
| Menu, footer and search links | `web/src/data/site.ts` |
| The list of extensions | `web/src/data/extensions.ts` |
| Playground examples | a file in `web/src/examples/`, listed in `web/src/data/examples.ts` |
| Colours and fonts | `web/src/styles/global.css` |

The falling sand example calls SSE2 instructions, because the production server is x86-64. On an ARM machine the playground rejects it with E2220 until each `sse2_` is replaced by `neon_`; `scripts/ci.sh` does that for its own run.

Add shadcn components with `npx shadcn@latest add <name>` in `web/`. Light and dark follow the browser's setting.

## Layout

| Path | Role |
| ---- | ---- |
| `server/` | Silica HTTP server (`dangerous_website.silica` and helpers, `silica.bom`) |
| `web/` | The site: Astro pages, shadcn/ui components, the playground. Builds into `web/dist/` |
| `scripts/pack_public.py` | Turns `web/dist/` into `__ignore__site/*.sildat` |
| `scripts/ci.sh` | Build the site, run the examples, pack, start the server, and check pages plus `/api/run` |
| `scripts/release.sh` | Packs a release for the server |
| `deploy/` | What runs on the production server, and the script that sets it up |
| `.github/workflows/ci.yml` | Runs `scripts/ci.sh` on Linux x86-64, then deploys `main` |

Silica has no file API: pages are read through `(:store)` carriers on the packed backings, the same way as `silica-examples/complex-web-server`.

## Check

```console
$ bash scripts/ci.sh
```

## Deploy

Every push to `main` that passes CI is deployed. The `deploy` job sends the release (the server binary, the packed pages and the commit) over SSH; the server installs it, restarts, and puts the previous release back if the new one does not answer. To deploy the current `main` again, run the CI workflow by hand from the Actions tab.

The site runs without containers on one Ubuntu 24.04 x86-64 machine:

| Part | What it does |
| ---- | ------------ |
| Caddy (`deploy/Caddyfile`) | HTTPS certificates, compression and caching, in front of the Silica server |
| `silicalang.service` | Runs `/srv/silicalang/current/server` as the user `silicalang` and restarts it when it stops |
| `deploy/silica-sandbox` | Runs each playground program in its own sandbox: no network, a read-only system, and limits on time, memory, disk and processes |
| `deploy/silicalang-deploy` | Installs a release. It is the only command the pipeline's key can run. The last five releases are kept in `/srv/silicalang/releases` |

The droplet has too little memory to compile the server, so builds happen on GitHub.

To set up a server, to apply a change to a file in `deploy/`, or to update the playground's Silica compiler (a deploy does none of these):

```console
$ rsync -a deploy/ root@<server>:/root/silicalang-deploy/
$ ssh root@<server> /root/silicalang-deploy/provision.sh
```

A new server also needs the pipeline's public key, as the argument of `provision.sh`. The GitHub environment `production` holds the secret `DEPLOY_SSH_KEY` and the variables `DEPLOY_HOST` and `DEPLOY_KNOWN_HOSTS`.

To look at the running site: `journalctl -u silicalang -f` and `systemctl status silicalang`.

## Playground API

`POST /api/run` with the program as the body (plain text, at most 32 KiB).

```json
{"ok":true,"status":2,"output":"Hello, world!\n","timed_out":false,"error":""}
```

`status` is the process exit status (`:ok` is 2). On failure `ok` is false and `error` explains why (empty program, busy queue, `silica` missing, and so on).
