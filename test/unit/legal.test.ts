// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  LEGAL_ASSETS,
  LEGAL_PAGES,
  buildLegalArtifacts,
  escapeHtml,
  renderLegalPage,
  renderMarkdown,
} from "../../scripts/legal";

const root = process.cwd();

describe("escapeHtml", () => {
  it("escapes every HTML-significant character", () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("renderMarkdown", () => {
  it("renders headings, paragraphs, emphasis, code, and links", () => {
    const html = renderMarkdown(
      [
        "# Title",
        "",
        "A **bold** and *soft* paragraph with `code` and [a link](https://example.com).",
        "",
        "## Section",
      ].join("\n"),
    );

    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<h2>Section</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>soft</em>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain('<a href="https://example.com">a link</a>');
  });

  it("renders bullet and ordered lists with wrapped continuation lines", () => {
    const html = renderMarkdown(
      ["- first item", "  continued", "- second", "", "1. one", "2. two"].join(
        "\n",
      ),
    );

    expect(html).toContain("<ul>");
    expect(html).toContain("<li>first item continued</li>");
    expect(html).toContain("<li>second</li>");
    expect(html).toContain("<ol>");
    expect(html).toContain("<li>one</li>");
  });

  it("renders fenced code without interpreting its contents", () => {
    const html = renderMarkdown(
      ["```text", "<not html> **not bold**", "```"].join("\n"),
    );

    expect(html).toContain('<code class="language-text">');
    expect(html).toContain("&lt;not html&gt; **not bold**");
    expect(html).not.toContain("<strong>");
  });

  it("escapes raw HTML in the source document", () => {
    const html = renderMarkdown("<script>alert('x')</script>");

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("shifts heading levels when asked", () => {
    expect(renderMarkdown("## Sub", { headingOffset: 1 })).toBe("<h3>Sub</h3>");
    expect(renderMarkdown("###### Deep", { headingOffset: 1 })).toBe(
      "<h6>Deep</h6>",
    );
  });
});

describe("legal artifacts", () => {
  it("declares the four legal pages and the five canonical copies", () => {
    expect(LEGAL_PAGES.map((page) => page.output)).toEqual([
      "legal/license.html",
      "legal/notice.html",
      "legal/disclaimer.html",
      "legal/third-party-notices.html",
    ]);
    expect(LEGAL_ASSETS.map((asset) => asset.output)).toEqual([
      "LICENSE",
      "NOTICE",
      "DISCLAIMER.md",
      "THIRD_PARTY_NOTICES.md",
      "mulish-OFL.txt",
    ]);
  });

  it("copies every canonical file into the artifact byte for byte", () => {
    const artifacts = new Map(
      buildLegalArtifacts(root).map((artifact) => [
        artifact.path,
        artifact.contents,
      ]),
    );

    for (const asset of LEGAL_ASSETS) {
      expect(artifacts.get(asset.output)).toBe(
        readFileSync(join(root, asset.source), "utf8"),
      );
    }
  });

  it("generates a readable page for each canonical document", () => {
    const artifacts = new Map(
      buildLegalArtifacts(root).map((artifact) => [
        artifact.path,
        artifact.contents,
      ]),
    );

    for (const page of LEGAL_PAGES) {
      const html = artifacts.get(page.output) ?? "";
      expect(html).toContain("<!doctype html>");
      expect(html).toContain('<html lang="en-CA">');
      expect(html).toContain(`<h1>${escapeHtml(page.title)}</h1>`);
      expect(html).toContain(`../${escapeHtml(page.source)}`);
      expect(html).not.toContain("<script");
    }

    const license = artifacts.get("legal/license.html") ?? "";
    expect(license).toContain("GNU GENERAL PUBLIC LICENSE");
    expect(license).toContain("Version 3, 29 June 2007");

    const notice = artifacts.get("legal/notice.html") ?? "";
    expect(notice).toContain("SPDX-License-Identifier");
    expect(notice).toContain('href="../LICENSE"');
    expect(notice).toContain('href="../DISCLAIMER.md"');
    expect(notice).toContain('href="../THIRD_PARTY_NOTICES.md"');
    expect(notice).toContain('href="../mulish-OFL.txt"');

    const disclaimer = artifacts.get("legal/disclaimer.html") ?? "";
    expect(disclaimer).toContain("Not Professional Advice");
    expect(disclaimer).toContain('href="../DISCLAIMER.md"');

    const notices = artifacts.get("legal/third-party-notices.html") ?? "";
    expect(notices).toContain("Runtime dependencies");
    expect(notices).toContain('href="../mulish-OFL.txt"');
    expect(notices).toContain('href="../LICENSE"');
  });

  it("renders text documents inside a preformatted block", () => {
    const page = LEGAL_PAGES.find((entry) => entry.id === "license");
    if (!page) throw new Error("missing license page");

    const html = renderLegalPage(page, "line <one>\nline two\n");
    expect(html).toContain('<pre class="legal-text">');
    expect(html).toContain("line &lt;one&gt;");
  });
});
