# Three Oceans

### Canadian Retirement & Debt Wayfinder

Canadian retirement and debt-payoff modelling, in your browser.

**Three Oceans** is an open-source, client-side modelling tool for Canadian
retirement income, portfolio accumulation, and debt payoff. It runs entirely in
the browser: no account, no backend, no upload, no analytics.

The previous Google Sheets / Apps Script implementation ended at tag
`sheets-final` (v0.8.2). Its numeric behaviour is frozen in the committed parity
corpus; the product is now a static web app.

---

## What it models

- **Debt payoff:** Avalanche or Snowball repayment, monthly top-ups, targeted and
  general lump sums, minimums-only baselines, and freed-payment rollover into
  investments.
- **Accumulation:** monthly compounding across unlimited accounts with scheduled
  contributions, withdrawals, and debt rollover inflows.
- **Retirement drawdown:** year-by-year RRSP/RRIF, LIRA/LIF, TFSA, CPP/QPP, OAS,
  and defined-benefit pension cash flow.
- **Canadian tax:** 2026 federal and all 13 provincial/territorial brackets,
  Ontario surtax and health premium, Quebec federal abatement, OAS clawback,
  CRA minimums, and jurisdictional LIF maximums.
- **One timeline:** monthly pre-retirement, annual drawdown, and a separate debt
  panel, with a net-worth overview and an assumptions stamp. Balances keep
  growing during drawdown; monthly contributions are modelled before retirement.
- **Plan builder:** a collapsible form with inline validation, conditional
  account fields, and a warnings panel.
- **Samples and files:** a sample gallery, browser autosave, and canonical JSON
  import/export.

The model is educational and informational only. It is not financial, tax, or
legal advice. Read [DISCLAIMER.md](DISCLAIMER.md).

---

## Project status

The engine, verification layers, unified timeline view, and Phase 3 form and
persistence workflow are in place:

- pure TypeScript model for projection, debt, drawdown, tax, and timeline;
- v1 scenario schema with explicit account types and validation;
- frozen 325-case parity corpus from v0.8.2 (regression bridge through Phase 5,
  removed in Phase 6);
- specification, property, mathematical proof, parity, and timezone tests;
- independent proof references, full-domain checks, and financial-rule negative
  controls in `test/proof/`;
- column registry for desktop, mobile, and print;
- results view with summary cards, an overview chart, desktop tables, mobile
  cards, detail charts, a debt panel, and an assumptions stamp;
- frozen table headers and first columns, plus expandable chart dialogs;
- sample gallery, collapsible plan form, inline validation, warnings, local
  autosave, and JSON import/export;
- default sample results on first load, with header sample switching, saved-plan
  restore, and browser-history view navigation;
- a debt-only sample with debt-focused summary and payoff surfaces;
- the self-hosted Mulish typeface under the SIL Open Font License.

The full print stylesheet, accessibility pass, and GitHub Pages deployment
remain. Phase 4 now provides the mathematical proof suite for every financial
rule; Phase 5 covers print, accessibility, release, and launch; Phase 6 removes
the parity corpus and its harness once that proof suite is independent.

---

## Quick start

Requires Node 20.19+ for development.

```bash
npm ci
npm run dev       # local Vite server
npm test          # unit + specification + property + proof + parity
npm run test:proof # proof suite without the corpus
npm run typecheck
npm run lint
npm run build     # production bundle in dist/
npm run preview   # preview the production bundle
```

The built site is configured for `base: "/three-oceans/"` unless a custom domain
is adopted.

---

## Privacy

- All calculations happen in the browser.
- Nothing is uploaded.
- No accounts, analytics, tracking, external font requests, or third-party
  requests. Mulish is self-hosted with its OFL license.
- Scenarios are persisted as JSON files; `localStorage` is only an autosave
  cache. The file is the durable save.

---

## Documentation

- **[Getting Started](doc/GETTING_STARTED.md)** — run the app locally and build it.
- **[User Guide](doc/USER_GUIDE.md)** — scenario fields, results, and validation.
- **[Methodology & Assumptions](doc/METHODOLOGY.md)** — financial rules and
  sequencing.
- **[Testing](doc/TESTING.md)** — specification, property, proof, parity, timezone, and e2e layers.
- **[Proof suite](test/proof/README.md)** — independence, tolerances, and the rule-coverage matrix.
- **[Typography](src/assets/fonts/README.md)** — self-hosted Mulish and its OFL license.
- **[Releasing](doc/RELEASING.md)** — versioning, tags, build, and Pages deployment.
- **[GitHub Settings](doc/GITHUB_SETTINGS.md)** — branch, tag, and required-check policy.
- **[Financial & Tax Disclaimer](DISCLAIMER.md)**.

---

## Repository layout

```
three-oceans/
├── AGENTS.md
├── README.md
├── DISCLAIMER.md
├── LICENSE
├── index.html
├── package.json
├── vite.config.ts
├── vitest.proof.config.ts
├── playwright.config.ts
├── corpus/                 # parity bridge through Phase 5, removed in Phase 6
├── doc/
├── src/
│   ├── model/              # pure engine: no DOM, IO, or clock
│   ├── schema/             # Zod scenario, defaults, migration, samples
│   ├── io/                 # local storage, JSON import/export
│   ├── ui/                 # shell, form, gallery, results, charts
│   ├── assets/fonts/       # self-hosted Mulish WOFF2 + OFL license
│   ├── fonts.css           # @font-face declaration
│   ├── App.tsx
│   └── main.tsx
└── test/
    ├── specification/
    ├── property/
    ├── proof/
    ├── parity/
    ├── unit/
    └── e2e/
```

`src/ui/` holds the gallery, form, results view, and timeline surfaces.
`src/io/` holds the versioned autosave envelope and canonical JSON handling.
`src/assets/fonts/` holds the self-hosted Mulish WOFF2 and its OFL license.

---

## Authors & license

Created and maintained by **David Peacock** (<david.j.peacock@gmail.com>) and
**Melanie Burns** (<mel.burns42@gmail.com>).

Copyright (C) 2026 David Peacock & Melanie Burns. Licensed under the
**GNU General Public License v3.0** — see [LICENSE](LICENSE).

**Educational and informational use only.** Tax brackets, benefit formulas, and
drawdown schedules are simplified approximations. Verify figures independently
before making financial decisions.
