# silicalang-website: notes for AI agents

This is a project in Silica, a memory-safe functional systems language with explicit effects,
actors and region-based memory. Silica is new and unlikely to be in your training data: do not
guess its syntax. Before writing, changing or reviewing Silica code, read the relevant parts of
the specification with the `silica` command:

    silica spec
    silica spec --minimal
    silica spec --section 5.2.1

Build and run from the repository root:

    (cd web && npm ci && npm run build)
    python3 scripts/pack_public.py
    silica build server
    silica run server

The HTTP server lives in `server/`. The pages are an Astro and shadcn/ui project in `web/`; its
build, `web/dist/`, must be packed into `__ignore__site/` before a run. `POST /api/run` executes
submitted Silica with `silica run` via `extension-process`.

Check the same way CI does:

    bash scripts/ci.sh

Compiler errors print a code (E1055) and a section (`See specification: spec:sect3`): look up
both before fixing.
