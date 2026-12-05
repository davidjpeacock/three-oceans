# Three Oceans

### Canadian Retirement & Debt Wayfinder

Canadian retirement and debt-payoff modelling, in your browser.

**Three Oceans** is an open-source, client-side modelling tool for Canadian
retirement income, portfolio accumulation, and debt payoff. It runs entirely in
the browser: no account, no backend, no upload, no analytics.

The production site is published from a tag-triggered GitHub Pages workflow at
`https://threeoceans.ca/`.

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
- **Print report:** the browser print dialog prints the masthead, summary,
  assumptions, charts, debt panel, tables, footer legal line, disclaimer, and
  source URL, with Letter/A4 page-break rules.
- **Plan builder:** a collapsible form with inline validation, conditional
  account fields, and a warnings panel.
- **Samples and files:** a sample gallery, browser autosave, and canonical JSON
  import/export.

The model is educational and informational only. It is not financial, tax, or
legal advice. Read [DISCLAIMER.md](DISCLAIMER.md). The print report is a report,
not a portable save format; JSON remains the durable file.

---

## Project status

The v0.9.0 web app is feature-complete. Release-candidate verification, the
source-tree cleanup, and the public launch remain.

- pure TypeScript model for projection, debt, drawdown, tax, and timeline;
- v1 scenario schema with explicit account types and validation;
- specification, property, mathematical proof, parity, unit, component, and
  timezone tests;
- a frozen parity corpus used to verify the release candidate; it is removed in
  the cleanup step before launch and is never shipped in the built site;
- independent proof references, full-domain checks, and financial-rule negative
  controls in `test/proof/`;
- column registry for desktop, mobile, and print, including print priorities
  that keep totals and drop component columns;
- results view with summary cards, an overview chart, desktop tables, mobile
  cards, detail charts, a debt panel, and an assumptions stamp; the income chart
  is a full-width panel with tax/composition side by side beneath it;
- frozen table headers and first columns, plus expandable chart dialogs;
- a browser print report with page-break rules and Letter/A4 coverage, including
  fixed-size print copies for the full-width charts so mobile printing fills the
  report card;
- axe checks on the form, results view, gallery, chart tables, and dialog, plus
  keyboard paths and contrast/focus fixes;
- sample gallery, collapsible plan form, inline validation, warnings, local
  autosave, and JSON import/export;
- default sample results on first load, with header sample switching, saved-plan
  restore, and browser-history view navigation;
- a debt-only sample with debt-focused summary and payoff surfaces;
- the self-hosted Mulish typeface under the SIL Open Font License;
- one shared site footer on every view, readable license, disclaimer, and
  third-party notice pages, a GitHub source link, and the canonical legal files
  in the build.

The tag-triggered Pages workflow publishes `dist/` to `https://threeoceans.ca/`
when the release is tagged.

---

## Quick start

Requires Node 20.19+ for development.

```bash
npm ci
npm run dev       # local Vite server
npm test          # unit + specification + property + proof + parity
npm run test:proof # proof suite without the corpus
npm run test:parity # frozen candidate corpus comparison
npm run typecheck
npm run lint
npm run verify:licenses # dependency license allowlist
npm run build     # production bundle in dist/
npm run verify:artifacts # checks the built dist/ artifact
npm run verify:legacy    # source-history and legacy vocabulary checks
npm run preview   # preview the production bundle
npx playwright install chromium
npm run test:e2e  # built-site, accessibility, keyboard, and print tests
```

The built site uses the root base path and targets the custom domain.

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
- **[License](LICENSE)** — the full GPL-3.0-only text.
- **[Notice](NOTICE)** — project ownership and SPDX identifier.
- **[Third-party notices](THIRD_PARTY_NOTICES.md)** — dependencies, fonts, and
  licenses.

The running app shows the same disclaimer, license, and notice links in its shared
footer. The build writes readable copies of those pages under `legal/` and copies
the canonical files into `dist/`.

---

## Repository layout

```
three-oceans/
├── AGENTS.md
├── README.md
├── DISCLAIMER.md
├── LICENSE
├── NOTICE
├── THIRD_PARTY_NOTICES.md
├── index.html
├── package.json
├── vite.config.ts
├── vitest.proof.config.ts
├── playwright.config.ts
├── .github/workflows/      # PR CI and tag-triggered Pages release
├── corpus/                 # candidate bridge; removed in cleanup before launch
├── doc/
├── public/CNAME            # custom-domain record for threeoceans.ca
├── scripts/                # license, artifact, and legacy verification
├── src/
│   ├── model/              # pure engine: no DOM, IO, or clock
│   ├── schema/             # Zod scenario, defaults, migration, samples
│   ├── io/                 # local storage, JSON import/export
│   ├── ui/                 # shell, footer, form, gallery, results, charts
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
`scripts/` holds the license, artifact, and legacy verification commands plus
the build-time legal page generator. The canonical legal text stays at the
repository root; `dist/` receives generated pages and byte-identical copies.

---

## Authors & license

Created and maintained by **David Peacock** (<david.j.peacock@gmail.com>) and
**Melanie Burns** (<mel.burns42@gmail.com>).

Copyright (C) 2026 David Peacock & Melanie Burns. Licensed under the
**GNU General Public License v3.0 only** (`GPL-3.0-only`) — see [LICENSE](LICENSE)
for the full text and [NOTICE](NOTICE) for ownership. Third-party components and
the Mulish OFL are recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

**Educational and informational use only.** Tax brackets, benefit formulas, and
drawdown schedules are simplified approximations. Verify figures independently
before making financial decisions.
