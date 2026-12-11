import { expect, test, type Page } from "@playwright/test";

const PAPER_CONTENT_WIDTH = {
  Letter: 725,
  A4: 703,
} as const;

// Paper height less the 12mm top and bottom margins, at 96dpi.
const PAPER_CONTENT_HEIGHT = {
  Letter: 965.3,
  A4: 1031.8,
} as const;

function chartCard(page: Page, title: string) {
  return page
    .locator("figure")
    .filter({ has: page.getByRole("heading", { name: title }) });
}

test("prints the report without screen chrome", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  await expect(
    page.getByText("Three Oceans · Canadian Retirement & Debt Wayfinder"),
  ).toBeVisible();
  await expect(page.getByText(/Prepared \d{4}-\d{2}-\d{2}/)).toBeVisible();
  await expect(
    page
      .locator("header.print-only")
      .getByText("Sample plan — synthetic figures, not your plan."),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Plan summary" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What the plan can sustain" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Assumes nominal returns/).last(),
  ).toBeVisible();
  await expect(page.getByText("Assumption-driven")).toBeHidden();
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
    footer.getByRole("button", { name: "What the model does" }),
  ).toBeHidden();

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
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Timeline", level: 2 }),
  ).toHaveCount(1);
});

test("prints shortfall years with a legend and a text marker", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /LIRA across a job change/ })
    .click();
  await page.emulateMedia({ media: "print" });

  await expect(page.getByText(/target is not met in/i)).toBeVisible();
  await expect(
    page.getByText(/After-tax income is below the targeted amount/).last(),
  ).toBeVisible();
  await expect(
    page.locator(".print-only tr[data-shortfall]").first(),
  ).toBeVisible();
  await expect(
    page
      .locator(".print-only tr[data-shortfall]")
      .first()
      .getByText("†")
      .first(),
  ).toBeVisible();
});

test("arranges the printed chart cards for paper", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({
    width: PAPER_CONTENT_WIDTH.A4,
    height: 1000,
  });

  const overview = chartCard(page, "Portfolio balance over time");
  const income = chartCard(page, "Income by source");
  const tax = chartCard(page, "Gross, tax, and net");
  const composition = chartCard(page, "Portfolio composition");
  const debt = chartCard(page, "Remaining debt");
  const interest = chartCard(page, "Cumulative interest");

  for (const card of [
    overview,
    income,
    tax,
    composition,
    debt,
    interest,
  ]) {
    await expect(card).toBeVisible();
  }

  const boxOf = async (card: ReturnType<typeof chartCard>) => {
    const box = await card.boundingBox();
    if (!box) throw new Error("missing chart card box");
    return box;
  };

  const overviewBox = await boxOf(overview);
  const incomeBox = await boxOf(income);
  const taxBox = await boxOf(tax);
  const compositionBox = await boxOf(composition);
  const debtBox = await boxOf(debt);
  const interestBox = await boxOf(interest);
  const pageWidth = PAPER_CONTENT_WIDTH.A4;

  expect(overviewBox.width).toBeGreaterThan(pageWidth * 0.85);
  expect(incomeBox.width).toBeGreaterThan(pageWidth * 0.85);

  expect(taxBox.width).toBeLessThan(pageWidth * 0.6);
  expect(compositionBox.width).toBeLessThan(pageWidth * 0.6);
  expect(Math.abs(taxBox.y - compositionBox.y)).toBeLessThan(4);
  expect(taxBox.x + taxBox.width).toBeLessThanOrEqual(compositionBox.x + 1);

  expect(debtBox.width).toBeLessThan(pageWidth * 0.6);
  expect(interestBox.width).toBeLessThan(pageWidth * 0.6);
  expect(Math.abs(debtBox.y - interestBox.y)).toBeLessThan(4);
  expect(debtBox.x + debtBox.width).toBeLessThanOrEqual(interestBox.x + 1);
});

test("keeps the overview chart on the first printed page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Public-sector pension/ }).click();
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => window.scrollTo({ top: 0 }));

    const overview = chartCard(page, "Portfolio balance over time");
    const box = await overview.boundingBox();
    if (!box) throw new Error("missing overview chart box");

    expect(box.y, format).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, format).toBeLessThanOrEqual(
      PAPER_CONTENT_HEIGHT[format as keyof typeof PAPER_CONTENT_HEIGHT] + 0.5,
    );
  }
});

test("applies the shared print fragmentation contract", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Retiring with a mortgage/ }).click();
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({
    width: PAPER_CONTENT_WIDTH.Letter,
    height: 1000,
  });

  const debt = page.locator("section[aria-labelledby='debt-heading']");
  const metrics = debt
    .getByText("Starting debt", { exact: true })
    .locator("..")
    .locator("..");
  const loans = debt
    .getByText("Loans", { exact: true })
    .locator("..")
    .locator("..")
    .locator("..");

  await expect(page.getByRole("region", { name: "Plan summary" })).toHaveClass(
    /print-keep/,
  );
  await expect(metrics).toHaveClass(/print-keep/);
  await expect(loans).toHaveClass(/print-clone/);
  await expect(
    page.locator("figure").filter({
      has: page.getByRole("heading", { name: "Remaining debt" }),
    }),
  ).toHaveClass(/print-keep/);
  await expect(page.locator("#assumptions section")).toHaveClass(/print-keep/);
  await expect(page.getByRole("contentinfo")).toHaveClass(/print-keep/);

  await expect(metrics).toHaveCSS("break-inside", "avoid");
  const boxDecoration = await loans.evaluate((element) => {
    const style = getComputedStyle(element);
    return (
      style.boxDecorationBreak ||
      style.getPropertyValue("box-decoration-break")
    );
  });
  expect(boxDecoration).toBe("clone");
});

test("fills each printed chart card at a desktop viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({
    width: PAPER_CONTENT_WIDTH.A4,
    height: 1000,
  });

  const charts = await page.locator("figure").evaluateAll((figures) =>
    figures.map((figure) => {
      const canvas = figure.querySelector("div[aria-hidden=true]");
      const svgs = [...figure.querySelectorAll("svg.recharts-surface")];
      const svg = svgs.find(
        (candidate) => candidate.getBoundingClientRect().width > 0,
      );
      return {
        title: figure.querySelector("h3")?.textContent ?? "chart",
        canvasWidth: canvas?.getBoundingClientRect().width ?? 0,
        svgWidth: svg?.getBoundingClientRect().width ?? 0,
      };
    }),
  );

  expect(charts.length).toBeGreaterThan(0);
  for (const chart of charts) {
    expect(chart.canvasWidth, chart.title).toBeGreaterThan(0);
    expect(chart.svgWidth, chart.title).toBeGreaterThan(0);
    expect(chart.svgWidth, chart.title).toBeLessThanOrEqual(
      chart.canvasWidth + 1,
    );
    expect(chart.svgWidth / chart.canvasWidth, chart.title).toBeGreaterThan(
      0.9,
    );
  }
});

test("uses a fixed-size print copy for every chart from desktop and mobile", async ({
  page,
}) => {
  const sources = [
    { name: "desktop", width: 1440, height: 1000 },
    { name: "mobile", width: 390, height: 844 },
  ];

  for (const source of sources) {
    for (const [paper, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
      await page.setViewportSize({
        width: source.width,
        height: source.height,
      });
      await page.goto("/");
      await page.emulateMedia({ media: "print" });
      await page.setViewportSize({ width, height: 1000 });

      const charts = await page.locator("figure").evaluateAll((figures) =>
        figures.map((figure) => {
          const canvas = figure.querySelector("div[aria-hidden=true]");
          const printSvg = figure.querySelector(
            ".print-only svg.recharts-surface",
          );
          const canvasWidth = canvas?.getBoundingClientRect().width ?? 0;
          const printWidth = printSvg?.getBoundingClientRect().width ?? 0;
          return {
            title: figure.querySelector("h3")?.textContent ?? "chart",
            canvasWidth,
            printWidth,
          };
        }),
      );

      expect(charts.length, `${source.name}/${paper}`).toBeGreaterThan(0);
      for (const chart of charts) {
        const label = `${source.name}/${paper}/${chart.title}`;
        expect(chart.printWidth, label).toBeGreaterThan(0);
        expect(chart.printWidth, label).toBeLessThanOrEqual(
          chart.canvasWidth + 1,
        );
        expect(chart.printWidth / chart.canvasWidth, label).toBeGreaterThan(
          0.9,
        );
      }
    }
  }
});

test("keeps print charts filling their cards from a mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({
    width: PAPER_CONTENT_WIDTH.A4,
    height: 1000,
  });

  for (const title of [
    "Portfolio balance over time",
    "Income by source",
    "Gross, tax, and net",
    "Portfolio composition",
    "Remaining debt",
    "Cumulative interest",
  ]) {
    const card = chartCard(page, title);
    await expect(card, title).toBeVisible();

    const metrics = await card.evaluate((figure) => {
      const canvas = figure.querySelector("div[aria-hidden=true]");
      const svgs = [...figure.querySelectorAll("svg.recharts-surface")];
      const svg = svgs.find(
        (candidate) => candidate.getBoundingClientRect().width > 0,
      );
      return {
        canvasWidth: canvas?.getBoundingClientRect().width ?? 0,
        svgWidth: svg?.getBoundingClientRect().width ?? 0,
        svgHeight: svg?.getBoundingClientRect().height ?? 0,
      };
    });

    expect(metrics.svgWidth, title).toBeGreaterThan(0);
    expect(metrics.svgHeight, title).toBeGreaterThan(0);
    expect(metrics.svgWidth / metrics.canvasWidth, title).toBeGreaterThan(0.9);
  }
});

test("prints charts with visible data at Letter and A4 widths", async ({
  page,
}) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });

    const charts = await page
      .locator("figure svg.recharts-surface")
      .evaluateAll((svgs) =>
        svgs
          .map((svg) => {
            const rect = svg.getBoundingClientRect();
            return {
              width: rect.width,
              height: rect.height,
              paths: svg.querySelectorAll("path").length,
            };
          })
          .filter((chart) => chart.width > 0),
      );

    expect(charts.length, format).toBeGreaterThan(0);
    for (const chart of charts) {
      expect(chart.width, format).toBeGreaterThan(0);
      expect(chart.height, format).toBeGreaterThan(0);
      expect(chart.paths, format).toBeGreaterThan(0);
      expect(chart.width, format).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("prints the report on white surfaces", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });

  const backgrounds = await page.evaluate(() => {
    const read = (selector: string) => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).backgroundColor : null;
    };

    return {
      body: read("body"),
      app: read("#root > div"),
      chartFrame: read("figure"),
      summaryCard: read("section[aria-label='Plan summary'] article"),
    };
  });

  expect(backgrounds.body).toBe("rgb(255, 255, 255)");
  expect(backgrounds.app).toBe("rgb(255, 255, 255)");
  expect(backgrounds.chartFrame).toBe("rgb(255, 255, 255)");
  expect(backgrounds.summaryCard).toBe("rgb(255, 255, 255)");
});

test("fills a three-card print summary across one row", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Late starter/ }).click();
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });

    const summary = page.getByRole("region", { name: "Plan summary" });
    const cards = summary.locator("article");
    await expect(cards, format).toHaveCount(3);

    const geometry = await summary.evaluate((element) => {
      const section = element.getBoundingClientRect();
      const rects = [...element.querySelectorAll("article")].map((card) => {
        const rect = card.getBoundingClientRect();
        return {
          top: rect.top,
          left: rect.left,
          right: rect.right,
        };
      });

      return {
        columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
        sectionLeft: section.left,
        sectionRight: section.right,
        rects,
      };
    });

    expect(geometry.columns, format).toBe(3);
    expect(
      new Set(geometry.rects.map((rect) => Math.round(rect.top))).size,
      format,
    ).toBe(1);
    expect(geometry.rects[0]?.left, format).toBeGreaterThanOrEqual(
      geometry.sectionLeft,
    );
    expect(
      geometry.sectionRight - (geometry.rects.at(-1)?.right ?? 0),
      format,
    ).toBeLessThanOrEqual(2);
  }
});

test("keeps a four-card print summary two-by-two", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Public-sector pension/ }).click();
  await page.emulateMedia({ media: "print" });

  for (const [format, width] of Object.entries(PAPER_CONTENT_WIDTH)) {
    await page.setViewportSize({ width, height: 1000 });

    const summary = page.getByRole("region", { name: "Plan summary" });
    const cards = summary.locator("article");
    await expect(cards, format).toHaveCount(4);

    const geometry = await summary.evaluate((element) => ({
      columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
      rows: new Set(
        [...element.querySelectorAll("article")].map((card) =>
          Math.round(card.getBoundingClientRect().top),
        ),
      ).size,
    }));

    expect(geometry.columns, format).toBe(2);
    expect(geometry.rows, format).toBe(2);
  }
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
      table.getByRole("columnheader", { name: "Year" }),
      format,
    ).toBeVisible();
    await expect(
      table.locator("thead tr").last().locator("th").first(),
      format,
    ).toHaveText("Year");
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
    ).toHaveCount(0);
    await expect(
      table.getByRole("columnheader", { name: "Cumulative debt interest" }),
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
