import { expect, test, type Locator, type Page } from "@playwright/test";

const PENSION_SAMPLE = "Public-sector pension";
const DC_SAMPLE = "Workplace DC pension";

const CHART_TITLES = [
  "Portfolio balance over time",
  "Income by source",
  "Gross, tax, and net",
  "Portfolio composition",
  "Remaining debt",
  "Cumulative interest",
] as const;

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

async function chartTarget(page: Page, title: string) {
  const card = chartCard(page, title);
  await card.scrollIntoViewIfNeeded();
  const svg = card.locator("svg.recharts-surface").first();
  const box = await svg.boundingBox();
  if (!box) throw new Error(`missing ${title} chart`);
  return { card, svg, box };
}

async function expandedChartTarget(page: Page, title: string) {
  const card = chartCard(page, title);
  await card.scrollIntoViewIfNeeded();
  await card
    .getByRole("button", { name: `Expand chart: ${title}` })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("svg.recharts-surface")).toHaveCount(2);
  const svg = dialog.locator("svg.recharts-surface").first();
  const box = await svg.boundingBox();
  if (!box) throw new Error(`missing expanded ${title} chart`);
  return { dialog, box };
}

function visibleTooltip(card: Locator) {
  return card.locator(".recharts-tooltip-wrapper:visible").first();
}

async function expectInside(
  tooltip: Locator,
  card: Locator,
  page: Page,
) {
  const box = await tooltip.boundingBox();
  const cardBox = await card.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !cardBox || !viewport) {
    throw new Error("missing tooltip, chart card, or viewport box");
  }
  expect(box.x).toBeGreaterThanOrEqual(Math.max(0, cardBox.x) - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(
    Math.min(viewport.width, cardBox.x + cardBox.width) + 1,
  );
}

async function dispatchTouch(
  page: Page,
  type: "touchstart" | "touchmove" | "touchend",
  x: number,
  y: number,
) {
  await page.evaluate(
    ({ type, x, y }) => {
      const target = document.elementFromPoint(x, y);
      if (!target) throw new Error("missing touch target");
      const touch = new Touch({
        identifier: 1,
        target,
        clientX: x,
        clientY: y,
        screenX: x,
        screenY: y,
        pageX: x,
        pageY: y,
        radiusX: 1,
        radiusY: 1,
        force: 1,
      });
      const active = type !== "touchend";
      target.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches: active ? [touch] : [],
          targetTouches: active ? [touch] : [],
          changedTouches: [touch],
        }),
      );
    },
    { type, x, y },
  );
}

async function dispatchPointer(
  page: Page,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  x: number,
  y: number,
) {
  await page.evaluate(
    ({ type, x, y }) => {
      const target = document.elementFromPoint(x, y);
      if (!target) throw new Error("missing pointer target");
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: "touch",
          isPrimary: true,
          buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
          clientX: x,
          clientY: y,
        }),
      );
    },
    { type, x, y },
  );
}

test.describe("chart tooltip touch behavior", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const title of CHART_TITLES) {
    test(`touch releases on ${title}`, async ({ page }) => {
      await openSample(page, PENSION_SAMPLE);
      const { card, box } = await chartTarget(page, title);
      const x = box.x + box.width * 0.4;
      const y = box.y + box.height * 0.45;
      const tooltip = visibleTooltip(card);

      await dispatchTouch(page, "touchstart", x, y);
      await expect(tooltip).toBeVisible();
      await page.waitForTimeout(150);
      await expect(tooltip).toBeVisible();

      await dispatchTouch(page, "touchmove", x + 12, y);
      await expect(tooltip).toBeVisible();

      await dispatchTouch(page, "touchend", x + 12, y);
      await expect(tooltip).toHaveCount(0);
    });

    test(`pointer-only releases on ${title}`, async ({ page }) => {
      await openSample(page, PENSION_SAMPLE);
      const { card, box } = await chartTarget(page, title);
      const x = box.x + box.width * 0.4;
      const y = box.y + box.height * 0.45;
      const tooltip = visibleTooltip(card);

      await dispatchPointer(page, "pointerdown", x, y);
      await expect(tooltip).toBeVisible();

      await dispatchPointer(page, "pointermove", x + 12, y);
      await expect(tooltip).toBeVisible();

      await dispatchPointer(page, "pointerup", x + 12, y);
      await expect(tooltip).toHaveCount(0);
    });
  }

  test("releases when the touch ends outside the chart", async ({ page }) => {
    await openSample(page, PENSION_SAMPLE);
    const { card, box } = await chartTarget(page, "Portfolio composition");
    const x = box.x + box.width * 0.4;
    const y = box.y + box.height * 0.45;
    const tooltip = visibleTooltip(card);

    await dispatchTouch(page, "touchstart", x, y);
    await dispatchTouch(page, "touchmove", x + 12, y);
    await expect(tooltip).toBeVisible();

    await dispatchTouch(page, "touchend", 4, 4);
    await expect(tooltip).toHaveCount(0);
  });

  test("keeps composition tooltip order in step with the legend", async ({
    page,
  }) => {
    // The default sample mounts first. Switching plans must not leave the
    // composition series registered in the previous order.
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: PENSION_SAMPLE }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(DC_SAMPLE) }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: DC_SAMPLE }),
    ).toBeVisible();

    const { card, box } = await chartTarget(page, "Portfolio composition");
    const x = box.x + box.width * 0.4;
    const y = box.y + box.height * 0.45;
    await dispatchTouch(page, "touchstart", x, y);
    const tooltip = visibleTooltip(card);
    await expect(tooltip).toBeVisible();

    const legend = (
      await card
        .getByRole("list", { name: "Portfolio composition legend" })
        .getByRole("listitem")
        .allInnerTexts()
    ).map((label) => label.trim());
    const names = (
      await tooltip.locator("p").evaluateAll((paragraphs) =>
        paragraphs.slice(1).map((paragraph) =>
          paragraph.querySelector("span span:last-child")?.textContent ?? "",
        ),
      )
    ).map((name) => name.trim());

    expect(names.length).toBeGreaterThan(1);
    const positions = names.map((name) => legend.indexOf(name));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    await dispatchTouch(page, "touchend", x + 12, y);
  });

  test("keeps debt tooltip order in step with the legend", async ({ page }) => {
    await openSample(page, PENSION_SAMPLE);
    await page
      .getByRole("group", { name: "Chart view" })
      .getByRole("button", { name: "By loan" })
      .click();

    for (const title of ["Remaining debt", "Cumulative interest"] as const) {
      const { card, box } = await chartTarget(page, title);
      const x = box.x + box.width * 0.4;
      const y = box.y + box.height * 0.45;
      await dispatchTouch(page, "touchstart", x, y);
      const tooltip = visibleTooltip(card);
      await expect(tooltip).toBeVisible();

      const legend = (
        await card
          .getByRole("list", { name: `${title} legend` })
          .getByRole("listitem")
          .allInnerTexts()
      ).map((label) => label.trim());
      const names = (
        await tooltip.locator("p").evaluateAll((paragraphs) =>
          paragraphs.slice(1).map((paragraph) => {
            const name = paragraph.querySelector("span");
            return name?.lastChild?.textContent ?? "";
          }),
        )
      ).map((name) => name.trim());

      expect(names).toEqual(legend);

      await dispatchTouch(page, "touchend", x, y);
    }
  });

  test("keeps composition tooltips sliding from the axis margins to the end", async ({
    page,
  }) => {
    await openSample(page, PENSION_SAMPLE);
    const { card, box } = await chartTarget(page, "Portfolio composition");
    const y = box.y + box.height * 0.45;
    const tooltip = visibleTooltip(card);

    await dispatchTouch(page, "touchstart", box.x + box.width * 0.05, y);
    await expect(tooltip).toBeVisible();

    await dispatchTouch(page, "touchmove", box.x + box.width * 0.4, y);
    await expect(tooltip).toBeVisible();

    await dispatchTouch(page, "touchmove", box.x + box.width * 0.95, y);
    await expect(tooltip).toBeVisible();

    await dispatchTouch(page, "touchend", box.x + box.width * 0.95, y);
    await expect(tooltip).toHaveCount(0);
  });

  test("keeps a held touch from starting a text selection", async ({
    page,
  }) => {
    await openSample(page, PENSION_SAMPLE);
    const card = chartCard(page, "Portfolio composition");
    await expect(card.locator('div[aria-hidden="true"]').first()).toHaveCSS(
      "user-select",
      "none",
    );
    await expect(
      card.locator("svg.recharts-surface text").first(),
    ).toHaveCSS("user-select", "none");

    await card
      .getByRole("button", { name: "Expand chart: Portfolio composition" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('div[aria-hidden="true"]').first()).toHaveCSS(
      "user-select",
      "none",
    );
  });
});

test.describe("chart tooltips at 320px", () => {
  test.use({ viewport: { width: 320, height: 844 }, hasTouch: true });

  for (const title of CHART_TITLES) {
    test(`fits on ${title}`, async ({ page }) => {
      await openSample(page, PENSION_SAMPLE);
      const { card, box } = await chartTarget(page, title);
      const x = box.x + box.width * 0.4;
      const y = box.y + box.height * 0.45;
      const tooltip = visibleTooltip(card);

      await dispatchTouch(page, "touchstart", x, y);
      await dispatchTouch(page, "touchmove", x + 12, y);
      await expect(tooltip).toBeVisible();
      await expectInside(tooltip, card, page);
      await dispatchTouch(page, "touchend", x + 12, y);
    });
  }

  test("stacks long composition values below their labels", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: /^Edit plan/ }).click();
    await page.getByLabel("Starting balance").first().fill("999999999");
    await page.getByRole("button", { name: "View results" }).first().click();
    await expect(
      page.getByRole("heading", { name: "Portfolio composition" }),
    ).toBeVisible();

    const { card, box } = await chartTarget(page, "Portfolio composition");
    const x = box.x + box.width * 0.4;
    const y = box.y + box.height * 0.45;
    await dispatchTouch(page, "touchstart", x, y);
    const tooltip = visibleTooltip(card);
    await expect(tooltip).toBeVisible();

    const row = tooltip.locator("p").nth(1);
    const boxes = await row.locator(":scope > span").evaluateAll((spans) =>
      spans.map((span) => {
        const box = span.getBoundingClientRect();
        return {
          top: box.top,
          bottom: box.bottom,
          left: box.left,
          right: box.right,
        };
      }),
    );
    expect(boxes).toHaveLength(2);
    expect(boxes[1]!.top).toBeGreaterThanOrEqual(boxes[0]!.bottom - 1);

    const overflows = await tooltip.evaluate((node) => {
      const rows = [...node.querySelectorAll("p")];
      return [node, ...rows].some(
        (element) => element.scrollWidth > element.clientWidth + 1,
      );
    });
    expect(overflows).toBe(false);

    await dispatchTouch(page, "touchend", x + 12, y);
  });
});

test.describe("chart tooltips on desktop", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const title of CHART_TITLES) {
    test(`hover shows and leaves on ${title}`, async ({ page }) => {
      await openSample(page, PENSION_SAMPLE);
      const { card, svg, box } = await chartTarget(page, title);

      await svg.hover({
        position: { x: box.width * 0.4, y: box.height * 0.45 },
      });
      const tooltip = visibleTooltip(card);
      await expect(tooltip).toBeVisible();
      expect(
        await tooltip.evaluate(
          (element) => getComputedStyle(element).transitionDuration,
        ),
      ).toBe("0s");
      await expectInside(tooltip, card, page);

      await page.mouse.move(0, 0);
      await expect(tooltip).toHaveCount(0);
    });
  }
});

for (const width of [1280, 412, 390, 360, 320]) {
  test.describe(`composition tooltip at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("stays inside the chart card through a glide", async ({ page }) => {
      await openSample(page, DC_SAMPLE);
      const { card, svg, box } = await chartTarget(
        page,
        "Portfolio composition",
      );

      for (const x of [100, 140, 200]) {
        await svg.hover({ position: { x, y: box.height * 0.45 } });
        const tooltip = visibleTooltip(card);
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toContainText("Workplace DC pension");
        await expectInside(tooltip, card, page);
      }
    });
  });
}

test("mounts the expanded chart only when opened", async ({ page }) => {
  await openSample(page, PENSION_SAMPLE);
  const card = chartCard(page, "Portfolio composition");
  const dialog = page.getByRole("dialog");

  await expect(card.locator("svg.recharts-surface")).toHaveCount(2);
  await expect(dialog.locator("svg.recharts-surface")).toHaveCount(0);

  await card
    .getByRole("button", { name: "Expand chart: Portfolio composition" })
    .click();
  await expect(dialog.locator("svg.recharts-surface")).toHaveCount(2);
});

test.describe("expanded chart tooltips", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const title of CHART_TITLES) {
    test(`releases in the expanded ${title} chart`, async ({ page }) => {
      await openSample(page, PENSION_SAMPLE);
      const { dialog, box } = await expandedChartTarget(page, title);
      const x = box.x + box.width * 0.4;
      const y = box.y + box.height * 0.45;
      const tooltip = dialog
        .locator(".recharts-tooltip-wrapper:visible")
        .first();

      await dispatchTouch(page, "touchstart", x, y);
      await expect(tooltip).toBeVisible();
      await page.waitForTimeout(150);
      await expect(tooltip).toBeVisible();

      await dispatchTouch(page, "touchmove", x + 12, y);
      await expect(tooltip).toBeVisible();

      await dispatchTouch(page, "touchend", x + 12, y);
      await expect(tooltip).toHaveCount(0);
    });

    test(`updates after pointer-only gestures following a touch on ${title}`, async ({
      page,
    }) => {
      await openSample(page, PENSION_SAMPLE);
      const { dialog, box } = await expandedChartTarget(page, title);
      const y = box.y + box.height * 0.45;
      // Both points sit well inside the drawdown range; some charts show no
      // tooltip when every series is zero at the far left of the plot.
      const leftX = box.x + box.width * 0.4;
      const middleX = box.x + box.width * 0.6;
      const tooltip = dialog
        .locator(".recharts-tooltip-wrapper:visible")
        .first();
      const header = tooltip.locator("p").first();

      // Some Android gestures after the first deliver pointer events without
      // touch events. The pointer path must still seed a new active point.
      await dispatchTouch(page, "touchstart", leftX, y);
      await expect(tooltip).toBeVisible();
      const first = await header.innerText();
      await dispatchTouch(page, "touchend", leftX, y);
      await expect(tooltip).toHaveCount(0);

      await dispatchPointer(page, "pointerdown", middleX, y);
      await expect(tooltip).toBeVisible();
      await expect(header).not.toHaveText(first);
      const middle = await header.innerText();

      await dispatchPointer(page, "pointermove", middleX + 40, y);
      await expect(header).not.toHaveText(middle);
      await dispatchPointer(page, "pointerup", middleX + 40, y);
      await expect(tooltip).toHaveCount(0);
    });
  }
});
