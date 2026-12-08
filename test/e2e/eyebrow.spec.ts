import { expect, test } from "@playwright/test";

const EYEBROW_FACTS = {
  "en-CA": {
    full: /3 accounts · 2 loans/,
    ages: /Retirement at 64 · Plan to age 92/,
    short: /Plan to age 92/,
    debt: /2 loans · Debt payoff/,
  },
  "fr-CA": {
    full: /3 comptes · 2 prêts/,
    ages: /Retraite à 64 ans · Plan jusqu'à 92 ans/,
    short: /Plan jusqu'à 92 ans/,
    debt: /2 prêts · Remboursement de dettes/,
  },
} as const;

for (const [locale, facts] of Object.entries(EYEBROW_FACTS)) {
  test.describe(`results eyebrow (${locale})`, () => {
    test.use({ locale });

    test("keeps a meaningful plan fact strip on one line", async ({
      page,
    }) => {
      for (const width of [320, 379, 380, 599, 600, 760, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/");

        const eyebrow = page
          .locator("#page-title")
          .locator("xpath=..")
          .locator("p")
          .first();
        await expect(eyebrow).toBeVisible();

        const box = await eyebrow.boundingBox();
        if (!box) throw new Error(`missing eyebrow at ${width}px (${locale})`);
        expect(box.height, `eyebrow wraps at ${width}px`).toBeLessThan(20);

        const text = (await eyebrow.textContent()) ?? "";
        expect(text).not.toMatch(/model|modèle/i);
        expect(text).toContain("ON");

        if (width >= 600) {
          expect(text).toMatch(facts.full);
          expect(text).toMatch(facts.ages);
        } else if (width >= 380) {
          expect(text).toMatch(facts.ages);
          expect(text).not.toMatch(facts.full);
        } else {
          expect(text).toMatch(facts.short);
          expect(text).not.toMatch(facts.ages);
        }

        const bodyWidth = await page.evaluate(
          () => document.body.scrollWidth,
        );
        expect(bodyWidth).toBeLessThanOrEqual(width + 1);
      }
    });

    test("shows debt-only facts without a brand prefix", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/");
      await page.getByRole("button", { name: /^(Samples|Exemples)$/ }).click();
      await page
        .getByRole("button", {
          name: /Debt payoff only|Remboursement de dettes seulement/,
        })
        .click();

      const eyebrow = page
        .locator("#page-title")
        .locator("xpath=..")
        .locator("p")
        .first();
      await expect(eyebrow).toContainText(facts.debt);
      expect(await eyebrow.textContent()).not.toMatch(/model|modèle/i);
    });
  });
}
