import { GITHUB } from "../data/site.ts";

/** Drops the leading `# extension-x` title: the page prints its own heading. */
export function prepareReadme(markdown: string): string {
  return markdown.replace(/^\s*# .*\n+/, "");
}

/** README links are relative to its repository; point them at GitHub. */
export function rewriteHref(href: string, repo: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return href;
  const path = href.replace(/^\.\//, "");
  const leaf = path.split("#")[0].split("/").pop() ?? "";
  const isFile = leaf.includes(".") || ["LICENSE", "NOTICE", "Makefile", "Dockerfile"].includes(leaf);
  return `${GITHUB}/${repo}/${isFile ? "blob" : "tree"}/main/${path}`;
}

/** Wide tables scroll inside their own box instead of widening the page. */
export function wrapTables(html: string): string {
  return html
    .replaceAll("<table>", '<div class="table-wrap"><table>')
    .replaceAll("</table>", "</table></div>");
}

/** GitHub's `> [!NOTE]` alerts, which Markdown renders as plain block quotes. */
function callouts(html: string): string {
  return html.replace(
    /<blockquote>\s*<p>\[!([A-Z]+)\]\s*(?:<\/p>)?([\s\S]*?)<\/blockquote>/g,
    (_all, kind: string, rest: string) => {
      const title = kind[0] + kind.slice(1).toLowerCase();
      const body = rest.trimStart().startsWith("<") && !/^\s*<(strong|a|code|em)\b/.test(rest) ? rest : `<p>${rest}`;
      return `<div class="callout" data-kind="${kind.toLowerCase()}"><p class="callout-title">${title}</p>${body}</div>`;
    },
  );
}

export function finishReadme(html: string, repo: string): string {
  const linked = html.replace(/(<a\b[^>]*?\shref=")([^"]*)"/g, (_all, start: string, href: string) => {
    return `${start}${rewriteHref(href, repo)}"`;
  });
  return wrapTables(callouts(linked));
}
