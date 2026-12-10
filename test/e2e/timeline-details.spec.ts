import { expect, test } from "@playwright/test";

test.describe("mobile timeline details", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("expands an accumulation card into accounts and flows", async ({
    page,
  }) => {
    await page.goto("/");

    const cards = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "One card per year" }) });
    const first = cards.getByRole("article").first();
    await first
      .getByRole("button", { name: /View accounts and debts for/ })
      .click();

    const detail = first.getByRole("region", {
      name: /Accounts and debts for/,
    });
    await expect(detail).toBeVisible();
    await expect(detail.getByText("Personal RRSP balance")).toBeVisible();
    await expect(detail.getByText("Personal RRSP cash flow")).toBeVisible();
    await expect(
      first.getByRole("button", { name: /Hide accounts and debts for/ }),
    ).toBeVisible();

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);

    await first
      .getByRole("button", { name: /Hide accounts and debts for/ })
      .click();
    await expect(detail).toBeHidden();
  });

  test("expands a drawdown card into income, tax, and balances", async ({
    page,
  }) => {
    await page.goto("/");

    const cards = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "The drawdown years" }) });
    const first = cards
      .getByRole("article", { name: /Retirement/ })
      .filter({ hasText: "Age 65" })
      .first();
    await first
      .getByRole("button", { name: /View accounts and debts for/ })
      .click();

    const detail = first.getByRole("region", {
      name: /Accounts and debts for/,
    });
    await expect(detail.getByText("CPP/QPP")).toBeVisible();
    await expect(detail.getByText("Government benefits")).toBeVisible();
    await expect(detail.getByText("Estimated tax")).toBeVisible();
    await expect(detail.getByText(/Starting balance/).first()).toBeVisible();

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });

  test("groups the partner age under Summary in a two-person drawdown card", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page
      .getByRole("button", { name: /Couple retiring together/ })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Couple retiring together" }),
    ).toBeVisible();

    const cards = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "The drawdown years" }) });
    const first = cards
      .getByRole("article", { name: /Retirement/ })
      .filter({ hasText: "Age 65" })
      .first();
    await first
      .getByRole("button", { name: /View accounts and debts for/ })
      .click();

    const detail = first.getByRole("region", {
      name: /Accounts and debts for/,
    });
    await expect(
      detail.getByRole("heading", { name: "Summary" }),
    ).toBeVisible();
    await expect(detail.getByText("Partner age", { exact: true })).toBeVisible();
    await expect(
      detail.getByRole("heading", { name: "Timeline" }),
    ).toHaveCount(0);
  });
});
