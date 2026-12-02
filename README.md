# Three Oceans

### Canadian Retirement & Debt Wayfinder (`v0.8.1`)

**Three Oceans** is an open-source, self-contained personal finance, debt-payoff,
and Canadian retirement drawdown modeling suite built for **Google Sheets** and
**Google Apps Script**.

From a single maintained **`Setup`** tab, Three Oceans automatically builds
and synchronizes up to six analytical schedules and chart dashboards covering
all 13 Canadian provinces and territories:

- **Debt Elimination & Automatic Rollover (`Debt Payoff` & `Debt Charts`):**
  Models Avalanche (highest APR first) or Snowball (smallest balance first)
  repayment, monthly top-ups, and multi-date/targeted lump sums—then
  automatically redirects freed-up monthly debt payments into your investment
  accounts once debt-free.
- **Portfolio Accumulation (`Projection` & `Projection Charts`):**
  Projects monthly compound growth across unlimited investment accounts (RRSP,
  LIRA, TFSA, non-registered, etc.) with scheduled lump-sum contributions or
  withdrawals and debt-payoff rollover inflows.
- **Tax-Aware Retirement Drawdown (`Drawdown` & `Drawdown Charts`):**
  Simulates year-by-year retirement cash flow for RRSP/RRIF, LIRA/LIF, TFSA,
  and defined benefit pensions using 2026 federal and provincial/territorial
  tax brackets, Ontario surtax and health premium, Quebec federal abatement,
  OAS recovery tax (clawback) mitigation, CRA RRIF minimums, jurisdictional
  LIF maximums, CPP/QPP, and OAS (including the age-75 10% boost). RRSPs and
  LIRAs stay unconverted until their configurable maturity age (default 71),
  and a one-time LIRA unlock can be modelled at conversion.

Generated tabs appear only when their module has data, so a debt-only plan
shows only the debt schedules.

---

## Quick Start

Choose whichever setup path fits your workflow:

1. **Copy the Ready-to-Use Google Sheet Template (Fastest):**
   - Open the **[Three Oceans Template (Make a Copy)](https://docs.google.com/spreadsheets/d/1x7bZSaCkcIY4Oq1Ie3rKfk6ioq2txCnd4NFN_Wr4-Hc/copy)** and click **Make a copy**.
   - Follow the 2-minute first-run authorization steps in **[Getting Started](doc/GETTING_STARTED.md#setup-path-a-copy-the-google-sheet-template-recommended)**.
2. **Inspect & Install the Source Code Manually (Full Transparency):**
   - Every line of production code lives in [`src/`](src/). Create a blank Google Sheet, copy the seven `.gs` files and `appsscript.json` into **Extensions → Apps Script**, and run **Three Oceans → Initialize / Verify Setup Tab**.
   - See **[Getting Started](doc/GETTING_STARTED.md#setup-path-b-manual-source-installation)** (or **[Path C](doc/GETTING_STARTED.md#setup-path-c-clasp-cli-workflow)** for `clasp`).

---

## Documentation

- **[Getting Started Guide](doc/GETTING_STARTED.md)** — Prerequisites, template setup, manual script installation, first-run permissions, and troubleshooting.
- **[User Guide](doc/USER_GUIDE.md)** — Complete field-by-field reference for the `Setup` tab and walkthrough of all generated schedules and charts.
- **[Methodology & Assumptions](doc/METHODOLOGY.md)** — How the debt rollover engine, drawdown sequencing, LIF/RRIF rules, and 2026 Canadian tax calculations work under the hood.
- **[Testing Guide](doc/TESTING.md)** — How the characterization, specification, contract, and property suites work, how to run them, and how to review golden-output changes.
- **[Remote Smoke Plan](doc/REMOTE_SMOKE.md)** — Proposal for a release-gated CI smoke test against a dedicated Apps Script test workbook.
- **[Releasing Guide](doc/RELEASING.md)** — Maintainer workflow for versioning, tagging, automated artifact builds, and GitHub Releases.
- **[GitHub Settings](doc/GITHUB_SETTINGS.md)** — Maintainer checklist for branch/tag rulesets, required checks, and merge policy.
- **[Financial & Tax Disclaimer](DISCLAIMER.md)** — Important scope, accuracy, and liability limitations.

---

## Repository Layout

    three-oceans/
    ├── AGENTS.md
    ├── LICENSE
    ├── DISCLAIMER.md
    ├── README.md
    ├── package.json
    ├── package-lock.json
    ├── vitest.config.js
    ├── .npmrc
    ├── .gitignore
    ├── .claspignore
    ├── .github/workflows/test.yml
    ├── .github/workflows/release.yml
    ├── scripts/
    ├── doc/
    │   ├── GETTING_STARTED.md
    │   ├── USER_GUIDE.md
    │   ├── METHODOLOGY.md
    │   ├── TESTING.md
    │   ├── REMOTE_SMOKE.md
    │   ├── RELEASING.md
    │   └── GITHUB_SETTINGS.md
    ├── test/
    │   ├── harness/
    │   ├── fixtures/
    │   ├── golden/
    │   ├── characterization/
    │   ├── specification/
    │   ├── contract/
    │   ├── property/
    │   ├── repo/
    │   └── gas/
    └── src/
        ├── appsscript.json
        ├── Main.gs
        ├── AppConfig.gs
        ├── SheetSupport.gs
        ├── SetupSheet.gs
        ├── ProjectionEngine.gs
        ├── RetirementDrawdown.gs
        └── DebtPayoff.gs

---

## Authors & License

Created and maintained by **David Peacock** (<david.j.peacock@gmail.com>) and
**Melanie Burns** (<mel.burns42@gmail.com>).

> **Educational & Informational Use Only:** Three Oceans is a personal modeling
> tool, not financial, tax, or legal advice. Tax brackets, benefit formulas,
> and drawdown schedules are simplified approximations. Always verify figures
> independently and read [DISCLAIMER.md](DISCLAIMER.md) before making financial
> decisions.

Copyright (C) 2026 David Peacock & Melanie Burns. Licensed under the **GNU
General Public License v3.0** — see [LICENSE](LICENSE) for full terms.
