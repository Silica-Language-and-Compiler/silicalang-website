import { EXTENSIONS } from "./extensions.ts";

export const GITHUB = "https://github.com/Silica-Language-and-Compiler";
export const DOCS = "https://silica-language-and-compiler.github.io/silica";
export const SPEC = `${GITHUB}/silica/blob/main/compiler/design_documents/silica-specification.md`;
/** deploy/Caddyfile redirects /install.sh to the latest silica-cli release. */
export const INSTALL = "curl -fsSL https://silicalang.org/install.sh | bash";

export interface NavLink {
  title: string;
  href: string;
  description: string;
}

export const LEARN: NavLink[] = [
  {
    title: "Silica for Programmers",
    href: `${DOCS}/learn-silica/`,
    description: "A short introduction if you already write software.",
  },
  {
    title: "Learn to Program",
    href: `${DOCS}/learn-programming/`,
    description: "Start here if you have never written a program.",
  },
  {
    title: "Design Principles",
    href: `${DOCS}/design-principles/`,
    description: "The choices the language is built around.",
  },
  {
    title: "Language Specification",
    href: SPEC,
    description: "The normative source: effects, regions, actors and FFI.",
  },
];

export const PROJECTS: NavLink[] = [
  {
    title: "Silica",
    href: `${GITHUB}/silica`,
    description:
      "The self-hosted compiler, the language specification, the standard library, tutorials, and trials.",
  },
  {
    title: "silica-cli",
    href: `${GITHUB}/silica-cli`,
    description:
      "The silica command. Downloads the latest released compiler, then builds and runs Silica programs.",
  },
  {
    title: "silica-examples",
    href: `${GITHUB}/silica-examples`,
    description:
      "Small, runnable programs, from hello-world to a key-value server and supervised workers.",
  },
  {
    title: "Project BEES",
    href: `${GITHUB}/project-bees`,
    description:
      "A security and node-management extension. Its example extensions let apps written in other languages become nodes in a network of Silica nodes.",
  },
  {
    title: "to-silica",
    href: `${GITHUB}/to-silica`,
    description:
      "The officially tracked transpilers from other languages to Silica, sharing one contract. Project BEES is one of their targets.",
  },
  {
    title: "The Tao of Silica",
    href: `${GITHUB}/The-Tao-of-Silica`,
    description:
      "A book, for human readers, on the path that led to Silica and the ideas behind it.",
  },
];

export const isExternal = (href: string) => href.startsWith("http");

/**
 * Menu links for the extensions. `published` names the ones this build has a page for; the
 * READMEs come from sibling checkouts, so a build without them links to GitHub instead.
 */
export function extensionLinks(published: string[]): NavLink[] {
  return EXTENSIONS.map(({ name, repo, summary }) => ({
    title: name,
    href: published.includes(name) ? `/extensions/${name}/` : `${GITHUB}/${repo}`,
    description: summary,
  }));
}
