import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function openZeroTargetPlan(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: /^Edit plan/ }).click();
  await page
    .getByLabel("Desired after-tax income (annual)")
    .fill("0");
  await page.getByRole("button", { name: "View results" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
  ).toBeVisible();
}

function summary(page: Page) {
  return page.getByRole("region", { name: "Plan summary" });
}

test("shows sustainable income and passes axe when no target is set", async ({
  page,
}) => {
  await openZeroTargetPlan(page);

  const cards = summary(page);
  await expect(cards.getByText("Sustainable income")).toBeVisible();
  await expect(cards.getByText("First-year income")).toHaveCount(0);
  await expect(
    cards.getByText(
      /No after-tax target set · maximum steady income through age \d+, in today's dollars/,
    ),
  ).toBeVisible();
  await expect(cards.getByText("$0")).toHaveCount(0);

  const results = await new AxeBuilder({ page })
    .include("[aria-label='Plan summary']")
    .analyze();
  expect(results.violations).toEqual([]);
});

test("keeps the sustainable card on mobile and in print", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openZeroTargetPlan(page);

  const cards = summary(page);
  await expect(cards.getByText("Sustainable income")).toBeVisible();
  const overflow = await page.evaluate(() => ({
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(overflow.body).toBeLessThanOrEqual(overflow.viewport + 1);

  await page.setViewportSize({ width: 725, height: 1000 });
  await page.emulateMedia({ media: "print" });

  await expect(cards.getByText("Sustainable income")).toBeVisible();
  await expect(cards.locator("article")).toHaveCount(4);
});
