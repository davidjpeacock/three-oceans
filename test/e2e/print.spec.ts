import { expect, test } from "@playwright/test";

const PAPER_CONTENT_WIDTH = {
  Letter: 725,
  A4: 703,
} as const;

test("prints the report without screen chrome", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  await expect(
    page.getByText("Three Oceans · Canadian Retirement & Debt Wayfinder"),
  ).toBeVisible();
  await expect(page.getByText(/Prepared \d{4}-\d{2}-\d{2}/)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Plan summary" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /what this projection is built on/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /inside the drawdown/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Retirement drawdown", level: 3 }),
  ).toBeVisible();

  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("Educational modelling only");
  await expect(footer).toContainText(
    "Source code: https://github.com/davidjpeacock/three-oceans",
  );

  await expect(
    page.getByRole("navigation", { name: "Skip links" }),
  ).toBeHidden();
  await expect(
    page.getByRole("navigation", { name: "Plan views" }),
  ).toBeHidden();
  await expect(
    page.getByRole("navigation", { name: "Result sections" }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: /^Expand chart:/ }).first(),
  ).toBeHidden();
  await expect(page.getByText("View data table").first()).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Annual retirement drawdown timeline" }),
  ).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "One card per year" }),
  ).toBeHidden();
});

test("keeps the drawdown print grid inside Letter and A4 widths", async ({
  page,
}) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });

    const table = page
      .getByRole("heading", { name: "Retirement drawdown", level: 3 })
      .locator("..")
      .locator("table");
    await expect(table, format).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Government benefits" }),
      format,
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "DB pension total" }),
      format,
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Debt remaining" }),
      format,
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "CPP/QPP" }),
      format,
    ).toHaveCount(0);
    await expect(
      table.getByRole("columnheader", { name: "OAS" }),
      format,
    ).toHaveCount(0);
    await expect(
      table.getByRole("columnheader", { name: "DB lifetime" }),
      format,
    ).toHaveCount(0);
    await expect(
      table.getByRole("columnheader", { name: "DB bridge" }),
      format,
    ).toHaveCount(0);

    const geometry = await table.evaluate((element) => {
      const section = element.parentElement as HTMLElement;
      const bodyCell = element.querySelector("td");
      const headerCell = element.querySelector("th");
      return {
        tableWidth: element.scrollWidth,
        sectionWidth: section.clientWidth,
        bodyFontSize: bodyCell
          ? Number.parseFloat(getComputedStyle(bodyCell).fontSize)
          : 0,
        headerFontSize: headerCell
          ? Number.parseFloat(getComputedStyle(headerCell).fontSize)
          : 0,
      };
    });

    expect(geometry.tableWidth, format).toBeLessThanOrEqual(
      geometry.sectionWidth + 1,
    );
    expect(geometry.bodyFontSize, format).toBeGreaterThanOrEqual(9.3);
    expect(geometry.headerFontSize, format).toBeGreaterThanOrEqual(9.3);
  }
});

test("generates Letter and A4 PDFs of the report", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  for (const format of ["Letter", "A4"] as const) {
    const pdf = await page.pdf({ format, printBackground: true });
    expect(pdf.subarray(0, 4).toString(), format).toBe("%PDF");
    expect(pdf.length, format).toBeGreaterThan(20_000);
  }
});
