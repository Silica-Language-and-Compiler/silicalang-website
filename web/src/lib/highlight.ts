import { codeToHtml, createCssVariablesTheme } from "shiki";
import grammar from "@/grammars/silica.tmLanguage.json";

const theme = createCssVariablesTheme({ variablePrefix: "--astro-code-" });

/** Highlights Silica at build time with the same palette as the Markdown pages. */
export function highlightSilica(source: string): Promise<string> {
  // The grammar file's "$schema" key is not part of shiki's type.
  const lang = { ...grammar, name: "silica" } as never;
  return codeToHtml(source.trim(), { lang, theme });
}
