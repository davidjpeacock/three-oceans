import { expect, test } from "@playwright/test";

test.describe("mobile header", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("stays compact, hides on scroll down, and returns on scroll up", async ({
    page,
  }) => {
    await page.goto("/");

    const header = page.getByRole("banner");
    const initial = await header.boundingBox();
    if (!initial) throw new Error("missing header box");
    expect(initial.height).toBeLessThanOrEqual(844 * 0.25);

    await expect(
      page.getByRole("button", { name: "Plans", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^New plan/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeHidden();

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(header).toHaveAttribute("data-hidden", "true");
    const hidden = await header.boundingBox();
    expect(hidden?.y ?? 0).toBeLessThan(0);

    await page.evaluate(() => window.scrollTo(0, 500));
    await expect(header).not.toHaveAttribute("data-hidden", "true");
    const revealed = await header.boundingBox();
    expect(revealed?.y ?? -1).toBeGreaterThanOrEqual(0);

    await page.getByRole("button", { name: "More" }).click();
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Print report" }),
    ).toBeVisible();
    const open = await header.boundingBox();
    expect(open?.height ?? 0).toBeLessThanOrEqual(initial.height + 1);

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeHidden();

    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      window.scrollTo(0, 900);
    });
    await expect(header).toHaveAttribute("data-hidden", "true");

    await page.getByRole("button", { name: "More" }).focus();
    await expect(header).not.toHaveAttribute("data-hidden", "true");
  });

  test("folds the draft warning into Edit plan", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: /^New plan/ }).click();
    await page.getByRole("button", { name: "View results" }).first().click();

    await page.getByRole("button", { name: "Plans", exact: true }).click();
    const editPlan = page.getByRole("button", { name: /^Edit plan/ });
    await expect(editPlan).toBeVisible();
    await expect(editPlan).toContainText("Fix the outstanding fields");
    await expect(
      page.getByRole("button", { name: /Your saved plan/ }),
    ).toHaveCount(0);
  });

  test("keeps the Plans panel inside the viewport", async ({ page }) => {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.getByRole("button", { name: "Plans", exact: true }).click();

      const headerBox = await page.getByRole("banner").boundingBox();
      const panelBox = await page.locator("#plans-menu").boundingBox();
      if (!headerBox || !panelBox) throw new Error("missing menu geometry");

      expect(panelBox.x).toBeGreaterThanOrEqual(0);
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width + 1);
      expect(panelBox.y).toBeGreaterThanOrEqual(
        headerBox.y + headerBox.height - 1,
      );

      const bodyWidth = await page.evaluate(
        () => document.body.scrollWidth,
      );
      expect(bodyWidth).toBeLessThanOrEqual(width + 1);
    }
  });

  test("opens Plans with New plan and Edit plan first", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Plans", exact: true }).click();
    const newPlan = page.getByRole("button", { name: /^New plan/ });
    const editPlan = page.getByRole("button", { name: /^Edit plan/ });
    await expect(newPlan).toBeVisible();
    await expect(editPlan).toBeVisible();
    await expect(editPlan).toContainText("Customize this sample");
    await expect(page.getByText("Sample scenarios")).toBeVisible();

    const [newBox, editBox] = await Promise.all([
      newPlan.boundingBox(),
      editPlan.boundingBox(),
    ]);
    if (!newBox || !editBox) throw new Error("missing Plans menu items");
    expect(newBox.y).toBeLessThan(editBox.y);
  });

  test("lists the saved plan between Edit plan and the samples", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Make it yours" }).click();

    const nav = page.getByRole("navigation", {
      name: "Plan form sections",
    });
    await nav
      .locator("xpath=..")
      .getByRole("button", { name: "View results" })
      .click();

    await page.getByRole("button", { name: "Plans", exact: true }).click();
    const newPlan = page.getByRole("button", { name: /^New plan/ });
    const editPlan = page.getByRole("button", { name: /^Edit plan/ });
    const savedPlan = page.getByRole("button", {
      name: /Public-sector pension A defined-benefit pension/,
    });
    await expect(savedPlan).toHaveAttribute("aria-current", "page");

    const [newBox, editBox, savedBox] = await Promise.all([
      newPlan.boundingBox(),
      editPlan.boundingBox(),
      savedPlan.boundingBox(),
    ]);
    if (!newBox || !editBox || !savedBox) {
      throw new Error("missing Plans menu items");
    }
    expect(newBox.y).toBeLessThan(editBox.y);
    expect(editBox.y).toBeLessThan(savedBox.y);
  });

  test("keeps Edit plan in the Plans menu on saved-plan results", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Make it yours" }).click();

    const nav = page.getByRole("navigation", {
      name: "Plan form sections",
    });
    await nav
      .locator("xpath=..")
      .getByRole("button", { name: "View results" })
      .click();

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Public-sector pension",
      }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Edit plan/ })).toHaveCount(
      0,
    );

    await page.getByRole("button", { name: "More" }).click();
    await expect(
      page.getByRole("button", { name: "Print report" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Edit plan/ })).toHaveCount(
      0,
    );
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Plans", exact: true }).click();
    await page.getByRole("button", { name: /^Edit plan/ }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeVisible();
  });

  test("opens the model scope from More and returns focus", async ({ page }) => {
    await page.goto("/");
    const more = page.getByRole("button", { name: "More" });
    await more.click();
    await page
      .locator("#header-actions")
      .getByRole("button", { name: "What the model does" })
      .click();

    await expect(
      page.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Close the model scope" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(more).toBeFocused();
  });

  test("keeps the Plans and More controls clear at narrow widths", async ({
    page,
  }) => {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");

      const plans = page.getByRole("button", {
        name: "Plans",
        exact: true,
      });
      const more = page.getByRole("button", { name: "More" });
      const plansBox = await plans.boundingBox();
      const moreBox = await more.boundingBox();
      if (!plansBox || !moreBox) throw new Error("missing header control");

      expect(
        plansBox.x + plansBox.width,
        `Plans overlaps More at ${width}px`,
      ).toBeLessThanOrEqual(moreBox.x);

      await expect(
        page.getByRole("link", { name: /Three Oceans/ }),
      ).toBeVisible();

      if (width < 360) {
        await expect(
          page.getByRole("button", { name: "Switch to French" }),
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole("button", { name: "English" }),
        ).toBeVisible();
      }

      const bodyWidth = await page.evaluate(
        () => document.body.scrollWidth,
      );
      expect(bodyWidth).toBeLessThanOrEqual(width + 1);
    }
  });

  test("lands section anchors below the header", async ({ page }) => {
    await page.goto("/");

    const overview = page.locator("#overview");
    await overview.evaluate((element) => element.scrollIntoView());
    await page.waitForTimeout(350);

    const geometry = await page.evaluate(() => {
      const header = document.querySelector("header");
      const target = document.querySelector("#overview");
      if (!header || !target) throw new Error("missing geometry targets");
      return {
        headerBottom: header.getBoundingClientRect().bottom,
        targetTop: target.getBoundingClientRect().top,
      };
    });

    expect(geometry.targetTop).toBeGreaterThanOrEqual(
      Math.max(0, geometry.headerBottom) - 1,
    );
  });

  test("pins the results section menu and follows the returned header", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
    });

    const header = page.getByRole("banner");
    const menu = page.getByRole("navigation", { name: "Result sections" });
    const bar = menu.locator("xpath=..");
    await expect(menu).toBeVisible();
    await expect(bar).toBeVisible();

    const initial = await bar.boundingBox();
    if (!initial) throw new Error("missing section bar box");
    expect(initial.y).toBeGreaterThan(0);

    await page.evaluate(() => window.scrollTo(0, 2500));
    await expect(header).toHaveAttribute("data-hidden", "true");
    await expect
      .poll(async () => Math.abs((await bar.boundingBox())?.y ?? 999))
      .toBeLessThanOrEqual(1);

    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(header).not.toHaveAttribute("data-hidden", "true");
    await expect
      .poll(async () => {
        const [barBox, headerBox] = await Promise.all([
          bar.boundingBox(),
          header.boundingBox(),
        ]);
        if (!barBox || !headerBox) return false;
        const gap = barBox.y - (headerBox.y + headerBox.height);
        return gap >= 0 && gap <= 24;
      })
      .toBe(true);

    await menu.getByRole("link", { name: "Overview", exact: true }).click();
    await expect
      .poll(async () => {
        const [barBox, targetBox] = await Promise.all([
          bar.boundingBox(),
          page.locator("#overview").boundingBox(),
        ]);
        if (!barBox || !targetBox) return -999;
        return targetBox.y - (barBox.y + barBox.height);
      })
      .toBeGreaterThanOrEqual(-1);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect
      .poll(async () => {
        const box = await bar.boundingBox();
        return box ? Math.abs(box.y - initial.y) : 999;
      })
      .toBeLessThanOrEqual(2);
  });
});

test.describe("mobile header in landscape", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("keeps the chrome budget", async ({ page }) => {
    await page.goto("/");

    const header = page.getByRole("banner");
    const box = await header.boundingBox();
    if (!box) throw new Error("missing header box");
    expect(box.height).toBeLessThanOrEqual(390 * 0.25);
  });
});

test.describe("desktop header", () => {
  test.use({ viewport: { width: 1280, height: 1000 } });

  test("keeps the sticky bar and visible actions", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("button", { name: "Plans", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Print report" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toBeHidden();
    await expect(
      page.getByRole("button", { name: /^New plan/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^Edit plan/ }),
    ).toHaveCount(0);
  });

  test("pins the results section bar below the taller header", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
    });

    const header = page.getByRole("banner");
    const bar = page
      .getByRole("navigation", { name: "Result sections" })
      .locator("xpath=..");
    const headerBox = await header.boundingBox();
    if (!headerBox) throw new Error("missing header box");

    await page.evaluate(() => window.scrollTo(0, 2500));
    await expect
      .poll(async () => (await bar.boundingBox())?.y ?? -1)
      .toBeGreaterThanOrEqual(headerBox.height - 1);

    const barBox = await bar.boundingBox();
    if (!barBox) throw new Error("missing section bar box");
    expect(barBox.y).toBeLessThanOrEqual(headerBox.height + 24);
  });
});

const TAGLINES = {
  "en-CA": "Canadian Retirement & Debt Wayfinder",
  "fr-CA": "Guide canadien de la retraite et de l'endettement",
} as const;

for (const [locale, taglineText] of Object.entries(TAGLINES)) {
  test.describe(`brand tagline (${locale})`, () => {
    test.use({ locale });

    test("stays visible, attached, and on one line at every width", async ({
      page,
    }) => {
      for (const width of [
        320, 360, 390, 430, 560, 760, 861, 900, 901, 1000, 1120, 1280,
      ]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/");

        const headerBox = await page.getByRole("banner").boundingBox();
        const brandBox = await page
          .getByRole("link", { name: /Three Oceans/ })
          .boundingBox();
        const taglineBox = await page
          .getByText(taglineText, { exact: true })
          .boundingBox();
        if (!headerBox || !brandBox || !taglineBox) {
          throw new Error(`missing header geometry at ${width}px (${locale})`);
        }

        expect(taglineBox.height, `tagline wraps at ${width}px`).toBeLessThan(
          20,
        );
        expect(taglineBox.x).toBeGreaterThanOrEqual(headerBox.x);
        expect(
          taglineBox.x + taglineBox.width,
          `tagline overflows the header at ${width}px`,
        ).toBeLessThanOrEqual(headerBox.x + headerBox.width + 1);
        expect(
          taglineBox.y,
          `tagline is not attached below the wordmark at ${width}px`,
        ).toBeGreaterThanOrEqual(brandBox.y + brandBox.height - 1);
        expect(taglineBox.y + taglineBox.height).toBeLessThanOrEqual(
          headerBox.y + headerBox.height + 1,
        );

        const bodyWidth = await page.evaluate(
          () => document.body.scrollWidth,
        );
        expect(bodyWidth).toBeLessThanOrEqual(width + 1);
      }
    });
  });
}

test.describe("Plans menu layering", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("stays above the timeline and drawdown table headers", async ({
    page,
  }) => {
    await page.goto("/");

    for (const tableName of [
      "Annual pre-retirement timeline",
      "Annual retirement drawdown timeline",
    ]) {
      const region = page.getByRole("region", { name: tableName });
      await region.scrollIntoViewIfNeeded();
      await page.getByRole("button", { name: "Plans", exact: true }).click();

      const menuBox = await page.locator("#plans-menu").boundingBox();
      const headerBox = await region.locator("thead").boundingBox();
      if (!menuBox || !headerBox) {
        throw new Error(`missing geometry for ${tableName}`);
      }

      const x = Math.max(menuBox.x, headerBox.x) + 8;
      const y = Math.max(menuBox.y, headerBox.y) + 8;
      expect(x, `no menu overlap over ${tableName}`).toBeLessThanOrEqual(
        Math.min(menuBox.x + menuBox.width, headerBox.x + headerBox.width),
      );
      expect(y, `no menu overlap over ${tableName}`).toBeLessThanOrEqual(
        Math.min(menuBox.y + menuBox.height, headerBox.y + headerBox.height),
      );

      const menuIsTop = await page.evaluate(
        ({ pointX, pointY }) => {
          const element = document.elementFromPoint(pointX, pointY);
          return element?.closest("#plans-menu") !== null;
        },
        { pointX: x, pointY: y },
      );

      expect(menuIsTop, `Plans menu is covered over ${tableName}`).toBe(true);
      await page.keyboard.press("Escape");
    }
  });
});
