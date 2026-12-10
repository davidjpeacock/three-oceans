#!/usr/bin/env node
/* global document, window */
/**
 * Print-layout audit.
 *
 * Generates the report PDFs for the representative samples so the maintainer
 * can inspect pagination, split borders, and wasted space. This is a review
 * tool, not a numeric gate; `test/e2e/print.spec.ts` owns the automated print
 * contract.
 *
 * Start the dev server first (`npm run dev -- --host`), then run:
 *
 *   npm run audit:print
 *   npm run audit:print -- --all
 *
 * Set `PRINT_AUDIT_URL` to use a different server.
 */

import { mkdir, rm } from "node:fs/promises";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

import { chromium } from "playwright";

const root = process.cwd();
const output = join(root, "test-results", "print-audit");
const url = process.env.PRINT_AUDIT_URL ?? "http://127.0.0.1:5173/";
const all = process.argv.includes("--all");

const samples = [
  { en: "Public-sector pension", fr: "Rente du secteur public" },
  { en: "Retiring with a mortgage", fr: "Retraite avec un prêt hypothécaire" },
  { en: "Couple retiring together", fr: "Couple prenant sa retraite ensemble" },
  { en: "First home purchase", fr: "Premier achat de propriété" },
  { en: "Debt payoff only", fr: "Remboursement de dettes seulement" },
];

if (all) {
  samples.push(
    {
      en: "Single renter with a car loan",
      fr: "Locataire célibataire avec un prêt auto",
    },
    { en: "Modest-income renter", fr: "Locataire à revenu modeste" },
    { en: "TFSA-only saver", fr: "Épargnant CELI seulement" },
    { en: "Early-retirement bridge", fr: "Pont vers la retraite anticipée" },
    {
      en: "Late starter, catch-up saver",
      fr: "Départ tardif, épargne de rattrapage",
    },
    { en: "LIRA across a job change", fr: "CRI lors d'un changement d'emploi" },
    { en: "Already retired", fr: "Déjà à la retraite" },
    {
      en: "First home near retirement",
      fr: "Premier achat près de la retraite",
    },
    { en: "Workplace DC pension", fr: "Rente CD en milieu de travail" },
    {
      en: "Couple retiring apart",
      fr: "Couple prenant sa retraite à des moments différents",
    },
  );
}

const formats = [
  { name: "Letter", width: 725 },
  { name: "A4", width: 703 },
];

const locales = [
  { name: "en", storage: "en-CA", plans: "Plans" },
  { name: "fr", storage: "fr-CA", plans: "Plans" },
];

function hasCommand(command) {
  return spawnSync(command, ["-v"], { stdio: "ignore" }).status === 0;
}

function pdfPages(file) {
  if (!hasCommand("pdfinfo")) return null;
  const result = spawnSync("pdfinfo", [file], { encoding: "utf8" });
  if (result.status !== 0) return null;
  const match = result.stdout.match(/^Pages:\s+(\d+)/m);
  return match ? Number(match[1]) : null;
}

function renderPages(file, base) {
  if (!hasCommand("pdftoppm")) return false;
  const result = spawnSync(
    "pdftoppm",
    ["-png", "-r", "72", file, base],
    { stdio: "ignore" },
  );
  return result.status === 0;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    `No print server at ${url}. Start \`npm run dev -- --host\` or set PRINT_AUDIT_URL.`,
  );
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await waitForServer();

const browser = await chromium.launch();
const rows = [];

try {
  for (const sample of samples) {
    for (const locale of locales) {
      for (const format of formats) {
        const name = [
          sample.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          locale.name,
          format.name.toLowerCase(),
        ].join("-");
        const page = await browser.newPage();
        await page.addInitScript(
          (stored) =>
            localStorage.setItem("three-oceans.locale.v1", stored),
          locale.storage,
        );
        await page.setViewportSize({ width: 1280, height: 1000 });
        await page.goto(url);
        await page.getByRole("button", { name: locale.plans, exact: true }).click();
        await page
          .getByRole("button", { name: sample[locale.name] })
          .click();
        await page.emulateMedia({ media: "print" });
        await page.setViewportSize({ width: format.width, height: 1000 });
        await page.evaluate(() => window.scrollTo({ top: 0 }));
        await page.evaluate(() => document.fonts.ready);

        const file = join(output, `${name}.pdf`);
        await page.pdf({ path: file, format: format.name, printBackground: true });
        const pages = pdfPages(file);
        const rendered = renderPages(
          file,
          join(output, `${name}-page`),
        );
        rows.push({
          sample: sample.en,
          locale: locale.name,
          paper: format.name,
          pages: pages ?? "?",
          file: relative(root, file),
          rendered,
        });
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

console.table(rows);
console.log(`\nPDFs written to ${relative(root, output)}.`);
console.log(
  hasCommand("pdftoppm")
    ? "Page PNGs are beside each PDF for visual review."
    : "Install poppler-utils to render page PNGs automatically.",
);
