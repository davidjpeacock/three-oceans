import { expect, test, type Locator, type Page } from "@playwright/test";

const DEFAULT_SAMPLE = "Public-sector pension";
const COUPLE_SAMPLE = "Couple retiring together";

async function openSample(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(
    page.getByRole("heading", { level: 1, name }),
  ).toBeVisible();
}

async function readRules(region: Locator, portfolioLabel = "Portfolio balance") {
  await region.scrollIntoViewIfNeeded();
  return region.evaluate((element, portfolioLabel) => {
    const table = element.querySelector("table");
    if (!table) throw new Error("missing table");
    const groupRow = table.querySelector("thead tr:first-child");
    const columnRow = table.querySelector("thead tr:last-child");
    const bodyRows = [...table.querySelectorAll("tbody tr")];
    const lastBodyRow = bodyRows.at(-1);
    if (!groupRow || !columnRow || bodyRows.length === 0 || !lastBodyRow) {
      throw new Error("missing table rows");
    }
    const rect = (node: Element) => node.getBoundingClientRect();
    const style = (node: Element) => getComputedStyle(node);
    const groupCells = [...groupRow.children] as HTMLTableCellElement[];
    const headerCells = [...columnRow.children] as HTMLTableCellElement[];
    const firstBodyCells = [
      ...bodyRows[0]!.children,
    ] as HTMLTableCellElement[];
    const firstGroup = groupCells[0]!;
    const summaryGroup = groupCells[1]!;
    const yearHeader = headerCells[0]!;
    const ageHeader = headerCells[1]!;
    const portfolioIndex = headerCells.findIndex(
      (cell) => cell.textContent?.trim() === portfolioLabel,
    );
    if (portfolioIndex < 0) throw new Error("missing portfolio column");

    const groupStarts: { cell: HTMLTableCellElement; column: number }[] = [];
    let column = 0;
    for (const cell of groupCells) {
      groupStarts.push({ cell, column });
      column += cell.colSpan;
    }

    return {
      paneLeft: rect(element).left,
      paneBorderTopColor: style(element).borderTopColor,
      groupRowTop: rect(groupRow).top,
      groupRowBottom: rect(groupRow).bottom,
      columnRowTop: rect(columnRow).top,
      columnRowBottom: rect(columnRow).bottom,
      columnBorderBottomColor: style(headerCells[0]!).borderBottomColor,
      lastBodyBottom: rect(lastBodyRow).bottom,
      firstGroup: {
        text: firstGroup.textContent?.trim() ?? "",
        colSpan: firstGroup.colSpan,
        right: rect(firstGroup).right,
        top: rect(firstGroup).top,
        borderRight: style(firstGroup).borderRightWidth,
        borderBottom: style(firstGroup).borderBottomWidth,
        borderBottomColor: style(firstGroup).borderBottomColor,
        position: style(firstGroup).position,
        scrollWidth: firstGroup.scrollWidth,
        clientWidth: firstGroup.clientWidth,
      },
      summaryGroup: {
        text: summaryGroup.textContent?.trim() ?? "",
        left: rect(summaryGroup).left,
        borderLeft: style(summaryGroup).borderLeftWidth,
        borderBottom: style(summaryGroup).borderBottomWidth,
        colSpan: summaryGroup.colSpan,
      },
      yearHeader: {
        text: yearHeader.textContent?.trim() ?? "",
        right: rect(yearHeader).right,
        top: rect(yearHeader).top,
        borderRight: style(yearHeader).borderRightWidth,
        position: style(yearHeader).position,
      },
      ageHeader: {
        right: rect(ageHeader).right,
        borderLeft: style(ageHeader).borderLeftWidth,
        position: style(ageHeader).position,
        groupStart: ageHeader.dataset.groupStart ?? null,
      },
      portfolio: {
        headerBorderLeft: style(headerCells[portfolioIndex]!).borderLeftWidth,
        bodyBorderLeft:
          style(firstBodyCells[portfolioIndex]!).borderLeftWidth,
      },
      body: {
        firstRight: rect(firstBodyCells[0]!).right,
        firstBorderRight: style(firstBodyCells[0]!).borderRightWidth,
        ageBorderLeft: style(firstBodyCells[1]!).borderLeftWidth,
        everyFirstRight: bodyRows.every(
          (row) => style(row.children[0]!).borderRightWidth === "1px",
        ),
      },
      fencedGroups: groupStarts.slice(2).map(({ cell, column }) => ({
        text: cell.textContent?.trim() ?? "",
        left: rect(cell).left,
        top: rect(cell).top,
        borderLeft: style(cell).borderLeftWidth,
        borderBottom: style(cell).borderBottomWidth,
        columnLeft: rect(headerCells[column]!).left,
        columnBorderLeft: style(headerCells[column]!).borderLeftWidth,
        bodyBorderLeft: style(firstBodyCells[column]!).borderLeftWidth,
      })),
      bodyGroupStarts: headerCells
        .map((cell, index) => ({ cell, index }))
        .filter(
          ({ cell, index }) =>
            index > 1 && cell.dataset.groupStart === "true",
        )
        .map(({ cell, index }) => ({
          index,
          borderLeft: style(cell).borderLeftWidth,
        })),
    };
  }, portfolioLabel);
}

type RuleGeometry = Awaited<ReturnType<typeof readRules>>;

function expectClose(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThan(1);
}

function expectFullHeightRules(geometry: RuleGeometry, atRest = false) {
  expect(geometry.firstGroup.colSpan).toBe(1);
  expect(geometry.firstGroup.position).toBe("sticky");
  expect(geometry.firstGroup.borderRight).toBe("1px");
  expect(geometry.firstGroup.borderBottom).toBe("1px");
  expect(geometry.paneBorderTopColor).toBe(
    geometry.firstGroup.borderBottomColor,
  );
  expect(geometry.firstGroup.borderBottomColor).toBe(
    geometry.columnBorderBottomColor,
  );
  expect(geometry.firstGroup.scrollWidth).toBeLessThanOrEqual(
    geometry.firstGroup.clientWidth + 1,
  );
  expectClose(geometry.firstGroup.top, geometry.groupRowTop);
  expectClose(geometry.firstGroup.right, geometry.yearHeader.right);
  expectClose(geometry.firstGroup.right, geometry.body.firstRight);

  expect(geometry.summaryGroup.borderLeft).toBe("0px");
  expect(geometry.summaryGroup.borderBottom).toBe("1px");
  expect(geometry.summaryGroup.colSpan).toBeGreaterThan(1);
  // The Summary cell scrolls under the frozen group; it only meets the frozen
  // edge at rest.
  if (atRest) {
    expectClose(geometry.summaryGroup.left, geometry.firstGroup.right);
  }

  expect(geometry.yearHeader.borderRight).toBe("1px");
  expect(geometry.yearHeader.position).toBe("sticky");
  expectClose(geometry.yearHeader.top, geometry.columnRowTop);
  expectClose(geometry.columnRowTop, geometry.groupRowBottom);
  expect(geometry.lastBodyBottom).toBeGreaterThan(geometry.columnRowBottom);

  expect(geometry.ageHeader.borderLeft).toBe("0px");
  expect(geometry.ageHeader.position).toBe("static");
  expect(geometry.ageHeader.groupStart).toBe("true");
  expect(geometry.portfolio.headerBorderLeft).toBe("0px");
  expect(geometry.portfolio.bodyBorderLeft).toBe("0px");
  expect(geometry.body.firstBorderRight).toBe("1px");
  expect(geometry.body.ageBorderLeft).toBe("0px");
  expect(geometry.body.everyFirstRight).toBe(true);

  expect(geometry.fencedGroups.length).toBeGreaterThan(0);
  for (const group of geometry.fencedGroups) {
    expect(group.borderLeft).toBe("1px");
    expect(group.borderBottom).toBe("1px");
    expectClose(group.left, group.columnLeft);
    expect(group.columnBorderLeft).toBe("1px");
    expect(group.bodyBorderLeft).toBe("1px");
    expectClose(group.top, geometry.groupRowTop);
  }
  expect(geometry.bodyGroupStarts.length).toBeGreaterThan(0);
  for (const cell of geometry.bodyGroupStarts) {
    expect(cell.borderLeft).toBe("1px");
  }
}

test("draws full-height group rules in all three timeline tables", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSample(page, DEFAULT_SAMPLE);

  await page.locator("summary").filter({ hasText: "Monthly detail" }).click();

  const names = [
    "Annual pre-retirement timeline",
    "Monthly pre-retirement detail timeline",
    "Annual retirement drawdown timeline",
  ];
  for (const name of names) {
    const region = page.getByRole("region", { name });
    await expect(region).toBeVisible();
    const geometry = await readRules(region);
    expect(geometry.firstGroup.text).toBe("Timeline");
    expect(geometry.summaryGroup.text).toBe("Summary");
    expectFullHeightRules(geometry, true);
  }
});

test("keeps both ages in the scrolling summary of a two-person plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSample(page, COUPLE_SAMPLE);

  const region = page.getByRole("region", {
    name: "Annual retirement drawdown timeline",
  });
  const before = await readRules(region);
  expectFullHeightRules(before, true);

  const headers = await region.evaluate((element) => {
    const row = element.querySelector("thead tr:last-child");
    if (!row) throw new Error("missing header row");
    return [...row.children].map((cell) => cell.textContent?.trim() ?? "");
  });
  const partnerIndex = headers.indexOf("Partner age");
  expect(partnerIndex).toBeGreaterThan(1);
  expect(partnerIndex).toBeLessThan(1 + before.summaryGroup.colSpan);

  await region.evaluate((element) => {
    element.scrollLeft = 600;
    element.scrollTop = 200;
  });
  await page.waitForTimeout(150);

  const after = await readRules(region);
  expectFullHeightRules(after);
  expect(after.yearHeader.right - after.paneLeft).toBeLessThan(150);
  expect(after.ageHeader.right).toBeLessThan(after.paneLeft);
  expect(after.yearHeader.position).toBe("sticky");
  expect(after.ageHeader.position).toBe("static");
});

test.describe("French timeline rules", () => {
  test.use({ locale: "fr-CA" });

  test("fits the long frozen-group label and keeps the rules aligned", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Rente du secteur public",
      }),
    ).toBeVisible();

    const region = page.getByRole("region", {
      name: "Chronologie annuelle du décaissement à la retraite",
    });
    const geometry = await readRules(region, "Solde du portefeuille");
    expect(geometry.firstGroup.text).toBe("Chronologie");
    expect(geometry.summaryGroup.text).toBe("Sommaire");
    expect(geometry.yearHeader.text).toBe("Année");
    expectFullHeightRules(geometry, true);
  });
});
