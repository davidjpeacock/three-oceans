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

function dockButton(page: import("@playwright/test").Page) {
  return page.getByRole("button", { name: "View results" });
}

test.describe("editor action dock", () => {
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`stays in view while scrolling at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openEditor(page);
      await fillValidPlan(page);

      const banner = page.getByRole("banner");
      await expect(
        banner.getByRole("button", { name: "View results" }),
      ).toHaveCount(0);

      const button = dockButton(page);
      await expect(button).toBeVisible();

      const assertInView = async () => {
        const box = await button.boundingBox();
        if (!box) throw new Error("missing dock button box");
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      };

      await page.evaluate(() => window.scrollTo(0, 0));
      await assertInView();

      await page.evaluate(() => window.scrollTo(0, 900));
      await page.waitForTimeout(300);
      await assertInView();

      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await page.waitForTimeout(300);
      await assertInView();

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual(viewport.width + 1);

      await button.click();
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Your retirement plan",
        }),
      ).toBeVisible();
    });
  }
});
