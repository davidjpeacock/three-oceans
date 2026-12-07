/**
 * Build-time legal artifact generation.
 *
 * The repository root holds the canonical legal files. This module turns them
 * into readable legal pages and lists the raw copies that ship in `dist/`.
 * It deliberately implements only the small Markdown subset the canonical files
 * use, so the build needs no Markdown dependency.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

export type LegalFormat = "markdown" | "text";

export type LegalPage = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  /** Repository-relative canonical source file. */
  readonly source: string;
  readonly format: LegalFormat;
  /** Site-relative output path. */
  readonly output: string;
};

export type LegalAsset = {
  readonly source: string;
  readonly output: string;
};

export type LegalArtifact = {
  readonly path: string;
  readonly contents: string;
};

export const LEGAL_PAGES: readonly LegalPage[] = [
  {
    id: "license",
    title: "GNU General Public License v3.0",
    summary:
      "The complete, verbatim license text for Three Oceans. This project is licensed under GPL-3.0-only.",
    source: "LICENSE",
    format: "text",
    output: "legal/license.html",
  },
  {
    id: "notice",
    title: "Notice",
    summary:
      "Project ownership, copyright, the SPDX license identifier, and the trademark note for Three Oceans.",
    source: "NOTICE",
    format: "markdown",
    output: "legal/notice.html",
  },
  {
    id: "disclaimer",
    title: "Financial & Tax Modeling Disclaimer",
    summary:
      "What Three Oceans is for, what it approximates, and the limits of relying on it.",
    source: "DISCLAIMER.md",
    format: "markdown",
    output: "legal/disclaimer.html",
  },
  {
    id: "third-party-notices",
    title: "Third-Party Notices",
    summary:
      "The dependencies, fonts, and licenses used to build and run Three Oceans.",
    source: "THIRD_PARTY_NOTICES.md",
    format: "markdown",
    output: "legal/third-party-notices.html",
  },
];

export const LEGAL_ASSETS: readonly LegalAsset[] = [
  { source: "LICENSE", output: "LICENSE" },
  { source: "NOTICE", output: "NOTICE" },
  { source: "DISCLAIMER.md", output: "DISCLAIMER.md" },
  { source: "THIRD_PARTY_NOTICES.md", output: "THIRD_PARTY_NOTICES.md" },
  {
    source: "src/assets/fonts/licenses/mulish-OFL.txt",
    output: "mulish-OFL.txt",
  },
];

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);
}

function renderInlineText(
  text: string,
  resolveHref: ((href: string) => string) | undefined,
): string {
  let output = text;

  // Autolinks written as <https://example.com> are already HTML-escaped here.
  output = output.replace(
    /&lt;(https?:\/\/[^\s&]+)&gt;/g,
    '<a href="$1">$1</a>',
  );

  output = output.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_match: string, label: string, href: string) => {
      const target = resolveHref ? resolveHref(href) : href;
      return `<a href="${target}">${label}</a>`;
    },
  );

  output = output.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  output = output.replace(
    /(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:)]|$)/g,
    "$1<em>$2</em>",
  );

  return output;
}

function renderInline(
  text: string,
  resolveHref: ((href: string) => string) | undefined,
): string {
  // Code spans are protected from every other inline rule.
  return text
    .split(/(`[^`]*`)/g)
    .map((part) => {
      if (part.length >= 2 && part.startsWith("`") && part.endsWith("`")) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return renderInlineText(escapeHtml(part), resolveHref);
    })
    .join("");
}

const BULLET_PATTERN = /^[-*]\s+(.*)$/;
const NUMBER_PATTERN = /^\d+\.\s+(.*)$/;
const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;
const RULE_PATTERN = /^(-{3,}|\*{3,}|_{3,})$/;

function isBlockStart(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.startsWith("```") ||
    HEADING_PATTERN.test(trimmed) ||
    RULE_PATTERN.test(trimmed) ||
    BULLET_PATTERN.test(trimmed) ||
    NUMBER_PATTERN.test(trimmed) ||
    trimmed.startsWith(">")
  );
}

function renderList(
  lines: readonly string[],
  start: number,
  pattern: RegExp,
  tag: "ul" | "ol",
  resolveHref: ((href: string) => string) | undefined,
): { html: string; next: number } {
  const items: string[] = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const match = pattern.exec(line);

    if (match) {
      items.push((match[1] ?? "").trim());
      index += 1;
      continue;
    }

    if (!line.trim()) {
      const next = lines[index + 1] ?? "";
      if (pattern.test(next)) {
        index += 1;
        continue;
      }
      break;
    }

    if (/^\s{2,}\S/.test(line) && items.length > 0) {
      items[items.length - 1] =
        `${items[items.length - 1] ?? ""} ${line.trim()}`;
      index += 1;
      continue;
    }

    break;
  }

  const body = items
    .map((item) => `  <li>${renderInline(item, resolveHref)}</li>`)
    .join("\n");
  return { html: `<${tag}>\n${body}\n</${tag}>`, next: index };
}

export type RenderMarkdownOptions = {
  readonly headingOffset?: number;
  /** Rewrites link targets, for example to point at files in the site root. */
  readonly resolveHref?: (href: string) => string;
};

/** Renders the small Markdown subset used by the canonical legal files. */
export function renderMarkdown(
  markdown: string,
  options: RenderMarkdownOptions = {},
): string {
  const headingOffset = options.headingOffset ?? 0;
  const resolveHref = options.resolveHref;
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !(lines[index] ?? "").trim().startsWith("```")) {
        code.push(lines[index] ?? "");
        index += 1;
      }
      index += 1;
      const className = language ? ` class="language-${escapeHtml(language)}"` : "";
      blocks.push(
        `<pre><code${className}>${escapeHtml(code.join("\n"))}</code></pre>`,
      );
      continue;
    }

    const heading = HEADING_PATTERN.exec(trimmed);
    if (heading) {
      const level = Math.min(
        6,
        (heading[1] ?? "#").length + headingOffset,
      );
      blocks.push(`<h${level}>${renderInline(heading[2] ?? "", resolveHref)}</h${level}>`);
      index += 1;
      continue;
    }

    if (RULE_PATTERN.test(trimmed)) {
      blocks.push("<hr />");
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && (lines[index] ?? "").trim().startsWith(">")) {
        quote.push((lines[index] ?? "").trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(`<blockquote><p>${renderInline(quote.join(" "), resolveHref)}</p></blockquote>`);
      continue;
    }

    if (BULLET_PATTERN.test(trimmed)) {
      const list = renderList(lines, index, BULLET_PATTERN, "ul", resolveHref);
      blocks.push(list.html);
      index = list.next;
      continue;
    }

    if (NUMBER_PATTERN.test(trimmed)) {
      const list = renderList(lines, index, NUMBER_PATTERN, "ol", resolveHref);
      blocks.push(list.html);
      index = list.next;
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length) {
      const current = lines[index] ?? "";
      if (!current.trim() || isBlockStart(current)) break;
      paragraph.push(current.trim());
      index += 1;
    }
    blocks.push(`<p>${renderInline(paragraph.join(" "), resolveHref)}</p>`);
  }

  return blocks.join("\n");
}

export const PAGE_STYLES = `
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: clamp(1.5rem, 5vw, 4rem) 1.25rem;
      background: #f3f0e9;
      color: #171614;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.6;
    }
    main, .page-footer {
      width: min(100%, 48rem);
      margin-inline: auto;
    }
    main {
      padding: clamp(1.5rem, 4vw, 3rem);
      border: 1px solid #ddd6c9;
      border-radius: 20px;
      background: #fffdf8;
    }
    .legal-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem 1rem;
      margin: 0 0 1.5rem;
      padding: 0 0 1rem;
      border-bottom: 1px solid #ddd6c9;
      font-size: 0.8rem;
    }
    h1 { margin: 0 0 0.5rem; font-size: clamp(1.6rem, 4vw, 2.1rem); line-height: 1.2; }
    h2 { margin: 2rem 0 0.6rem; font-size: 1.25rem; line-height: 1.3; }
    h3 { margin: 1.5rem 0 0.5rem; font-size: 1.05rem; }
    p { margin: 0.9rem 0; }
    ul, ol { margin: 0.9rem 0; padding-left: 1.4rem; }
    li { margin: 0.35rem 0; }
    a { color: #0f5132; }
    a:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
    pre {
      overflow-x: auto;
      padding: 1rem;
      border: 1px solid #ddd6c9;
      border-radius: 14px;
      background: #f8f5ee;
      font-size: 0.82rem;
      line-height: 1.5;
    }
    hr { margin: 2rem 0; border: 0; border-top: 1px solid #ddd6c9; }
    .legal-summary { margin: 0 0 1.5rem; color: #4c4842; }
    .legal-language {
      margin: 0 0 1.5rem;
      padding: 0.6rem 0.8rem;
      border-left: 3px solid #b9b0a1;
      background: #f7f4ee;
      color: #4c4842;
      font-size: 0.86rem;
    }
    .legal-source { margin: 2rem 0 0; color: #7a7367; font-size: 0.78rem; }
    .page-footer {
      margin-top: 1.5rem;
      color: #7a7367;
      font-size: 0.78rem;
      text-align: center;
    }
    @media print {
      body { padding: 0; background: #fff; }
      main { border: 0; padding: 0; }
      .legal-nav, .page-footer { display: none; }
    }
`;

export type PageLocation = "legal" | "root";

/** The shared page navigation, relative to the page's output directory. */
export function siteNav(location: PageLocation): string {
  const home = location === "legal" ? "../" : "./";
  const about = location === "legal" ? "../about.html" : "about.html";
  const legal = location === "legal" ? "" : "legal/";

  return `<nav class="legal-nav" aria-label="Three Oceans pages">
      <a href="${home}">Three Oceans</a>
      <a href="${about}">What the model does</a>
      <a href="${legal}license.html">License</a>
      <a href="${legal}notice.html">Notice</a>
      <a href="${legal}disclaimer.html">Disclaimer</a>
      <a href="${legal}third-party-notices.html">Third-party notices</a>
    </nav>`;
}

export type PageShellOptions = {
  readonly title: string;
  readonly summary: string;
  readonly nav: string;
  readonly body: string;
  /** Trusted HTML for the generated-from line. */
  readonly source?: string;
};

/** Shared document shell for the generated static pages. */
export function renderPageShell({
  title,
  summary,
  nav,
  body,
  source,
}: PageShellOptions): string {
  return `<!doctype html>
<html lang="en-CA">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <title>${escapeHtml(title)} — Three Oceans</title>
    <style>${PAGE_STYLES}  </style>
  </head>
  <body>
    <main>
      ${nav}
      <h1>${escapeHtml(title)}</h1>
      <p class="legal-summary">${escapeHtml(summary)}</p>
      <p class="legal-language">
        This page is available in English only.
        <span lang="fr">Cette page est disponible en anglais seulement.</span>
      </p>
      ${body}
      ${source ?? ""}
    </main>
    <footer class="page-footer">
      <p>Three Oceans — Canadian Retirement &amp; Debt Wayfinder · GPL-3.0-only</p>
    </footer>
  </body>
</html>
`;
}

/**
 * Canonical repository paths the legal pages link to, mapped to their shipped
 * location next to `legal/`.
 */
const LEGAL_LINK_TARGETS: Record<string, string> = {
  LICENSE: "LICENSE",
  NOTICE: "NOTICE",
  "DISCLAIMER.md": "DISCLAIMER.md",
  "THIRD_PARTY_NOTICES.md": "THIRD_PARTY_NOTICES.md",
  "src/assets/fonts/licenses/mulish-OFL.txt": "mulish-OFL.txt",
};

function resolveLegalHref(href: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return href;
  const target = LEGAL_LINK_TARGETS[href];
  return target ? `../${target}` : href;
}

/**
 * The page template supplies the document title, so a leading `# Heading` in
 * the canonical Markdown would duplicate it. Drop that single heading and keep
 * the rest of the hierarchy intact.
 */
function stripLeadingHeading(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let index = 0;
  while (index < lines.length && !(lines[index] ?? "").trim()) index += 1;
  if (!/^#\s+/.test(lines[index] ?? "")) return markdown;
  index += 1;
  while (index < lines.length && !(lines[index] ?? "").trim()) index += 1;
  return lines.slice(index).join("\n");
}

export function renderLegalPage(page: LegalPage, source: string): string {
  const body =
    page.format === "text"
      ? `<pre class="legal-text">${escapeHtml(source.trimEnd())}</pre>`
      : renderMarkdown(stripLeadingHeading(source), {
          resolveHref: resolveLegalHref,
        });

  return renderPageShell({
    title: page.title,
    summary: page.summary,
    nav: siteNav("legal"),
    body,
    source: `<p class="legal-source">
        Generated from <a href="../${escapeHtml(page.source)}">${escapeHtml(page.source)}</a>
        when the site was built.
      </p>`,
  });
}

/** Reads the canonical files under `root` and returns the build artifacts. */
export function buildLegalArtifacts(root: string): LegalArtifact[] {
  const artifacts: LegalArtifact[] = LEGAL_PAGES.map((page) => ({
    path: page.output,
    contents: renderLegalPage(
      page,
      readFileSync(join(root, page.source), "utf8"),
    ),
  }));

  for (const asset of LEGAL_ASSETS) {
    artifacts.push({
      path: asset.output,
      contents: readFileSync(join(root, asset.source), "utf8"),
    });
  }

  return artifacts;
}
