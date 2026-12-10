import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoViolations(page: Page, selector?: string) {
  let builder = new AxeBuilder({ page });
  if (selector) builder = builder.include(selector);

  const results = await builder.analyze();
  expect(
    results.violations,
    JSON.stringify(results.violations, null, 2),
  ).toEqual([]);
}

test("results view, chart tables, and expanded dialogs pass axe", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();

  const tableSummaries = page.getByText("View data table");
  const tableCount = await tableSummaries.count();
  for (let index = 0; index < tableCount; index += 1) {
    await tableSummaries.nth(index).click();
  }

  await expectNoViolations(page);

  const expandButtons = page.getByRole("button", { name: /^Expand chart:/ });
  const expandCount = await expandButtons.count();
  for (let index = 0; index < expandCount; index += 1) {
    await expandButtons.nth(index).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoViolations(page, "dialog[open]");
    await dialog
      .getByRole("button", { name: "Close expanded chart" })
      .click();
    await expect(dialog).not.toBeVisible();
  }
});

test("the timeline header rules pass axe", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();

  await expectNoViolations(
    page,
    '[aria-label="Annual retirement drawdown timeline"]',
  );
});

test("the GIS results pass axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /TFSA-only saver/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "TFSA-only saver" }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test("the plan replacement confirmation passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();
  await page
    .getByRole("group", { name: "Payoff strategy" })
    .getByRole("button", { name: "Snowball" })
    .click();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Public-sector pension/ }).click();
  await page
    .getByRole("group", { name: "Payoff strategy" })
    .getByRole("button", { name: "Snowball" })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "Replace your current plan?",
  });
  await expect(dialog).toBeVisible();
  await expectNoViolations(page, "dialog[open]");
});

test("the populated plan form passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test("the DC pension form passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Workplace DC pension/ }).click();
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(page.getByLabel("At retirement, convert to")).toBeVisible();

  await expectNoViolations(page);
});

test("the two-person results pass axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring together/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Couple retiring together" }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test("the two-person plan form passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring together/ })
    .click();
  await page.getByRole("button", { name: /Make it yours/i }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "You & partner" }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test("the validation summary passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^New plan/ }).click();
  await page.getByRole("button", { name: "View results" }).first().click();
  await expect(page.getByRole("alert")).toBeFocused();

  await expectNoViolations(page);
});

test("the sample gallery passes axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Browse all samples/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /start with a plan/i }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test("the model scope dialog passes axe", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("contentinfo")
    .getByRole("button", { name: "What the model does" })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: "What Three Oceans does — and doesn't do",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "What Three Oceans does — and doesn't do",
    }),
  ).toBeVisible();

  await expectNoViolations(page);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the cover and More panel pass axe", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: "Plan at a glance" }),
    ).toBeVisible();
    await expectNoViolations(page);

    await page.getByRole("button", { name: "More" }).click();
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeVisible();
    await expectNoViolations(page);
  });

  test("the expanded timeline card passes axe", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: /View accounts and debts for/ })
      .first()
      .click();
    await expect(
      page.getByRole("region", { name: /Accounts and debts for/ }).first(),
    ).toBeVisible();
    await expectNoViolations(page);
  });
});
