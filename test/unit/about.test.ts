// @vitest-environment node

import { describe, expect, it } from "vitest";

import {
  ABOUT_OUTPUT,
  ABOUT_PAGE,
  buildAboutArtifacts,
  extractSection,
  renderAboutPage,
} from "../../scripts/about";
import { escapeHtml } from "../../scripts/legal";

const root = process.cwd();

describe("extractSection", () => {
  it("returns the body under a heading and stops at the next heading", () => {
    const markdown = [
      "# Doc",
      "",
      "## 6. Scope",
      "",
      "- one",
      "- two",
      "",
      "## 7. Verification",
      "",
      "done",
    ].join("\n");

    expect(extractSection(markdown, "## 6. Scope")).toBe("- one\n- two");
    expect(extractSection(markdown, "## Missing")).toBe("");
  });
});

describe("about page", () => {
  it("composes the public page from the canonical docs", () => {
    const html = renderAboutPage(root);

    expect(html).toContain("<!doctype html>");
    expect(html).toContain('<html lang="en-CA">');
    expect(html).toContain(escapeHtml(ABOUT_PAGE.title));
    expect(html).toContain("What it does not model");
    expect(html).toContain("Single-individual model");
    expect(html).toContain("Words on the results screen");
    expect(html).toContain("RRSP / RRIF");
    expect(html).toContain("OAS clawback");
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/https?:\/\//);
  });

  it("emits a root-level artifact", () => {
    expect(buildAboutArtifacts(root).map((artifact) => artifact.path)).toEqual([
      ABOUT_OUTPUT,
    ]);
    expect(ABOUT_OUTPUT).toBe("about.html");
  });
});
