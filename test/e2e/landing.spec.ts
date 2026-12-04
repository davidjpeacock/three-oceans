import { expect, test } from "@playwright/test";

test("renders the sample gallery and opens the unified results view", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /start with a plan/i,
    }),
  ).toBeVisible();
  await expect(page.getByText(/nothing is uploaded/i)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Public-sector pension" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Use this sample" }).first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Build your plan" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "View results" }).first().click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Your retirement plan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the whole plan, in one line/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /every period, end to end/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /inside the drawdown/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /the payoff path/i }),
  ).toBeVisible();
  await expect(page.getByText("View data table").first()).toBeVisible();
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("renders cards without horizontal scrolling", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Use this sample" }).first().click();
    await page.getByRole("button", { name: "View results" }).first().click();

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
});
