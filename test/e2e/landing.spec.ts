import { expect, test } from "@playwright/test";

test("lands on the default sample results and switches samples", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
  await expect(page.getByText("Sample plan")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /inside the drawdown/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(page.getByText("View data table").first()).toBeVisible();

  await page.getByRole("button", { name: "Samples", exact: true }).click();
  await page
    .getByRole("button", { name: /Single renter with a car loan/ })
    .click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Single renter with a car loan",
    }),
  ).toBeVisible();
});

test("shows a debt-only sample without retirement surfaces", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Samples", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Debt payoff only" }),
  ).toBeVisible();
  await expect(page.getByText(/ON · Debt payoff/)).toBeVisible();
  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByText("Starting debt")).toBeVisible();
  await expect(summary.getByText("Monthly payment")).toBeVisible();
  await expect(summary.getByText("Avalanche")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toHaveCount(0);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("renders cards without horizontal scrolling", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "One card per year" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "The drawdown years" }),
    ).toBeVisible();

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });
});
