import { expect, test } from "@playwright/test";

test("lands on the default sample results and switches samples", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Canadian Retirement & Debt Wayfinder/ }),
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

test("keeps the table header and first column in view while scrolling", async ({
  page,
}) => {
  await page.goto("/");

  const region = page.getByRole("region", {
    name: "Annual retirement drawdown timeline",
  });
  await region.scrollIntoViewIfNeeded();
  await region.evaluate((element) => {
    element.scrollTop = 300;
    element.scrollLeft = 600;
  });
  await page.waitForTimeout(100);

  const geometry = await region.evaluate((element) => {
    const table = element.querySelector("table");
    if (!table) throw new Error("missing table");
    const pane = element.getBoundingClientRect();
    const rows = [...table.querySelectorAll("tbody tr")];
    const visibleRow = rows.find((row) => {
      const rect = row.getBoundingClientRect();
      return rect.top >= pane.top && rect.bottom <= pane.bottom;
    });
    const firstCell = visibleRow?.querySelector("td");
    const groupHeader = table.querySelector("thead tr:first-child th");
    const columnHeader = table.querySelector("thead tr:last-child th");
    if (!firstCell || !groupHeader || !columnHeader) {
      throw new Error("missing sticky cells");
    }

    return {
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      firstCellLeft: firstCell.getBoundingClientRect().left - pane.left,
      groupHeaderTop: groupHeader.getBoundingClientRect().top - pane.top,
      columnHeaderTop:
        columnHeader.getBoundingClientRect().top - pane.top,
    };
  });

  expect(geometry.scrollWidth).toBeGreaterThan(geometry.clientWidth);
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
  expect(geometry.firstCellLeft).toBeLessThan(2);
  expect(geometry.groupHeaderTop).toBeGreaterThanOrEqual(-1);
  expect(geometry.groupHeaderTop).toBeLessThan(4);
  expect(geometry.columnHeaderTop).toBeGreaterThan(20);

  const headerHit = await region.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + 20, rect.top + 10);
    return {
      inHeader: Boolean(top?.closest("thead")),
      tag: top?.tagName ?? null,
    };
  });
  expect(headerHit.inHeader).toBe(true);
});

test("expands a chart into a dialog and restores focus", async ({ page }) => {
  await page.goto("/");

  const expand = page.getByRole("button", {
    name: "Expand chart: Net worth over time",
  });
  await expand.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Net worth over time" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Close expanded chart" }),
  ).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(expand).toBeFocused();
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

  test("opens the chart dialog with the portrait rotate hint", async ({
    page,
  }) => {
    await page.goto("/");

    await page
      .getByRole("button", { name: "Expand chart: Net worth over time" })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("Rotate for a wider view."),
    ).toBeVisible();

    await dialog
      .getByRole("button", { name: "Close expanded chart" })
      .click();
    await expect(dialog).not.toBeVisible();
  });
});
