import { expect, test, type Locator, type Page } from "@playwright/test";

function chartCard(page: Page, title: string): Locator {
  return page
    .locator("figure")
    .filter({ has: page.getByRole("heading", { name: title }) });
}

test("opens each debt chart data table independently", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();

  const remaining = chartCard(page, "Remaining debt");
  const interest = chartCard(page, "Cumulative interest");
  await remaining.scrollIntoViewIfNeeded();

  const closedHeight = (await interest.boundingBox())?.height ?? 0;
  await remaining.getByText("View data table").click();

  await expect(remaining.locator("table")).toBeVisible();
  await expect(interest.locator("table")).toBeHidden();

  const openHeight = (await interest.boundingBox())?.height ?? 0;
  expect(Math.abs(openHeight - closedHeight)).toBeLessThanOrEqual(1);

  await remaining.getByText("View data table").click();
  await interest.getByText("View data table").click();

  await expect(interest.locator("table")).toBeVisible();
  await expect(remaining.locator("table")).toBeHidden();
});

test("keeps the detail charts independent when a data table opens", async ({
  page,
}) => {
  await page.goto("/");

  const tax = chartCard(page, "Gross, tax, and net");
  const composition = chartCard(page, "Portfolio composition");
  await tax.scrollIntoViewIfNeeded();

  const closedHeight = (await composition.boundingBox())?.height ?? 0;
  await tax.getByText("View data table").click();

  await expect(tax.locator("table")).toBeVisible();
  await expect(composition.locator("table")).toBeHidden();

  const openHeight = (await composition.boundingBox())?.height ?? 0;
  expect(Math.abs(openHeight - closedHeight)).toBeLessThanOrEqual(1);
});
