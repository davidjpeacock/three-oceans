import { expect, test } from "@playwright/test";

const PAPER_CONTENT_WIDTH = {
  Letter: 725,
  A4: 703,
} as const;

test("shows per-loan payoff detail and switches the debt charts by loan", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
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

test("copies a sample when its payoff strategy changes and keeps both views in sync", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();

  const strategy = page.getByRole("group", { name: "Payoff strategy" });
  const snowball = strategy.getByRole("button", { name: "Snowball" });
  const table = page
    .getByRole("region", { name: "Loan payoff breakdown" })
    .getByRole("table");
  await expect(table.getByRole("rowheader").first()).toHaveText("Credit card");

  await expect(snowball).toBeEnabled();
  await snowball.click();
  await expect(snowball).toHaveAttribute("aria-pressed", "true");
  await expect(table.getByRole("rowheader").first()).toHaveText("Car loan");
  await expect(page.getByText("Sample copied into your plan")).toBeVisible();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(page.getByLabel("Repayment strategy")).toHaveValue("Snowball");

  await page.getByLabel("Repayment strategy").selectOption("Avalanche");
  await page.getByRole("button", { name: "View results" }).first().click();
  await expect(
    strategy.getByRole("button", { name: "Avalanche" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("confirms before replacing a saved plan from the strategy switch", async ({
  page,
}) => {
  await page.goto("/");

  // Create a saved plan without a prompt.
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();
  let strategy = page.getByRole("group", { name: "Payoff strategy" });
  await strategy.getByRole("button", { name: "Snowball" }).click();
  await expect(page.getByText("Sample copied into your plan")).toBeVisible();

  // Now view another sample while a saved plan exists.
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Public-sector pension/ }).click();
  strategy = page.getByRole("group", { name: "Payoff strategy" });
  await strategy.getByRole("button", { name: "Snowball" }).click();

  const dialog = page.getByRole("dialog", {
    name: "Replace your current plan?",
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText(/copy of “Public-sector pension”/),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Keep my plan" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(
    strategy.getByRole("button", { name: "Avalanche" }),
  ).toHaveAttribute("aria-pressed", "true");

  await strategy.getByRole("button", { name: "Snowball" }).click();
  const replaced = page.getByRole("dialog", {
    name: "Replace your current plan?",
  });
  await expect(replaced).toBeVisible();
  await replaced.getByRole("button", { name: "Replace my plan" }).click();
  await expect(
    strategy.getByRole("button", { name: "Snowball" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Sample copied into your plan")).toBeVisible();
});

test("frees the mortgage payment and changes the debt-free date", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Visa, car, and mortgage/ })
    .click();

  const debtFreeValue = page
    .locator("section[aria-labelledby='debt-heading']")
    .getByText("Debt-free", { exact: true })
    .locator("..")
    .locator("p")
    .nth(1);
  const before = await debtFreeValue.textContent();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();

  const tagline = page.getByLabel("Tagline (optional)");
  expect((await tagline.inputValue()).length).toBeLessThanOrEqual(160);

  const loanBoxes = page.getByLabel(
    "Keep this payment in the debt payoff pool when the loan is paid off",
  );
  await expect(loanBoxes).toHaveCount(3);
  await expect(loanBoxes.nth(0)).toBeChecked();
  await expect(loanBoxes.nth(1)).toBeChecked();
  await expect(loanBoxes.nth(2)).not.toBeChecked();

  await loanBoxes.nth(2).check();
  await expect(loanBoxes.nth(2)).toBeChecked();
  await expect(loanBoxes.nth(0)).toBeChecked();
  await expect(loanBoxes.nth(1)).toBeChecked();

  await page.getByRole("button", { name: "View results" }).first().click();
  const after = await debtFreeValue.textContent();
  expect(after).not.toBe(before);
});

test("hides the strategy and chart controls for a single loan", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Single renter with a car loan/ })
    .click();

  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Payoff strategy" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("group", { name: "Chart view" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(
    page.getByLabel(
      "Keep this payment in the debt payoff pool when the loan is paid off",
    ),
  ).toHaveCount(1);
});

for (const viewport of [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`keeps the assumptions rule clear of the debt charts on ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.goto("/");

    const gap = await page.evaluate(() => {
      const debt = document.querySelector("#debt");
      const assumptions = document.querySelector("#assumptions");
      if (!debt || !assumptions) return null;
      return (
        assumptions.getBoundingClientRect().top -
        debt.getBoundingClientRect().bottom
      );
    });

    expect(gap).not.toBeNull();
    expect(gap).toBeGreaterThan(16);
  });
}

test("keeps the printed payoff metrics row filled", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Retiring with a mortgage/ }).click();
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });

    const metrics = page
      .locator("section[aria-labelledby='debt-heading']")
      .getByText("Starting debt", { exact: true })
      .locator("..")
      .locator("..");
    await expect(metrics, format).toBeVisible();

    const geometry = await metrics.evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const lastElement = element.lastElementChild;
      const last = lastElement?.getBoundingClientRect();
      return {
        gap: style.gap,
        borderTop: Number.parseFloat(style.borderTopWidth),
        borderRight: Number.parseFloat(style.borderRightWidth),
        borderBottom: Number.parseFloat(style.borderBottomWidth),
        borderLeft: Number.parseFloat(style.borderLeftWidth),
        lastBackground: lastElement
          ? getComputedStyle(lastElement).backgroundColor
          : "",
        width: rect.width,
        right: rect.right,
        lastWidth: last?.width ?? 0,
        lastRight: last?.right ?? 0,
      };
    });

    expect(geometry.gap, format).toBe("1px");
    expect(geometry.borderTop, format).toBeGreaterThan(0);
    expect(geometry.borderRight, format).toBeGreaterThan(0);
    expect(geometry.borderBottom, format).toBeGreaterThan(0);
    expect(geometry.borderLeft, format).toBeGreaterThan(0);
    expect(geometry.lastBackground, format).toBe("rgb(255, 255, 255)");
    expect(geometry.lastWidth / geometry.width, format).toBeGreaterThan(0.9);
    expect(geometry.lastRight, format).toBeLessThanOrEqual(geometry.right + 1);
  }
});

test("hides zero-only debt columns and quiets zero activity in the timeline", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Plans/ }).click();
  await page
    .getByRole("button", { name: /Single renter with a car loan/ })
    .click();

  const drawdown = page.getByRole("region", {
    name: "Annual retirement drawdown timeline",
  });
  await expect(
    drawdown.getByRole("columnheader", { name: "Car loan paid" }),
  ).toHaveCount(0);
  await expect(
    drawdown.getByRole("columnheader", { name: "Debt remaining" }),
  ).toHaveCount(0);
  await expect(
    drawdown.getByRole("columnheader", { name: "Cumulative debt interest" }),
  ).toBeVisible();

  const accumulation = page.getByRole("region", {
    name: "Annual pre-retirement timeline",
  });
  await expect(
    accumulation.getByRole("columnheader", { name: "Car loan paid" }),
  ).toBeVisible();

  const milestoneRow = accumulation
    .locator("tbody tr")
    .filter({ hasText: "December 2029" });
  await expect(milestoneRow.locator('[data-zero="milestone"]')).toHaveCount(2);
  await expect(milestoneRow.locator('[data-zero="dash"]')).toHaveCount(3);

  const quietRow = accumulation
    .locator("tbody tr")
    .filter({ hasText: "December 2030" });
  await expect(quietRow.locator('[data-zero="dash"]')).toHaveCount(5);
  await expect(
    quietRow.locator('[data-zero="dash"]').first(),
  ).toHaveAccessibleName("$0");
});
