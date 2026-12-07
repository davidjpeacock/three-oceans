import { expect, test } from "@playwright/test";

test("the skip link moves focus to the plan summary", async ({ page }) => {
  await page.goto("/");

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to plan summary" });
  await expect(skip).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("#summary")).toBeFocused();
});

test("the sample menu opens and closes from the keyboard", async ({ page }) => {
  await page.goto("/");

  const menuButton = page.getByRole("button", {
    name: "Samples",
    exact: true,
  });
  await menuButton.focus();
  await page.keyboard.press("Enter");
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("button", { name: /Single renter with a car loan/ }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(menuButton).toBeFocused();
  await expect(
    page.getByRole("button", { name: /Single renter with a car loan/ }),
  ).toBeHidden();
});

test("the chart dialog opens and closes from the keyboard", async ({
  page,
}) => {
  await page.goto("/");

  const expand = page.getByRole("button", {
    name: "Expand chart: Net worth over time",
  });
  await expand.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Close expanded chart" }),
  ).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(expand).toBeFocused();
});

test("the validation summary is reachable and returns to the field", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New plan" }).click();

  const viewResults = page.getByRole("button", { name: "View results" }).first();
  await viewResults.focus();
  await page.keyboard.press("Enter");

  const summary = page.getByRole("alert");
  await expect(summary).toBeFocused();

  await page.keyboard.press("Tab");
  const birthDateLink = page.getByRole("link", {
    name: /Birth date.*YYYY-MM-DD/i,
  });
  await expect(birthDateLink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Birth date")).toBeFocused();
});

test("Enter in a field opens the validation summary", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New plan" }).click();

  await page.getByLabel("Birth date").focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert")).toBeFocused();
});

test("the footer legal and source links are keyboard reachable", async ({
  page,
}) => {
  await page.goto("/");

  const license = page.getByRole("link", { name: "License" });
  await license.focus();
  await expect(license).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/legal\/license\.html$/);

  await page.goBack();
  const source = page.getByRole("link", { name: "Source code" });
  await source.focus();
  await expect(source).toBeFocused();
  await expect(source).toHaveAttribute(
    "href",
    "https://github.com/davidjpeacock/three-oceans",
  );
});
