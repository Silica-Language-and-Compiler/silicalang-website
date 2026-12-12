import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineCollection } from "astro:content";
import type { Loader } from "astro/loaders";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { EXTENSIONS } from "./data/extensions";
import { prepareReadme, finishReadme } from "./lib/readme";

/**
 * Renders each sibling extension-*\/README.md. A checkout without those siblings (CI, for one)
 * gets an empty collection, and the menus link to GitHub instead.
 */
function extensionReadmes(): Loader {
  return {
    name: "extension-readmes",
    async load({ store, config, parseData, renderMarkdown, watcher, logger }) {
      const tree = fileURLToPath(new URL("../../", config.root));
      const paths = new Map(EXTENSIONS.map((e) => [`${tree}${e.repo}/README.md`, e]));

      const read = async (path: string) => {
        const extension = paths.get(path)!;
        const source = readFileSync(path, "utf8");
        const rendered = await renderMarkdown(prepareReadme(source));
        const html = finishReadme(rendered.html, extension.repo);
        store.set({
          id: extension.name,
          data: await parseData({ id: extension.name, data: { ...extension } }),
          rendered: { ...rendered, html },
        });
      };

      store.clear();
      for (const path of paths.keys()) {
        if (existsSync(path)) await read(path);
      }
      if (store.keys().length === 0) {
        logger.warn("no sibling extension-* checkouts: their pages are skipped");
      }

      watcher?.add([...paths.keys()].filter((path) => existsSync(path)));
      watcher?.on("change", (path) => {
        if (paths.has(path)) void read(path);
      });
    },
  };
}

export const collections = {
  extensions: defineCollection({
    loader: extensionReadmes(),
    schema: z.object({ name: z.string(), repo: z.string(), summary: z.string() }),
  }),
  docs: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/content" }),
    schema: z.object({ title: z.string(), description: z.string(), updated: z.string() }),
  }),
};
