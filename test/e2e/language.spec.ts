import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("French locale", () => {
  test.use({ locale: "fr-CA" });

  test("follows the browser language and persists an explicit choice", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "fr-CA");
    await expect(page).toHaveTitle(/Planificateur canadien/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Rente du secteur public",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Français" }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "English" }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
    await expect(
      page.getByRole("heading", { level: 1, name: "Public-sector pension" }),
    ).toBeVisible();

    await page.reload();

    await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
    await expect(
      page.getByRole("button", { name: "English" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("renders French chart tables without axe violations", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Rente du secteur public" }),
    ).toBeVisible();

    const tables = page.getByText("Voir le tableau de données");
    const count = await tables.count();
    for (let index = 0; index < count; index += 1) {
      await tables.nth(index).click();
    }

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual(
      [],
    );
  });

  test("keeps the French mobile header controls clear", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const samples = page.getByRole("button", { name: /^Exemples/ });
    const more = page.getByRole("button", { name: "Plus" });
    const samplesBox = await samples.boundingBox();
    const moreBox = await more.boundingBox();
    if (!samplesBox || !moreBox) throw new Error("missing header control");

    expect(samplesBox.x + samplesBox.width).toBeLessThanOrEqual(moreBox.x);

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(391);
  });

  test("renders the model scope in French", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Rente du secteur public" }),
    ).toBeVisible();

    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: "Ce que le modèle fait" })
      .click();

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Ce que Three Oceans fait — et ne fait pas",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Ce que le modèle ne fait pas" }),
    ).toBeVisible();
    await expect(page.getByText("REER / FERR")).toBeVisible();
    await expect(page.getByText("Récupération de la SV")).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations,
      JSON.stringify(results.violations, null, 2),
    ).toEqual([]);

    await page.emulateMedia({ media: "print" });
    await expect(
      page.getByRole("button", { name: "Retour" }),
    ).toBeHidden();
    await expect(page.getByText("REER / FERR")).toBeVisible();
    await expect(
      page.getByRole("definition").filter({ hasText: "régime enregistré" }),
    ).toBeVisible();

    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Retour" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Rente du secteur public" }),
    ).toBeVisible();
  });

  test("prints the French masthead and table labels", async ({ page }) => {
    await page.goto("/");
    await page.emulateMedia({ media: "print" });

    await expect(
      page
        .locator("header.print-only")
        .getByText(
          "Plan exemple — chiffres synthétiques, pas votre plan.",
        ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Préretraite — position de décembre",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Décaissement à la retraite" }),
    ).toBeVisible();
  });
});
