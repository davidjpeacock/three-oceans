import { expect, test } from "@playwright/test";

test("shows per-loan payoff detail and switches the debt charts by loan", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Samples", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();

  const breakdown = page.getByRole("region", {
    name: "Loan payoff breakdown",
  });
  const table = breakdown.getByRole("table");
  await expect(table.getByRole("columnheader", { name: "Loan" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Payoff" })).toBeVisible();
  await expect(
    table.getByRole("rowheader", { name: "Credit card" }),
  ).toBeVisible();
  await expect(table.getByRole("rowheader", { name: "Car loan" })).toBeVisible();

  const strategy = page.getByRole("group", { name: "Payoff strategy" });
  await expect(
    strategy.getByRole("button", { name: "Snowball" }),
  ).toBeDisabled();
  await expect(
    page.getByText("Customize this sample to change the strategy."),
  ).toBeVisible();

  await page.getByRole("button", { name: "By loan", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "By loan", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  const remaining = page
    .locator("figure")
    .filter({ has: page.getByRole("heading", { name: "Remaining debt" }) });
  await expect(remaining.getByText("Credit card").first()).toBeVisible();
  await expect(remaining.getByText("Car loan").first()).toBeVisible();

  await remaining.getByText("View data table").click();
  const chartTable = remaining.getByRole("table");
  await expect(
    chartTable.getByRole("columnheader", { name: "Credit card" }),
  ).toBeVisible();
  await expect(
    chartTable.getByRole("columnheader", { name: "Car loan" }),
  ).toBeVisible();
  await expect(
    chartTable.getByRole("columnheader", { name: "Total" }),
  ).toBeVisible();
});

test("persists a payoff strategy change made from the loan card", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Samples", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();
  await page.getByRole("button", { name: "Customize this sample" }).click();
  await page.getByRole("button", { name: "View results" }).first().click();

  const strategy = page.getByRole("group", { name: "Payoff strategy" });
  const snowball = strategy.getByRole("button", { name: "Snowball" });
  await expect(snowball).toBeEnabled();
  await snowball.click();
  await expect(snowball).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Edit plan" }).click();
  await expect(page.getByLabel("Repayment strategy")).toHaveValue("Snowball");
});
