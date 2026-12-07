import { expect, test } from "@playwright/test";

async function openEditor(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");

  const newPlan = page.getByRole("button", { name: "New plan" });
  if (await newPlan.isVisible()) {
    await newPlan.click();
    return;
  }

  await page.getByRole("button", { name: "Samples", exact: true }).click();
  await page.getByRole("button", { name: /Start a new plan/ }).click();
}

async function fillValidPlan(page: import("@playwright/test").Page): Promise<void> {
  await page.getByLabel("Birth date").fill("1978-05-15");
  await page.getByLabel("Province of residence").selectOption("ON");
  await page
    .getByRole("button", { name: "Add account", exact: true })
    .click();
  await page.getByLabel("Account type").selectOption("RRSP");
  await page.getByLabel("Account name").fill("Personal RRSP");
  await page.getByLabel("Starting balance").fill("100000");
  await page.getByLabel("Annual return (%)").fill("5");
}

test.describe("editor section bar", () => {
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`keeps the actions in the sticky bar at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openEditor(page);
      await fillValidPlan(page);

      const banner = page.getByRole("banner");
      await expect(
        banner.getByRole("button", { name: "View results" }),
      ).toHaveCount(0);

      const nav = page.getByRole("navigation", {
        name: "Plan form sections",
      });
      const bar = nav.locator("xpath=..");
      const view = bar.getByRole("button", { name: "View results" });
      const back = bar.getByRole("button", { name: "Back to samples" });

      await expect(view).toBeVisible();
      await expect(back).toBeVisible();

      if (viewport.width <= 640) {
        expect(await back.innerText()).toBe("← Samples");
      } else {
        expect(await back.innerText()).toBe("Back to samples");
      }

      const assertInView = async () => {
        const box = await view.boundingBox();
        if (!box) throw new Error("missing view results button box");
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      };

      await page.evaluate(() => window.scrollTo(0, 0));
      await assertInView();

      await page.evaluate(() => window.scrollTo(0, 900));
      await page.waitForTimeout(300);
      await assertInView();

      await page.evaluate(() => {
        document.querySelector("#plan-form")?.scrollIntoView({
          block: "end",
        });
      });
      await page.waitForTimeout(300);
      await assertInView();

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual(viewport.width + 1);

      await view.click();
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Your retirement plan",
        }),
      ).toBeVisible();
    });
  }

  test("lands section links below the sticky bar", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openEditor(page);
    await fillValidPlan(page);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
    });

    const nav = page.getByRole("navigation", {
      name: "Plan form sections",
    });
    await nav.getByRole("link", { name: /Accounts/ }).click();
    await page.waitForTimeout(300);

    const geometry = await page.evaluate(() => {
      const nav = document.querySelector(
        'nav[aria-label="Plan form sections"]',
      );
      const bar = nav?.parentElement;
      const target = document.querySelector("#accounts");
      if (!nav || !bar || !target) throw new Error("missing geometry targets");
      return {
        barBottom: bar.getBoundingClientRect().bottom,
        targetTop: target.getBoundingClientRect().top,
      };
    });

    expect(geometry.targetTop).toBeGreaterThanOrEqual(
      Math.max(0, geometry.barBottom) - 1,
    );
  });
});
