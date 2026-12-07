import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

import { ENGINE_VERSION } from "../../src/model/version";

const root = process.cwd();

const CANONICAL_FILES: ReadonlyArray<readonly [served: string, source: string]> =
  [
    ["LICENSE", "LICENSE"],
    ["NOTICE", "NOTICE"],
    ["DISCLAIMER.md", "DISCLAIMER.md"],
    ["THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.md"],
    ["mulish-OFL.txt", "src/assets/fonts/licenses/mulish-OFL.txt"],
  ];

test("opens every legal page from the shared footer", async ({ page }) => {
  await page.goto("/");

  const footer = page.getByRole("contentinfo");
  await expect(footer).toHaveCount(1);
  await expect(footer).toContainText("Educational modelling only");
  await expect(footer).toContainText("GPL-3.0-only");
  await expect(footer).toContainText(`engine ${ENGINE_VERSION}`);
  await expect(
    footer.getByRole("link", { name: "Source code" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/davidjpeacock/three-oceans",
  );

  await footer.getByRole("link", { name: "License" }).click();
  await expect(page).toHaveURL(/\/legal\/license\.html$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "GNU General Public License v3.0",
    }),
  ).toBeVisible();
  await expect(page.locator("pre.legal-text")).toContainText(
    "GNU GENERAL PUBLIC LICENSE",
  );
  await expect(page.locator("pre.legal-text")).toContainText(
    "Version 3, 29 June 2007",
  );

  await page.getByRole("link", { name: "Notice", exact: true }).click();
  await expect(page).toHaveURL(/\/legal\/notice\.html$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Notice" }),
  ).toBeVisible();
  await expect(page.getByText("SPDX-License-Identifier:")).toBeVisible();
  await expect(page.getByText(/GPL-3.0-only/).first()).toBeVisible();

  await page.getByRole("link", { name: "Disclaimer", exact: true }).click();
  await expect(page).toHaveURL(/\/legal\/disclaimer\.html$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Financial & Tax Modeling Disclaimer",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "1. Not Professional Advice" }),
  ).toBeVisible();
  await expect(page.getByText(/Nothing in this software or documentation/)).toBeVisible();

  await page.getByRole("link", { name: "Third-party notices" }).click();
  await expect(page).toHaveURL(
    /\/legal\/third-party-notices\.html$/,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Third-Party Notices" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Runtime dependencies" }),
  ).toBeVisible();
  await expect(page.getByText(/SIL Open Font License/).first()).toBeVisible();

  await page.getByRole("link", { name: "Three Oceans" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
});

test("opens the model scope page from the shared footer", async ({ page }) => {
  await page.goto("/");

  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "What the model does" }).click();
  await expect(page).toHaveURL(/\/about\.html$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "What Three Oceans does — and doesn't do",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What it does not model" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Words on the results screen" }),
  ).toBeVisible();
  await expect(page.getByText("Single-individual model")).toBeVisible();
  await expect(page.getByText("OAS clawback")).toBeVisible();

  await page.getByRole("link", { name: "Three Oceans" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
});

test("prints the model scope page without site navigation", async ({
  page,
}) => {
  await page.goto("/about.html");
  await page.emulateMedia({ media: "print" });

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "What Three Oceans does — and doesn't do",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What it does not model" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Three Oceans pages" })).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
});

test("serves the canonical legal files unchanged", async ({ request }) => {
  for (const [served, source] of CANONICAL_FILES) {
    const response = await request.get(served);
    expect(response.status(), served).toBe(200);
    expect(await response.text(), served).toBe(
      readFileSync(join(root, source), "utf8"),
    );
  }
});

test("makes no third-party requests across the legal surfaces", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    const host = new URL(request.url()).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") {
      external.push(request.url());
    }
  });

  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "License" }).click();
  await page.getByRole("link", { name: "Notice", exact: true }).click();
  await page.getByRole("link", { name: "Third-party notices" }).click();
  await page.getByRole("link", { name: "Disclaimer", exact: true }).click();
  await page.getByRole("link", { name: "What the model does" }).click();
  await page.getByRole("link", { name: "Three Oceans" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
  expect(external).toEqual([]);
});
