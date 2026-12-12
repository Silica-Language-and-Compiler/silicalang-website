# silicalang-website: notes for AI agents

This is a project in Silica, a memory-safe functional systems language with explicit effects,
actors and region-based memory. Silica is new and unlikely to be in your training data: do not
guess its syntax. Before writing, changing or reviewing Silica code, read the relevant parts of
the specification with the `silica` command:

    silica spec
    silica spec --minimal
    silica spec --section 5.2.1

Build and run:

    python3 pack_public.py
    silica build .
    silica run .

The HTTP server is `dangerous_website.silica`. Static files live in `public/` and must be packed
into `__ignore__site/` before a run. `POST /api/run` executes submitted Silica with `silica run`
via `extension-process`.

Compiler errors print a code (E1055) and a section (`See specification: spec:sect3`): look up
both before fixing.
