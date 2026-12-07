/**
 * Build-time generation of the public model-scope page.
 *
 * The simplifications stay canonical in `doc/METHODOLOGY.md` and the glossary
 * stays canonical in `doc/USER_GUIDE.md`; this module only composes the public
 * page from those sections.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  renderMarkdown,
  renderPageShell,
  siteNav,
  type LegalArtifact,
} from "./legal.ts";

export const ABOUT_OUTPUT = "about.html";

export const ABOUT_PAGE = {
  id: "about",
  title: "What Three Oceans does — and doesn't do",
  summary:
    "A Canadian retirement and debt-payoff model that runs in your browser. Educational modelling, not financial, tax, or legal advice.",
  output: ABOUT_OUTPUT,
} as const;

/**
 * Returns the body under a `## Heading` line, stopping at the next heading of
 * the same or higher level. The heading itself is omitted so the caller can
 * give the section a public-facing title.
 */
export function extractSection(
  markdown: string,
  heading: string,
): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex(
    (line) => line.trim() === heading.trim(),
  );
  if (start < 0) return "";

  const level = (lines[start]?.match(/^#+/) ?? ["##"])[0]?.length ?? 2;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    const match = /^(#+)\s+/.exec(lines[index] ?? "");
    if (match && (match[1]?.length ?? 0) <= level) {
      end = index;
      break;
    }
  }

  return lines.slice(start + 1, end).join("\n").trim();
}

export function renderAboutPage(root: string): string {
  const methodology = readFileSync(
    join(root, "doc/METHODOLOGY.md"),
    "utf8",
  );
  const guide = readFileSync(join(root, "doc/USER_GUIDE.md"), "utf8");

  const scope = extractSection(
    methodology,
    "## 6. Scope and known simplifications",
  );
  const glossary = extractSection(guide, "## Glossary");

  const body = renderMarkdown(
    [
      "Three Oceans is a single-person Canadian retirement and debt-payoff model.",
      "It computes in your browser, stores nothing on a server, and makes no network request.",
      "",
      "This page lists what the model leaves out and what the words on the results screen mean.",
      "",
      "## What it does not model",
      "",
      scope,
      "",
      "## Words on the results screen",
      "",
      glossary,
    ].join("\n"),
  );

  return renderPageShell({
    title: ABOUT_PAGE.title,
    summary: ABOUT_PAGE.summary,
    nav: siteNav("root"),
    body,
    source:
      '<p class="legal-source">Generated from the project documentation when the site was built.</p>',
  });
}

export function buildAboutArtifacts(root: string): LegalArtifact[] {
  return [
    {
      path: ABOUT_OUTPUT,
      contents: renderAboutPage(root),
    },
  ];
}
