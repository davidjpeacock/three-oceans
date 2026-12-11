import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";

const fixture = join(
  process.cwd(),
  "test",
  "fixtures",
  "non-monthly.json",
);

async function loadFixture(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: "Browse all samples" })
    .click();
  await page
    .getByLabel("Import a Three Oceans JSON file")
    .setInputFiles(fixture);
  const dialog = page.getByRole("dialog", {
    name: "Replace your current plan?",
  });
  await dialog
    .waitFor({ state: "visible", timeout: 1000 })
    .catch(() => {});
  if (await dialog.isVisible()) {
    await dialog.getByRole("button", { name: "Replace my plan" }).click();
  }
  await page.getByRole("button", { name: "View results" }).first().click();
}

test("renders the non-monthly fixture and its debt-table secondary line", async ({
  page,
}) => {
  await loadFixture(page);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Non-monthly test fixture",
    }),
  ).toBeVisible();

  const table = page
    .getByRole("region", { name: "Loan payoff breakdown" })
    .getByRole("table");
  await expect(
    table.getByRole("rowheader", { name: "Mortgage" }),
  ).toBeVisible();
  await expect(table.getByText("$700.00 bi-weekly")).toBeVisible();
  await expect(table.getByText("$1,516.67/mo")).toBeVisible();

  const resultsAxe = await new AxeBuilder({ page }).analyze();
  expect(resultsAxe.violations).toEqual([]);

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(page.getByLabel("Pay frequency")).toHaveValue("BiWeekly");
  await expect(page.getByLabel("Pensionable earnings")).toHaveValue("3200");
  await expect(page.getByLabel("Contribution basis")).toHaveValue("Percent");
  await expect(page.getByLabel("Your contribution (%)")).toHaveValue("6");
  await expect(page.getByLabel("Top-up frequency")).toHaveValue("BiWeekly");
  await expect(page.getByLabel("CPP/QPP amount unit")).toHaveValue("Monthly");
  await expect(page.getByLabel("OAS amount unit")).toHaveValue("Annual");
  await expect(page.getByLabel("Income amount unit")).toHaveValue("Monthly");

  const editorAxe = await new AxeBuilder({ page }).analyze();
  expect(editorAxe.violations).toEqual([]);
});

test("prints the non-monthly fixture with cents and the monthly equivalent", async ({
  page,
}) => {
  await loadFixture(page);
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 703, height: 1000 });
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await page.evaluate(() => document.fonts.ready);

  const breakdown = page.getByRole("region", {
    name: "Loan payoff breakdown",
  });
  await expect(breakdown).toBeVisible();
  await expect(breakdown.getByText("$700.00 bi-weekly")).toBeVisible();
  await expect(breakdown.getByText("$1,516.67/mo")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Retirement drawdown", level: 3 }),
  ).toBeVisible();
});
