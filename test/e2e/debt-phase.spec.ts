import { expect, test } from "@playwright/test";

test("steps the retirement target down when a mortgage clears", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Retiring with a mortgage/ })
    .click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Retiring with a mortgage" }),
  ).toBeVisible();
  await expect(
    page.getByText(/The target includes modelled debt payments through/),
  ).toBeVisible();
  await expect(
    page.getByText(/debt payments are additional while they last/i),
  ).toBeVisible();

  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByText("Debt-free")).toBeVisible();

  const income = page
    .locator("figure")
    .filter({ has: page.getByRole("heading", { name: "Income by source" }) });
  await expect(income.getByText("Debt-free").first()).toBeVisible();

  await income.getByText("View data table").click();
  const table = income.getByRole("table");
  await expect(
    table.getByRole("columnheader", { name: "Target" }),
  ).toBeVisible();

  const headers = await table
    .getByRole("columnheader")
    .allTextContents();
  const targetIndex = headers.indexOf("Target");
  if (targetIndex < 0) throw new Error("missing target column");

  const rows = await table.getByRole("row").all();
  const targets: number[] = [];
  for (const row of rows.slice(1)) {
    const cells = await row.getByRole("cell").allTextContents();
    const value = cells[targetIndex];
    if (value === undefined) continue;
    targets.push(Number(value.replace(/[^0-9.-]/g, "")));
  }
  expect(targets.some((value, index) => index > 0 && value < targets[index - 1]!))
    .toBe(true);
});
