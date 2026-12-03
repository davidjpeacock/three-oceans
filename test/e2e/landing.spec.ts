import { expect, test } from "@playwright/test";

test("landing page renders the product promise", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Three Oceans" }),
  ).toBeVisible();
  await expect(page.getByText(/nothing is uploaded/i)).toBeVisible();
});
