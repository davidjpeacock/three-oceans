import { expect, test } from "@playwright/test";

test.describe("first run", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("shows the note, persists dismissal, and restores after storage clear", async ({
    page,
  }) => {
    await page.goto("/");

    const note = page.getByRole("region", { name: /New here/ });
    await expect(note).toBeVisible();
    await expect(
      note.getByRole("button", { name: "What the model does" }),
    ).toBeVisible();

    await note.getByRole("button", { name: "Dismiss introduction" }).click();
    await expect(note).toBeHidden();

    await page.reload();
    await expect(page.getByRole("region", { name: /New here/ })).toBeHidden();

    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByRole("region", { name: /New here/ })).toBeVisible();
  });

  test("keeps the note visible when storage is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new Error("storage blocked");
        },
      });
    });
    await page.goto("/");

    const note = page.getByRole("region", { name: /New here/ });
    await expect(note).toBeVisible();
    await note.getByRole("button", { name: "Dismiss introduction" }).click();
    await expect(note).toBeHidden();

    await page.reload();
    await expect(page.getByRole("region", { name: /New here/ })).toBeVisible();
  });

  test("hides the note once the sample becomes a draft", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Make it yours" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: /New here/ })).toHaveCount(0);
  });

  test("start from scratch focuses You and names Birth date", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Start from scratch" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeVisible();
    await expect(
      page.locator("#field-household-persons-0-birthDate"),
    ).toBeFocused();
    await expect(page.getByText(/Next:/)).toContainText("Birth date");
  });

  test("opens the model scope from the note and returns to the plan", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("region", { name: /New here/ })
      .getByRole("button", { name: "What the model does" })
      .click();

    await expect(
      page.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "What it does not model" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Close the model scope" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(
      page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
    ).toBeVisible();
  });
});
