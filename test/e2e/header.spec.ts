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

    await expect(page.getByRole("button", { name: "Samples" })).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "New plan" }),
    ).toBeHidden();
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

  test("moves New plan into the samples menu", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Samples", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Start a new plan/ }),
    ).toBeVisible();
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

    await expect(page.getByRole("button", { name: "New plan" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Download JSON" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "More" })).toBeHidden();
  });
});
