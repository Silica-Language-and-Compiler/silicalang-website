import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const silicaGrammar = JSON.parse(
  readFileSync(new URL("./src/grammars/silica.tmLanguage.json", import.meta.url), "utf8"),
);

export default defineConfig({
  site: "https://silicalang.org",
  // Keep the published URLs: /playground.html is a file, /project-status/ is a folder.
  build: { format: "preserve" },
  integrations: [react()],
  markdown: {
    shikiConfig: {
      theme: "css-variables",
      langs: [{ ...silicaGrammar, name: "silica" }],
    },
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      // `astro dev` serves the pages; the Silica server still runs the playground's programs.
      proxy: { "/api": "http://127.0.0.1:8080" },
    },
  },
});
