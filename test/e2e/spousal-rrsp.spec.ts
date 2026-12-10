import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

import { ENGINE_VERSION } from "../../src/model/version";

test("builds a spousal RRSP, routes tax to the contributor, and round-trips it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^New plan/ }).click();

  await page.getByLabel("Birth date").fill("1970-06-15");
  await page
    .getByLabel("Province of residence")
    .selectOption("ON");
  await page.getByRole("button", { name: "Add a partner" }).click();
  await page
    .getByLabel("Partner · Birth date")
    .fill("1970-06-15");

  await page
    .getByRole("button", { name: "Add account", exact: true })
    .click();
  await page.getByLabel("Account type").selectOption("RRSP");
  await page.getByLabel("Account name").fill("Spousal RRSP");
  await page.getByLabel("Starting balance").fill("500000");
  await page.getByLabel("Monthly contribution").fill("500");
  await page.getByLabel("Annual return (%)").fill("4");
  await expect(page.getByLabel("Contributor")).toHaveValue("");
  await page
    .getByLabel("Contributor")
    .selectOption({ label: "Partner" });
  await expect(page.getByLabel("Contributor")).toHaveValue("person_2");

  const resultsAxe = await new AxeBuilder({ page })
    .include("#plan-form")
    .analyze();
  expect(resultsAxe.violations).toEqual([]);

  await page.getByRole("button", { name: "View results" }).first().click();
  await expect(
    page.getByRole("columnheader", { name: "Partner tax" }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Your after-tax income" }),
  ).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  const text = await readFile(path!, "utf8");
  expect(text).toContain('"contributor": "person_2"');
  expect(
    (JSON.parse(text) as { engineVersion?: string }).engineVersion,
  ).toBe(ENGINE_VERSION);

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Browse all samples/ }).click();
  await page
    .getByLabel("Import a Three Oceans JSON file")
    .setInputFiles(path!);
  const dialog = page.getByRole("dialog", {
    name: "Replace your current plan?",
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Replace my plan" }).click();
  await expect(page.getByLabel("Contributor")).toHaveValue("person_2");
});
