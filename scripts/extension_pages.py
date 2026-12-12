"""Turn sibling extension README.md files into HTML pages under public/extensions/."""

from __future__ import annotations

import html
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUBLIC = os.path.join(ROOT, "public")
# Local silica-lang checkout (sibling extension-* repos). Missing in CI; those pages are skipped.
TREE = os.path.dirname(ROOT)
GITHUB = "https://github.com/Silica-Language-and-Compiler"

# Short install name, repository folder. First in the menu is fs.
EXTENSIONS = [
    ("fs", "extension-fs"),
    ("io", "extension-io"),
    ("process", "extension-process"),
    ("path", "extension-path"),
    ("math", "extension-math"),
    ("test", "extension-test"),
    ("example", "extension-example"),
    ("fs-touch", "extension-fs-touch"),
]

ALERTS = {"NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"}


def readme_path(repo: str) -> str:
    return os.path.join(TREE, repo, "README.md")


def extension_sources() -> list[tuple[str, str, str]]:
    found = []
    for name, repo in EXTENSIONS:
        path = readme_path(repo)
        if os.path.isfile(path):
            found.append((name, repo, path))
    return found


def rewrite_url(url: str, repo: str) -> str:
    if url.startswith(("http://", "https://", "/", "#", "mailto:")):
        return url
    if url.startswith("./"):
        url = url[2:]
    leaf = os.path.basename(url.rstrip("/"))
    known_files = {"LICENSE", "NOTICE", "Makefile", "Dockerfile", "CONTRIBUTING"}
    if url.endswith("/"):
        kind = "tree"
    elif "." in leaf or leaf in known_files:
        kind = "blob"
    else:
        kind = "tree"
    return f"{GITHUB}/{repo}/{kind}/main/{url}"


def inline(text: str, repo: str) -> str:
    out: list[str] = []
    i = 0
    n = len(text)
    while i < n:
        if text[i] == "`":
            j = text.find("`", i + 1)
            if j < 0:
                out.append(html.escape(text[i:]))
                break
            out.append(f"<code>{html.escape(text[i + 1:j])}</code>")
            i = j + 1
            continue
        if text.startswith("**", i):
            j = text.find("**", i + 2)
            if j < 0:
                out.append("**")
                i += 2
                continue
            out.append(f"<strong>{inline(text[i + 2:j], repo)}</strong>")
            i = j + 2
            continue
        if text[i] == "[":
            close = text.find("]", i + 1)
            if close > i and close + 1 < n and text[close + 1] == "(":
                end = text.find(")", close + 2)
                if end > close:
                    label = text[i + 1:close]
                    href = html.escape(rewrite_url(text[close + 2:end].strip(), repo), quote=True)
                    out.append(f'<a href="{href}">{inline(label, repo)}</a>')
                    i = end + 1
                    continue
        out.append(html.escape(text[i]))
        i += 1
    return "".join(out)


def slug(text: str) -> str:
    plain = re.sub(r"<[^>]+>", "", text)
    plain = html.unescape(plain).lower()
    plain = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")
    return plain or "section"


def heading_level(line: str) -> int | None:
    m = re.match(r"^(#{1,6})\s+(.*)$", line)
    if not m:
        return None
    return len(m.group(1))


def is_fence(line: str) -> bool:
    return line.startswith("```")


def is_table_sep(line: str) -> bool:
    return bool(re.match(r"^\s*\|?\s*:?-{3,}", line))


def is_list_item(line: str) -> re.Match[str] | None:
    return re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", line)


def is_quote(line: str) -> bool:
    return line.startswith(">")


def split_cells(line: str) -> list[str]:
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    return [c.strip() for c in s.split("|")]


def parse_blocks(md: str) -> list[tuple]:
    lines = md.replace("\r\n", "\n").split("\n")
    i = 0
    n = len(lines)
    blocks: list[tuple] = []

    def start_block(line: str) -> bool:
        return bool(
            is_fence(line)
            or heading_level(line)
            or is_quote(line)
            or is_list_item(line)
            or (line.startswith("|") and i + 1 < n and is_table_sep(lines[i + 1]))
        )

    while i < n:
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if is_fence(line):
            lang = line[3:].strip()
            i += 1
            body: list[str] = []
            while i < n and not is_fence(lines[i]):
                body.append(lines[i])
                i += 1
            if i < n:
                i += 1
            blocks.append(("code", lang, "\n".join(body)))
            continue
        level = heading_level(line)
        if level is not None:
            blocks.append(("h", level, line.split(" ", 1)[1].strip()))
            i += 1
            continue
        if line.startswith("|") and i + 1 < n and is_table_sep(lines[i + 1]):
            header = split_cells(line)
            i += 2
            rows: list[list[str]] = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_cells(lines[i]))
                i += 1
            blocks.append(("table", header, rows))
            continue
        if is_quote(line):
            q: list[str] = []
            while i < n and (is_quote(lines[i]) or (q and not lines[i].strip())):
                if is_quote(lines[i]):
                    q.append(re.sub(r"^>\s?", "", lines[i]))
                else:
                    q.append("")
                i += 1
            while q and not q[-1].strip():
                q.pop()
            kind = None
            if q and re.match(r"^\[!([A-Z]+)\]\s*$", q[0].strip()):
                kind = q[0].strip()[2:-1]
                q = q[1:]
            blocks.append(("quote", kind, "\n".join(q)))
            continue
        if is_list_item(line):
            items: list[tuple[int, str]] = []
            while i < n:
                m = is_list_item(lines[i])
                if not m:
                    break
                indent = len(m.group(1).replace("\t", "    "))
                text = m.group(3)
                i += 1
                while i < n and lines[i].strip() and not start_block(lines[i]) and not is_list_item(lines[i]):
                    text += " " + lines[i].strip()
                    i += 1
                items.append((indent, text))
            blocks.append(("list", items))
            continue
        para = [line.strip()]
        i += 1
        while i < n and lines[i].strip() and not start_block(lines[i]):
            para.append(lines[i].strip())
            i += 1
        blocks.append(("p", " ".join(para)))
    return blocks


def quote_inner(md: str, repo: str) -> str:
    return "\n".join(render_blocks(parse_blocks(md), repo))


def render_list(items: list[tuple[int, str]], repo: str) -> str:
    out: list[str] = []

    def walk(start: int, base: int) -> int:
        out.append("<ul>")
        i = start
        while i < len(items):
            indent, text = items[i]
            if indent < base:
                break
            if indent > base:
                i = walk(i, indent)
                continue
            j = i + 1
            out.append(f"<li>{inline(text, repo)}")
            if j < len(items) and items[j][0] > indent:
                j = walk(j, items[j][0])
            out.append("</li>")
            i = j
        out.append("</ul>")
        return i

    if not items:
        return ""
    walk(0, items[0][0])
    return "".join(out)


def render_blocks(blocks: list[tuple], repo: str) -> list[str]:
    parts: list[str] = []
    used: dict[str, int] = {}
    for b in blocks:
        kind = b[0]
        if kind == "h":
            _, level, text = b
            body = inline(text, repo)
            sid = slug(text)
            n = used.get(sid, 0)
            used[sid] = n + 1
            if n:
                sid = f"{sid}-{n + 1}"
            parts.append(f'<h{level} id="{html.escape(sid, True)}">{body}</h{level}>')
        elif kind == "p":
            parts.append(f"<p>{inline(b[1], repo)}</p>")
        elif kind == "code":
            lang, body = b[1], b[2]
            cls = f' class="language-{html.escape(lang, True)}"' if lang else ""
            parts.append(f"<pre><code{cls}>{html.escape(body)}\n</code></pre>")
        elif kind == "table":
            _, header, rows = b
            thead = "".join(f"<th>{inline(c, repo)}</th>" for c in header)
            body_rows = []
            for row in rows:
                cells = "".join(f"<td>{inline(c, repo)}</td>" for c in row)
                body_rows.append(f"<tr>{cells}</tr>")
            parts.append(
                "<table><thead><tr>"
                + thead
                + "</tr></thead><tbody>"
                + "".join(body_rows)
                + "</tbody></table>"
            )
        elif kind == "quote":
            _, alert, inner = b
            rendered = quote_inner(inner, repo)
            if alert and alert in ALERTS:
                parts.append(
                    f'<div class="callout callout-{alert.lower()}">{rendered}</div>'
                )
            else:
                parts.append(f"<blockquote>{rendered}</blockquote>")
        elif kind == "list":
            parts.append(render_list(b[1], repo))
    return parts


def markdown_html(md: str, repo: str) -> str:
    return "\n".join(render_blocks(parse_blocks(md), repo))


def nav_links() -> str:
    items = "\n".join(
        f'            <a href="/extensions/{name}/">{html.escape(name)}</a>'
        for name, _repo in EXTENSIONS
        if os.path.isfile(readme_path(_repo))
    )
    return f"""        <details class="nav-links">
          <summary>Links</summary>
          <div class="nav-links-menu">
            <a href="https://github.com/Silica-Language-and-Compiler/silica">Silica</a>
            <a href="https://github.com/Silica-Language-and-Compiler/The-Tao-of-Silica">The Tao</a>
            <a href="https://github.com/Silica-Language-and-Compiler/silica-cli">CLI</a>
            <a href="https://github.com/Silica-Language-and-Compiler/silica-examples">Examples</a>
            <a href="https://github.com/Silica-Language-and-Compiler/project-bees">BEES</a>
            <a href="https://github.com/Silica-Language-and-Compiler/to-silica">to-silica</a>
          </div>
        </details>
        <details class="nav-links">
          <summary>Extensions</summary>
          <div class="nav-links-menu">
{items}
          </div>
        </details>
        <a href="https://silica-language-and-compiler.github.io/silica/">Docs</a>
        <a href="/playground.html">Playground</a>"""


def page(title: str, description: str, canonical: str, body: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{html.escape(canonical, True)}">
  <meta property="og:image" content="/silica_icon_small.png">
  <meta name="twitter:card" content="summary">
  <link rel="canonical" href="{html.escape(canonical, True)}">
  <link rel="icon" href="/silica_icon_small.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap">
  <link rel="stylesheet" href="/assets/css/silica.css">
</head>
<body>
  <a class="skip-link" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="site-header-in">
      <a class="site-logo" href="/">Silica Language and Compiler</a>
      <nav class="site-nav" aria-label="Site">
{nav_links()}
      </nav>
    </div>
  </header>
  <main class="site-main">
    <div class="site-layout">
      <aside class="toc" id="toc" hidden>
        <p class="toc-title">On this page</p>
        <nav class="toc-nav" id="toc-nav" aria-label="On this page"></nav>
      </aside>
      <div class="content" id="content">
{body}
      </div>
    </div>
  </main>
  <footer class="site-footer">
    <div class="site-footer-in">
      <p class="footer-motto">Secure by default at compile time &mdash; fail soft, never fail silent</p>
      <p class="footer-meta">
        <a href="https://github.com/Silica-Language-and-Compiler">GitHub organization</a> &middot;
        <a href="https://silica-language-and-compiler.github.io/silica/">Silica documentation</a> &middot;
        <a href="https://github.com/Silica-Language-and-Compiler/silica/blob/main/CONTRIBUTING.md">Contributing</a>
      </p>
    </div>
  </footer>
  <script src="/assets/js/site.js" defer></script>
</body>
</html>
"""


def first_paragraph(md: str) -> str:
    for block in parse_blocks(md):
        if block[0] == "p":
            plain = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", block[1])
            plain = re.sub(r"[*`#]", "", plain)
            return plain.strip()[:180]
    return "A Silica extension."


def write_extension_pages() -> list[str]:
    dest_root = os.path.join(PUBLIC, "extensions")
    os.makedirs(dest_root, exist_ok=True)
    keep = set()
    written = []
    for name, repo, path in extension_sources():
        md = open(path, encoding="utf-8").read()
        body = markdown_html(md, repo)
        title = f"{name} · Silica extensions"
        desc = first_paragraph(md)
        html_page = page(title, desc, f"https://silicalang.org/extensions/{name}/", body)
        folder = os.path.join(dest_root, name)
        os.makedirs(folder, exist_ok=True)
        out = os.path.join(folder, "index.html")
        if not (os.path.isfile(out) and open(out, encoding="utf-8").read() == html_page):
            with open(out, "w", encoding="utf-8") as f:
                f.write(html_page)
        keep.add(name)
        written.append(name)
    if os.path.isdir(dest_root):
        for name in os.listdir(dest_root):
            if name not in keep:
                stale = os.path.join(dest_root, name, "index.html")
                if os.path.isfile(stale):
                    os.remove(stale)
    return written
