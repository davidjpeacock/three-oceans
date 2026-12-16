# Three Oceans

### Canadian Retirement & Debt Wayfinder

Canadian retirement and debt-payoff modelling, in your browser.

**Three Oceans** is an open-source, client-side modeller for Canadian retirement
income, portfolio accumulation, and debt payoff. It runs entirely in the browser:
no account, no backend, no upload, no analytics.

The production site is **https://three-oceans.ca/**. Releases are tagged `v*`
and published from a tag-triggered GitHub Pages workflow.

---

## What it models

- **Debt payoff:** Avalanche or Snowball repayment, payment or loan-term input
  with a derived payment, top-ups at a chosen cadence, targeted and general lump
  sums, minimums-only baselines, and freed-payment rollover into investments.
- **Accumulation:** monthly compounding across unlimited accounts with scheduled
  contributions on RRSP, DC, TFSA, FHSA, RDSP, and Non-Registered accounts,
  withdrawals, and debt rollover inflows. Contribution amounts store the entered
  cadence and use the monthly equivalent; RRSP contributions stop after the
  owner's RRSP conversion year and RDSP contributions stop after the year the
  owner turns 59. RDSPs track starting contribution basis separately, and
  user-asserted grants and bonds are added monthly through age 49 with lifetime
  limit warnings. DC pension accounts add employee and employer contributions in
  dollars or as a percentage of salary, apply an optional employer annual cap,
  and convert at retirement.
- **Home purchases:** Home Buyers' Plan and FHSA qualifying withdrawals, HBP
  repayment schedules with taxable shortfalls, and tax-free FHSA/RRSP transfers.
  Eligibility and contribution room are user assertions, not calculations.
- **Retirement drawdown:** year-by-year RRSP/RRIF, LIRA/LIF, DC pension, RDSP,
  TFSA, CPP/QPP, OAS, CPP/QPP disability, provincial disability support, and
  defined-benefit pension cash flow for one or two people, including staggered
  retirements and a survivor transition. RDSPs draw from age 60 with the LDAP
  minimum and conservative cap, split withdrawals pro-rata using contribution
  basis, and do not roll to a survivor. An account can carry a retirement
  allocation that blends its accumulation return with a post-drawdown return.
  The target steps down when a retirement debt is cleared, and dated one-off
  retirement expenses are added to their containing year.
- **Canadian tax:** 2026 federal and all 13 provincial/territorial brackets,
  the federal age credit, Ontario surtax and health premium, Quebec federal
  abatement, OAS clawback, GIS for single and couple households, separate
  taxable, OAS-recovery, and GIS income measures, CRA minimums, RDSP limits,
  jurisdictional LIF maximums, and spousal RRSP attribution for a named
  contributor.
- **One timeline:** monthly pre-retirement, annual drawdown, separate debt and
  home-purchase panels, a portfolio-balance overview, and an assumptions stamp. Balances keep
  growing during drawdown; contributions are applied at their monthly equivalent
  before retirement.
  An already-retired plan starts from today's balances with no synthetic
  accumulation runway. Drawdown years below the indexed after-tax target are
  flagged in the tables, cards, and print grid.
- **Income reality check:** the sustainable after-tax income through plan end,
  plus an expandable **What would it take?** view of the extra monthly
  contributions, uniform return delta, and income gap.
- **Print report:** the browser print dialog prints the masthead, summary,
  assumptions, charts, debt panel, tables, footer legal line, disclaimer, and
  source URL, with Letter/A4 page-break rules.
- **Plan builder:** a collapsible form with inline validation, conditional
  account fields, and a warnings panel.
- **Samples and files:** a sample gallery, browser autosave, and canonical JSON
  import/export.
- **English and French:** a persisted language switch, `fr-CA` money, percent,
  date, and month formatting, and translated validation, print, charts, and
  accessible names. The choice never changes the plan or the exported JSON.

The model is educational and informational only. It is not financial, tax, or
legal advice. Read [DISCLAIMER.md](DISCLAIMER.md). The print report is a report,
not a portable save format; JSON is the durable file.

---

## Run it locally

Requires Node 26 (active LTS) and npm. `.nvmrc` carries the version; CI reads it.

```bash
npm ci
npm run dev
```

Open the URL Vite prints. The dev server uses the root base path.

```bash
npm test                  # unit, component, specification, property, and proof
npm run test:proof        # the proof suite; the numeric gate
npm run typecheck
npm run lint
npm run build             # production bundle in dist/
npm run preview           # serve the production bundle
npx playwright install chromium
npm run test:e2e          # built-site, accessibility, keyboard, and print tests
```

The full command reference, including the license and artifact checks, is in
[doc/TESTING.md](doc/TESTING.md).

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

- **[AGENTS.md](AGENTS.md)** — architecture, invariants, and the rules for
  changing this repository.
- **[User Guide](doc/USER_GUIDE.md)** — scenario fields, results, print, and
  validation.
- **[Methodology & Assumptions](doc/METHODOLOGY.md)** — financial rules and
  sequencing.
- **[Testing](doc/TESTING.md)** — the test layers, every command, and the proof
  gate.
- **[Proof suite](test/proof/README.md)** — independence, tolerances, and the
  rule-coverage matrix.
- **[Releasing](doc/RELEASING.md)** — version bump, tag, verification, rollback,
  and clean-clone reproduction.
- **[Typography](src/assets/fonts/README.md)** — self-hosted Mulish and its OFL
  license.
- **[Language and glossary](doc/I18N.md)** — locale policy, message catalogue,
  French terminology, and translation review.
- **[Model scope and glossary](doc/USER_GUIDE.md#glossary)** — the in-app
  **What the model does** dialog, and the glossary behind it.
- **[Financial & Tax Disclaimer](DISCLAIMER.md)**.
- **[License](LICENSE)** — the full GPL-3.0-only text.
- **[Notice](NOTICE)** — project ownership and SPDX identifier.
- **[Third-party notices](THIRD_PARTY_NOTICES.md)** — dependencies, fonts, and
  licenses.

The running app opens **What the model does** in a translated dialog from the
header or the mobile More panel, and from the shared footer. It shows the
disclaimer, license, notice, and third-party notice links in its shared footer.
The build writes readable copies of the legal pages under `legal/` and the
canonical files into `dist/`.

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
├── playwright.config.ts
├── .github/workflows/      # CI, release, and release-smoke workflows
├── doc/
├── public/                 # CNAME, favicon, app icons, and web manifest
├── scripts/                # license, artifact, and legal checks
├── src/
│   ├── model/              # pure engine: no DOM, IO, or clock
│   ├── schema/             # Zod scenario, defaults, migration, samples
│   ├── io/                 # local storage, JSON import/export, print
│   ├── ui/                 # shell, footer, form, gallery, results, charts
│   ├── assets/fonts/       # self-hosted Mulish WOFF2 + OFL license
│   ├── fonts.css           # @font-face declaration
│   ├── App.tsx
│   └── main.tsx
└── test/
    ├── specification/
    ├── property/
    ├── proof/
    ├── unit/
    └── e2e/
```

`src/model/` holds the engine and the column registry. `src/schema/` owns the
scenario shape and migration. `src/io/` holds the autosave envelope, canonical
JSON handling, and the print call. `src/ui/` holds the gallery, form, results
view, and timeline surfaces. The canonical legal text stays at the repository
root; `dist/` receives generated pages and byte-identical copies.

---

## Troubleshooting

| Symptom | Check |
| :--- | :--- |
| `npm ci` fails | Use Node 26 (`nvm use`); CI reads `.nvmrc`. |
| The page is blank | Run `npm run build` and inspect the Vite error output. |
| Imported JSON is rejected | Validation errors are field-specific; fix the named field. |
| A scenario disappeared | `localStorage` is not a backup. Import the last JSON file. |
| E2E tests cannot find a browser | Run `npx playwright install chromium` first. |

---

## Contributing

Read [AGENTS.md](AGENTS.md). Work on a short-lived branch from `main`, commit in
focused steps, and push the branch. Do not open a pull request until the
maintainer has reviewed and tested the branch locally and explicitly asked you
to.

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
