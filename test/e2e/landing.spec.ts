import { expect, test, type Page } from "@playwright/test";

function chartCard(page: Page, title: string) {
  return page
    .locator("figure")
    .filter({ has: page.getByRole("heading", { name: title }) });
}

async function openSample(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(
    page.getByRole("heading", { level: 1, name }),
  ).toBeVisible();
}

async function openFirstHomeSample(page: Page) {
  await openSample(page, "First home purchase");
}

async function chartFill(card: ReturnType<typeof chartCard>) {
  return card.evaluate((figure) => {
    const canvas = figure.querySelector("div[aria-hidden=true]");
    const svgs = [...figure.querySelectorAll("svg.recharts-surface")];
    const svg = svgs.find(
      (candidate) => candidate.getBoundingClientRect().width > 0,
    );
    return {
      canvasWidth: canvas?.getBoundingClientRect().width ?? 0,
      svgWidth: svg?.getBoundingClientRect().width ?? 0,
    };
  });
}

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
  await expect(page.getByText("Sample plan", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Partner age" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("columnheader", { name: "Partner tax" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /inside the drawdown/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(page.getByText("View data table").first()).toBeVisible();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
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

test("shows the home purchase schedule as a table on desktop", async ({
  page,
}) => {
  await openFirstHomeSample(page);

  await expect(
    page.getByRole("table", {
      name: "Home Buyers' Plan — Participation 1",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("list", {
      name: "Home Buyers' Plan — Participation 1",
    }),
  ).toBeHidden();
});

test("opens the workplace DC pension sample and its form fields", async ({
  page,
}) => {
  await openSample(page, "Workplace DC pension");

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await expect(page.getByLabel("Pensionable earnings")).toHaveValue("112000");
  await expect(page.getByLabel("Contribution basis")).toHaveValue(
    "Percent",
  );
  await expect(page.getByLabel("Your contribution (%)")).toHaveValue("7.5");
  await expect(page.getByLabel("Employer contribution (%)")).toHaveValue(
    "6",
  );
  await expect(page.getByLabel("Employer cap basis")).toHaveValue(
    "Percent",
  );
  await expect(page.getByLabel("Employer annual cap (%)")).toHaveValue("5");
  await expect(page.getByLabel("At retirement, convert to")).toHaveValue(
    "LIF",
  );
  await expect(
    page.getByText(/Monthly contributions: \$700.00 employee, \$560.00 employer/),
  ).toBeVisible();
  await expect(page.getByLabel("Pay frequency")).toHaveValue("Annual");
  await page.getByLabel("Pay frequency").selectOption("BiWeekly");
  await expect(page.getByLabel("Pensionable earnings")).toHaveValue(
    /4307\.69/,
  );
  await expect(
    page.getByText(
      /Per payment over 26 payments a year: \$323.08 employee, \$258.46 employer/,
    ),
  ).toBeVisible();
  await expect(page.getByLabel("CPP/QPP amount unit")).toHaveValue("Annual");
  await expect(page.getByLabel("CPP/QPP at 65")).toHaveValue("13800");
  await page.getByLabel("CPP/QPP amount unit").selectOption("Monthly");
  await expect(page.getByLabel("CPP/QPP at 65")).toHaveValue("1150");
  await expect(page.getByLabel("Income amount unit")).toHaveValue("Annual");
  await expect(page.getByLabel("Desired after-tax income")).toHaveValue(
    "60000",
  );
  await page.getByLabel("Income amount unit").selectOption("Monthly");
  await expect(page.getByLabel("Desired after-tax income")).toHaveValue(
    "5000",
  );
});

test("shows a debt-only sample without retirement surfaces", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Debt payoff only/ }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Debt payoff only" }),
  ).toBeVisible();
  await expect(page.getByText(/ON · 2 loans · Debt payoff/)).toBeVisible();
  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByText("Starting debt")).toBeVisible();
  await expect(summary.getByText("Initial monthly payment")).toBeVisible();
  await expect(summary.getByText("Avalanche")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toHaveCount(0);
});

test("opens the already-retired sample without an accumulation runway", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /Already retired/ }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Already retired" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Retired at 65 · modeled from age \d+/).last(),
  ).toBeVisible();

  const summary = page.getByRole("region", { name: "Plan summary" });
  await expect(summary.getByText("Portfolio today")).toBeVisible();
  await expect(summary.getByText("Portfolio at retirement")).toHaveCount(0);
  await expect(page.getByText("Monthly detail")).toHaveCount(0);
  await expect(
    page.getByText("Drawdown start", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /inside the drawdown/i }),
  ).toBeVisible();
});

test("flags drawdown years that fall below the after-tax target", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /LIRA across a job change/ })
    .click();

  await expect(
    page.getByRole("heading", { level: 1, name: "LIRA across a job change" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What the plan can sustain" }),
  ).toBeVisible();
  await expect(page.getByText(/target is not met in/i)).toBeVisible();
  await expect(
    page.getByText(/Highlighted years fall below the after-tax target/),
  ).toBeVisible();

  const table = page.getByRole("region", {
    name: "Annual retirement drawdown timeline",
  });
  await expect(table.locator("tr[data-shortfall]").first()).toBeVisible();
  await expect(table.getByText(/Below target by/).first()).toHaveCount(1);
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

test("fits a two-account pre-retirement grid without horizontal scrolling", async ({
  page,
}) => {
  await openSample(page, "Modest-income renter");

  const region = page.getByRole("region", {
    name: "Annual pre-retirement timeline",
  });
  await expect(region).toBeVisible();

  const geometry = await region.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1);
});

test("expands a chart into a dialog and restores focus", async ({ page }) => {
  await page.goto("/");

  const expand = page.getByRole("button", {
    name: "Expand chart: Portfolio balance over time",
  });
  await expand.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", {
      name: "Portfolio balance over time",
    }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Close expanded chart" }),
  ).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(expand).toBeFocused();
});

test("renders the chart inside every expanded dialog", async ({ page }) => {
  await page.goto("/");

  const expandButtons = page.getByRole("button", { name: /^Expand chart:/ });
  const count = await expandButtons.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    await expandButtons.nth(index).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const metrics = await dialog.evaluate((element) => {
      const canvas = element.querySelector('div[aria-hidden="true"]');
      const svg = [...element.querySelectorAll("svg.recharts-surface")].find(
        (candidate) => candidate.getBoundingClientRect().width > 0,
      );
      return {
        canvasHeight: canvas?.getBoundingClientRect().height ?? 0,
        svgWidth: svg?.getBoundingClientRect().width ?? 0,
        svgHeight: svg?.getBoundingClientRect().height ?? 0,
      };
    });

    expect(metrics.svgWidth).toBeGreaterThan(0);
    expect(metrics.svgHeight).toBeGreaterThan(0);
    expect(metrics.svgHeight / metrics.canvasHeight).toBeGreaterThan(0.8);

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  }
});

test("gives the income chart a full-width results panel", async ({ page }) => {
  await page.goto("/");

  const income = chartCard(page, "Income by source");
  const tax = chartCard(page, "Gross, tax, and net");
  const composition = chartCard(page, "Portfolio composition");

  for (const card of [income, tax, composition]) {
    await expect(card).toBeVisible();
  }

  const boxOf = async (card: ReturnType<typeof chartCard>) => {
    const box = await card.boundingBox();
    if (!box) throw new Error("missing chart card box");
    return box;
  };

  const incomeBox = await boxOf(income);
  const taxBox = await boxOf(tax);
  const compositionBox = await boxOf(composition);

  expect(incomeBox.width).toBeGreaterThan(taxBox.width * 1.5);
  expect(Math.abs(taxBox.y - compositionBox.y)).toBeLessThan(4);
  expect(taxBox.x + taxBox.width).toBeLessThanOrEqual(compositionBox.x + 1);

  for (const card of [income, tax, composition]) {
    const fill = await chartFill(card);
    expect(fill.svgWidth / fill.canvasWidth).toBeGreaterThan(0.9);
  }
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("leads with the plan cover and the sample statement", async ({
    page,
  }) => {
    await page.goto("/");

    const cover = page.getByRole("region", { name: "Plan at a glance" });
    await expect(cover).toBeVisible();
    await expect(cover.getByText("Portfolio at retirement")).toBeVisible();
    await expect(cover.getByText("Debt-free")).toBeVisible();
    await expect(
      page.getByText("Sample plan — synthetic figures, not your plan.").last(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Make it yours" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start from scratch" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Customize this sample" }),
    ).toHaveCount(0);

    const summary = page.getByRole("region", { name: "Plan summary" });
    await expect(
      summary.getByText("Portfolio at retirement"),
    ).toBeHidden();

    const primary = await page
      .getByRole("button", { name: "Make it yours" })
      .boundingBox();
    if (!primary) throw new Error("missing primary action box");
    expect(primary.y + primary.height).toBeLessThanOrEqual(844);

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });

  test("stacks the detail charts without horizontal scrolling", async ({
    page,
  }) => {
    await page.goto("/");

    const income = chartCard(page, "Income by source");
    const tax = chartCard(page, "Gross, tax, and net");
    const composition = chartCard(page, "Portfolio composition");

    for (const card of [income, tax, composition]) {
      await expect(card).toBeVisible();
    }

    const boxOf = async (card: ReturnType<typeof chartCard>) => {
      const box = await card.boundingBox();
      if (!box) throw new Error("missing chart card box");
      return box;
    };

    const incomeBox = await boxOf(income);
    const taxBox = await boxOf(tax);
    const compositionBox = await boxOf(composition);

    expect(taxBox.y).toBeGreaterThan(incomeBox.y);
    expect(compositionBox.y).toBeGreaterThan(taxBox.y);

    for (const card of [income, tax, composition]) {
      const fill = await chartFill(card);
      expect(fill.svgWidth / fill.canvasWidth).toBeGreaterThan(0.9);
    }

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });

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
      .getByRole("button", {
        name: "Expand chart: Portfolio balance over time",
      })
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

  test("shows the home purchase sample as cards without overflow", async ({
    page,
  }) => {
    await openFirstHomeSample(page);

    const cards = page.getByRole("list", {
      name: "Home Buyers' Plan — Participation 1",
    });
    await cards.scrollIntoViewIfNeeded();
    await expect(cards).toBeVisible();
    await expect(
      page.getByRole("table", {
        name: "Home Buyers' Plan — Participation 1",
      }),
    ).toBeHidden();
    await expect(cards.getByText("2032")).toBeVisible();
    await expect(cards.getByText("$2,333").first()).toBeVisible();

    const firstCard = cards.getByRole("listitem").first();
    await firstCard
      .getByRole("button", { name: /Show details/ })
      .click();
    await expect(firstCard.getByRole("region")).toBeVisible();
    await expect(firstCard.getByText("Required")).toBeVisible();
    await expect(
      firstCard.getByRole("button", { name: /Hide details/ }),
    ).toHaveAttribute("aria-expanded", "true");

    const bodyFont = await page.evaluate(
      () => getComputedStyle(document.body).fontFamily,
    );
    const fhsaCards = page.getByRole("list", {
      name: "Qualifying withdrawals",
    });
    const fhsaCard = fhsaCards.getByRole("listitem").first();
    await fhsaCard.getByRole("button", { name: /Show details/ }).click();
    const fhsaAccountFont = await fhsaCard
      .getByText("First-home FHSA")
      .evaluate((element) => getComputedStyle(element).fontFamily);
    const fhsaAmountFont = await fhsaCard
      .getByText("$40,000")
      .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(fhsaAccountFont).toBe(bodyFont);
    expect(fhsaAmountFont).not.toBe(bodyFont);

    const transferCards = page.getByRole("list", { name: "Transfers" });
    const transferCard = transferCards.getByRole("listitem").first();
    await transferCard
      .getByRole("button", { name: /Show details/ })
      .click();
    const transferAmountFont = await transferCard
      .getByText("$5,000")
      .evaluate((element) => getComputedStyle(element).fontFamily);
    const transferFromFont = await transferCard
      .getByText("First-home FHSA")
      .evaluate((element) => getComputedStyle(element).fontFamily);
    const transferTreatmentFont = await transferCard
      .getByText("Tax-free FHSA to RRSP/RRIF")
      .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(transferFromFont).toBe(bodyFont);
    expect(transferTreatmentFont).toBe(bodyFont);
    expect(transferAmountFont).not.toBe(bodyFont);

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);

    await page
      .getByRole("button", {
        name: "Expand chart: Portfolio balance over time",
      })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    const viewport = page.viewportSize();
    if (!box || !viewport) throw new Error("missing dialog geometry");
    expect(box.x).toBeGreaterThanOrEqual(8);
    expect(box.y).toBeGreaterThanOrEqual(8);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 8);
    expect(
      Math.abs(box.x + box.width / 2 - viewport.width / 2),
    ).toBeLessThanOrEqual(4);
    expect(
      Math.abs(box.y + box.height / 2 - viewport.height / 2),
    ).toBeLessThanOrEqual(4);
    const border = await dialog.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        width: Number.parseFloat(style.borderTopWidth),
        radius: Number.parseFloat(style.borderTopLeftRadius),
      };
    });
    expect(border.width).toBeGreaterThan(0);
    expect(border.radius).toBeGreaterThan(0);
    await dialog
      .getByRole("button", { name: "Close expanded chart" })
      .click();
    await expect(dialog).not.toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(
      page.getByRole("table", {
        name: "Home Buyers' Plan — Participation 1",
      }),
    ).toBeVisible();
    await expect(cards).toBeHidden();
  });

  test("marks HBP repayment years that overlap drawdown", async ({
    page,
  }) => {
    await openSample(page, "First home near retirement");

    const cards = page.getByRole("list", {
      name: "Home Buyers' Plan — Participation 1",
    });
    await cards.scrollIntoViewIfNeeded();
    await expect(cards).toBeVisible();
    await expect(page.getByText("Drawdown overlap")).toBeVisible();
    await expect(page.getByText("2036–2046")).toBeVisible();
    await expect(cards.getByText("During drawdown")).toHaveCount(11);

    const overflow = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);
  });
});

test("customizes the couple sample with editable partner fields", async ({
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
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Make it yours/i }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "You & partner" }),
  ).toBeVisible();
  await expect(page.getByLabel("Partner · Birth date")).toBeVisible();
  await expect(
    page.getByLabel("Split eligible pension income"),
  ).toBeChecked();
  await expect(page.getByLabel("Survivor spending (%)")).toHaveValue(
    "70",
  );
  await expect(page.getByLabel("CPP/QPP survivor (%)")).toHaveValue(
    "60",
  );
  await expect(page.getByLabel("Survivor benefit (%)")).toHaveValue(
    "100",
  );
});

test("spaces the partner, pension split, and survivor cards", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring together/ })
    .click();
  await page.getByRole("button", { name: /Make it yours/i }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();

  const layout = await page.evaluate(() => {
    const section = document.querySelector("#identity");
    if (!section) throw new Error("missing identity section");

    const headings = [...section.querySelectorAll("h3")];
    const card = (name: string) => {
      const heading = headings.find(
        (candidate) => candidate.textContent?.trim() === name,
      );
      if (!heading) throw new Error(`missing ${name} card`);

      let node: Element = heading;
      while (
        node.parentElement &&
        node.parentElement.id !== "identity-body" &&
        node.parentElement.parentElement?.id !== "identity-body"
      ) {
        node = node.parentElement;
      }
      return node;
    };

    const cards = ["Partner", "Pension income splitting", "Survivor"].map(card);
    const boxes = cards.map((node) => node.getBoundingClientRect());
    return {
      sameParent: cards.every(
        (node) => node.parentElement === cards[0]?.parentElement,
      ),
      gaps: boxes
        .slice(1)
        .map((box, index) => box.top - boxes[index]!.bottom),
    };
  });

  expect(layout.sameParent).toBe(true);
  for (const gap of layout.gaps) {
    expect(gap).toBeGreaterThanOrEqual(8);
  }
});

test("shows per-person columns for a couple", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring together/ })
    .click();

  await expect(
    page.getByRole("columnheader", { name: "Partner age" }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Partner tax" }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Your after-tax income" }),
  ).toBeVisible();
});

test("shows the survivor transition for a couple with different plan ends", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring together/ })
    .click();

  await expect(
    page.getByText("Survivor transition", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("70% of the lifestyle target", { exact: true }).first(),
  ).toBeVisible();
});

test("shows GIS for a low-income sample", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /TFSA-only saver/ }).click();

  await expect(
    page.getByRole("columnheader", { name: "GIS", exact: true }).first(),
  ).toBeVisible();
});

test("opens the staggered couple sample", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page
    .getByRole("button", { name: /Couple retiring apart/ })
    .click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Couple retiring apart" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeVisible();
});
