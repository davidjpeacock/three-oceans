import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

test("builds a scenario from empty and reaches the results view", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^New plan/ }).click();

  await page.getByLabel("Birth date").fill("1978-05-15");
  await page.getByLabel("Province of residence").selectOption("ON");
  await expect(page.getByLabel("LIF jurisdiction")).toHaveValue("ON");

  await page
    .getByRole("button", { name: "Add account", exact: true })
    .click();
  await page.getByLabel("Account type").selectOption("RRSP");
  await page.getByLabel("Account name").fill("Personal RRSP");
  await page.getByLabel("Starting balance").fill("100000");
  await page.getByLabel("Annual return (%)").fill("5");

  await page.getByRole("button", { name: "View results" }).first().click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Your retirement plan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toBeVisible();
  await expect(page.getByText("Portfolio at retirement")).toBeVisible();
});

test("autosaves a draft and restores it on the saved plan results", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();

  await expect(page.getByText(/Autosaved in this browser/i)).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
  await expect(page.getByText("Saved plan")).toBeVisible();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Browse all samples/ }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "Public-sector pension" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Back to results" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
});

test("round-trips an edited plan through a downloaded JSON file", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await page.getByLabel("Account name").first().fill("Edited RRSP");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();

  const text = await readFile(path!, "utf8");
  expect(text).toContain("Edited RRSP");
  expect(text).not.toContain('"results"');
  expect(text).not.toContain('"timeline"');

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

  await expect(page.getByText("Plan imported")).toBeVisible();
  await expect(page.getByLabel("Account name").first()).toHaveValue(
    "Edited RRSP",
  );
});

test("reports an unreadable import without replacing the sample", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Import a Three Oceans JSON file")
    .setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{"),
    });

  await expect(page.getByText("This file is not valid JSON")).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
});

test("moves between results and the editor from the header", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "View results" }).first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();

  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
});

test.describe("mobile validation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps every validation error legible without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: /^New plan/ }).click();
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "View results" }).first().click();

    await expect(
      page.getByRole("heading", { name: /fix .* fields before viewing/i }),
    ).toBeVisible();
    await expect(page.getByRole("alert")).toBeFocused();
    await expect(
      page.getByRole("link", { name: /Birth date.*YYYY-MM-DD/i }),
    ).toBeVisible();

    await page
      .getByRole("link", { name: /Birth date.*YYYY-MM-DD/i })
      .click();
    await expect(page.getByLabel("Birth date")).toBeFocused();

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });
});
