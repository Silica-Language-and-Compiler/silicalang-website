import assert from "node:assert/strict";
import test from "node:test";
import { finishReadme, rewriteHref } from "./readme.ts";

const repo = "https://github.com/Silica-Language-and-Compiler/extension-fs";

test("relative links point at the repository", () => {
  assert.equal(rewriteHref("SPEC.md", "extension-fs"), `${repo}/blob/main/SPEC.md`);
  assert.equal(rewriteHref("./src", "extension-fs"), `${repo}/tree/main/src`);
  assert.equal(rewriteHref("LICENSE", "extension-fs"), `${repo}/blob/main/LICENSE`);
});

test("absolute links and anchors are left alone", () => {
  for (const href of ["https://example.com/a", "#use-it", "/playground.html", "mailto:a@example.com"]) {
    assert.equal(rewriteHref(href, "extension-fs"), href);
  }
});

test("GitHub alerts become callouts", () => {
  const html = "<blockquote>\n<p>[!IMPORTANT]\n<strong>Read</strong> this</p>\n</blockquote>";
  assert.match(finishReadme(html, "extension-fs"), /^<div class="callout" data-kind="important"><p class="callout-title">Important<\/p><p>/);
});
