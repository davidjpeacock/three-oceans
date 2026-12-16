# Testing Three Oceans

Three Oceans has a pure TypeScript engine. The strategy has four automated layers
plus an end-to-end layer, and one of those layers is the numeric gate.

## Quick start

```bash
npm ci
npm test
```

| Command | Purpose |
| :--- | :--- |
| `npm test` | Everything: unit, component, specification, property, and proof |
| `npm run test:unit` | Engine and component units |
| `npm run test:specification` | Hand-calculated financial correctness |
| `npm run test:property` | Generated-input invariants with fast-check |
| `npm run test:proof` | The proof suite alone; the numeric gate |
| `npm run test:e2e` | Playwright against the built site; install browsers first |
| `npm run audit:print` | Generate representative print PDFs for visual review, including the non-monthly fixture; add `--all` for every sample |
| `npm run verify:artifacts` | Built `dist/` artifact checks |
| `npm run verify:licenses` | Dependency license allowlist and legal files |
| `npm run version:check` | Version files match `package.json` |
| `npm run version:bump -- <target>` | Bump and synchronize the version files |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint, including the model purity rules |
| `npm run build` | Production bundle |

## CI policy

Node 26 runs every job; `.nvmrc` is the single version declaration and the
workflows read it. Each job installs once. A pull request builds the site twice:
once in `CI gate`, once for the e2e web server.

| Event | Jobs | Purpose |
| :--- | :--- | :--- |
| Pull request | `CI gate`, `Proof suite`, `End-to-end (built site)` | Required checks |
| Push to `main` | `CI gate` | Merge gate, including the build and artifact checks |
| Tag `v*` | `verify` → `deploy` → `release` | Publish Pages and the GitHub Release |
| Dispatch (`release.yml`) | `verify` on a chosen tag; deploy and release unless `dry_run` | Rehearse or re-release |
| Dispatch (`release-smoke.yml`) | `build` → draft release, assert, delete | Prove the release plumbing |

`CI gate` repeats the full suite under `TZ=America/Toronto`, `TZ=UTC`, and
`TZ=Asia/Tokyo`, then audits licenses, builds, and verifies the artifact. The
explicit `Typecheck` step runs before the build, which runs `tsc` again.
`Proof suite` runs `npm run test:proof` and is the numeric gate.
`End-to-end (built site)` runs Playwright against the built site.

The tag run builds `dist/` once, verifies that artifact, and serves the same
directory to Playwright (`PLAYWRIGHT_SKIP_BUILD`), so the e2e pass covers what
gets published. The pull-request e2e job builds through the web server instead.
See [RELEASING.md](RELEASING.md) for the release steps and rollback.

## 1. Specification tests

`test/specification/` asserts hand-calculated correctness:

- 2026 federal/provincial tax totals, marginal-rate changes, federal and Manitoba
  BPA phaseouts, Ontario surtax/health premium, Quebec abatement, and separate
  taxable, OAS-recovery, and GIS income measures;
- OAS clawback threshold and cap behaviour;
- RDSP projection and drawdown foundation: contribution basis, grants and bonds
  through age 49, contribution stop after 59, LDAP rates and caps, pro-rata
  taxable withdrawals, OAS/GIS exclusion, survivor removal, CPP/QPP disability
  timing, provincial support indexing and tax treatment, and lifetime limit
  warnings;
- LIF maximums and CRA minimums at age and jurisdiction boundaries;
- parser and date behaviour, including rejection of invalid dates;
- debt edge cases: no debt, 0% APR, one-month payoff, 360-month cap, excess lump
  sums, cascading overpayment, per-payment cadence conversion, and loan term
  mode with zero-rate and payment-mode parity;
- contribution eligibility: locked and RRIF accounts reject regular
  contributions, migration drops stale fields, and the RRSP conversion-year
  stop is applied per owner;
- DC contributions: percentage conversion, annual employer cap and January
  reset, mid-year start, zero caps, basis validation, and dollar cadence;
- contribution cadence: monthly equivalents, semi-monthly parity, bi-weekly and
  weekly charges, DC percentage invariance, and the RRSP attribution ledger;
- input units: annual and monthly CPP/OAS, pension, and target inputs produce
  the same annual model results; a per-pay-period DC salary matches the annual
  equivalent; a bi-weekly debt top-up matches its monthly equivalent;
- drawdown boundaries, RRSP conversion timing, DB indexing, LIRA splits, and
  empty/DB-only schedules;
- retirement allocation: the share-weighted drawdown return, share-zero parity,
  projection invariance, staggered account entry, and the LIF prior-year
  earnings test;
- spousal RRSP attribution: the three-year window and year boundaries, the
  contribution cap, the RRIF conversion year, and unchanged own-plan results;
- home-purchase schedules: HBP start-year offsets, minimum/custom/none
  repayment, shortfalls, age-71 spreading, repeat participation, FHSA deadlines,
  and transfer conservation;
- time determinism and clock-boundary fixtures.

## 2. Property tests

`test/property/` uses `fast-check` to assert invariants over generated inputs:

- **Tax:** finite, non-negative, no greater than income, monotonic, and clawback
  no greater than OAS received.
- **Household tax:** totals equal the sum of person returns; the person net
  identity holds; pension splits conserve income and are bounded by the elected
  share; no-split totals are unchanged.
- **GIS:** finite and non-negative; bounded by the active category maximum;
  non-increasing with countable income; zero before 65, without OAS, and at the
  cutoff; OAS excluded; linear phase-out; non-taxable in the household return.
- **Projection:** all nine account types; per-account and combined
  balance/flow/growth conservation; non-negative balances; RRSP and RDSP
  contribution stops, other drawdown accounts stop at the owner's plan start,
  and projection-only accounts run for the horizon; opening balances match the
  drawdown January or the horizon end.
- **Contribution cadence:** the monthly equivalent scales from the payment
  amount, a quicker cadence never contributes less, the projection flow matches
  the monthly equivalent, and percentage DC plans are invariant across cadences.
- **DC contributions:** annual employee amounts match salary × percent;
  employer payments stay within the calendar-year cap; equivalent dollar and
  percentage plans agree; derived amounts stay non-negative.
- **Debt:** remaining-balance identity, cumulative interest, 360-month cap, and
  zero interest at 0% APR; loan-term inverse round-trips; the debt-funded target
  phase.
- **Drawdown:** all account types and a DB pension; derived row counts;
  net = gross − tax; total ending balance equals account endings; non-negative
  balances; withdrawal caps and account continuity; `entersDrawdown` membership.
- **Retirement allocation:** the blended return stays between both legs; share
  zero matches an absent allocation; drawdown balances stay non-negative.
- **Household drawdown and survivor:** two-person and staggered plans; household
  conservation; deceased zeros; target step-down; rollover continuity; the
  survivor tested as a single person for GIS.
- **Spousal attribution:** non-negative and window-bounded attributed amounts;
  attributed plus owner shares equal the withdrawal; household tax and net
  conservation; GIS invariance for the same gross withdrawals; unchanged
  balances when only minimums are drawn; deterministic output.
- **Rollover:** non-negative allocations; pool conservation for valid targets;
  zero allocation for invalid targets; only matched accounts receive targeted
  funds.
- **Capacity:** finite non-negative figures; target state matches the shortfall
  list; sorted shortfall years; solve caps respected; deterministic output;
  capacity never falls as contributions rise; the household sustainable-income
  boundary is feasible with GIS.
- **Home purchases:** non-negative schedule values, row continuity, full recovery
  through repayments plus shortfalls, the FHSA earliest-trigger deadline, and
  transfer conservation with no income; partner-owned HBP and FHSA age rules use
  the account owner.
- **Timeline and registry:** contiguous monthly/annual rows; finite values; age
  monotonicity; overview alignment; marker and debt-series continuity; unique
  ids; structural validity; section and surface filters; every registry column
  exercised.

**Module coverage.**

| Model module | Property coverage | Proof coverage | Other layer |
| :--- | :--- | :--- | :--- |
| `tax.ts` | `tax-properties` | `tax.proof`, `disability-income.proof` | tax specification, tax-measures specification |
| `household-tax.ts` | `household-tax-properties`, `gis-properties` | `household-tax.proof`, `gis.proof`, `disability-income.proof` | household tax specification |
| `gis.ts` | `gis-properties` | `gis.proof`, `disability-income.proof` | `gis.test` |
| `projection.ts` | `projection-properties` | `projection.proof`, `rollover.proof` | `projection.test`, `rdsp-projection` |
| `drawdown.ts` | `drawdown-properties`, `household-drawdown-properties` | `drawdown.proof`, `household-drawdown.proof`, `disability-income.proof` | drawdown specification, `disability-income` |
| `drawdown.ts` RDSP and disability income | `drawdown-properties`, `registry-properties` | `disability-income.proof` | `disability-income`, `rdsp-projection` |
| `drawdown.ts` retirement allocation | `retirement-allocation-properties` | `retirement-allocation.proof` | `retirement-allocation.test`, `allocationNotes.test`, retirement-allocation specification |
| `debt.ts` | `debt-properties`, `debt-phase-properties` | `debt.proof`, `debt-phase.proof` | debt specification |
| `payments.ts`, `contributions.ts` | `debt-properties`, `contribution-properties` | `debt.proof`, `projection.proof` | `loan-frequency`, `contribution-frequency`, `contribution-eligibility` |
| `loan.ts` | `debt-properties` inverse term round-trip | `debt.proof` term-mode cases | `loan-term`, `loan-frequency` |
| `income.ts` | — | — | `income.test`, `input-units` |
| `capacity.ts` | `capacity-properties` | `capacity.proof` | `capacity.test` |
| `home.ts` | `home-properties` | `home.proof` | home-purchase specification |
| `spousal.ts` | `spousal-rrsp-properties` | `spousal-rrsp.proof` | spousal specification |
| `timeline.ts` | `timeline-properties` | `timeline.proof` | `timeline.test` |
| `columns.ts` | `registry-properties` | `timeline.proof` registry coverage | `columns.test` |
| `inclusion.ts` | `drawdown-properties` membership | `timeline.proof` registry coverage | `scenario.test` truth table |
| `household.ts` | `household-drawdown-properties` | `household-drawdown.proof` | `household.test` |

`dates.ts`, `parse.ts`, `output.ts`, `version.ts`, `tax-config.ts`, and
`home-config.ts` carry no accounting identity; they are covered by
specification, unit, and data tests. `schedule.ts` feeds timeline and drawdown
and is covered by their property and proof suites. `dated-flows.ts` is exercised
through the projection and home-flow properties and the RDSP lifetime-limit
specification tests.

Runs default to seed `20261130`. Override with:

```bash
PROPERTY_SEED=424242 PROPERTY_RUNS=200 npm run test:property
```

Most properties use 100 runs. The capacity solver uses 20–40 runs, and the
all-types drawdown and survivor GIS checks use 40–50, because each rebuilds
several models. These are the only deliberate overrides.

A failing run prints the seed, path, and shrunk counterexample. Record it before
changing an invariant.

## 3. Mathematical proof suite

`test/proof/` is the numeric gate. It derives each financial rule from
`doc/METHODOLOGY.md` rather than from recorded outputs:

- **Tax:** closed-form bracket integration, continuity and marginal rates, BPA
  phaseouts, surtax, abatement, health premium, OAS clawback, and the gross-up
  solver across province, income, inflation, and OAS domains.
- **Household tax and GIS:** per-person returns and split conservation; GIS
  category maximums, OAS exclusion, cutoff, phase-out, and the survivor reset.
- **LIF/CRA:** full age and jurisdiction domains, statutory anchors, the CRA
  reciprocal/table rule, and LIRA unlock caps.
- **Debt:** amortization and zero-rate closed forms, payment and term input
  modes, ordering, lump-sum and cascade conservation, the 360-month cap, and
  exhaustive small loan spaces.
- **Rollover:** target matching and allocation conservation, TFSA capacity
  priority, even-split fallbacks, and payoff-month start.
- **Projection:** compound-growth and annuity-due closed forms, start-of-month
  timing, zero floor, rollover conservation, the RRSP conversion-year stop, and
  exhaustive small spaces.
- **Drawdown:** single-account reference cases, CRA minimum and LIF cap
  boundaries, conversion timing, TFSA shielding and registered overflow, DB
  indexing, LIRA splits, and cash-flow/tax conservation.
- **RDSP and disability income:** LDAP rates and cap across ages, pro-rata
  taxable shares, CPP/QPP disability timing and indexing, provincial support
  indexing and non-taxable cash, separate OAS/GIS measures, and survivor RDSP
  removal.
- **Retirement allocation:** the share-weighted drawdown return and the LIF
  prior-year earnings cap.
- **Spousal RRSP attribution:** an independent FIFO window-and-cap reference,
  exhaustive small contribution histories, tax routing against the single-person
  tax function, pension splitting after attribution, GIS invariance, RRIF carry,
  and both survivor directions.
- **Capacity:** an annuity-due closed form where tax and benefits are zero,
  bracket completeness at the solver's upper bound, terminal-balance
  monotonicity in the target, and shortfall flags derived from the documented
  criterion in today's dollars.
- **Home purchases:** the statutory start-year offset across the year domain, the
  repayment recurrence for minimum/custom/none, row continuity and full recovery,
  the FHSA earliest-trigger deadline, and transfer conservation.
- **Timeline and registry:** period coverage, age monotonicity, source
  conservation, debt alignment, the assumptions stamp, and bidirectional
  output/registry coverage.
- **Negative controls:** fifty-one deliberate rule mutations, each with a detector
  that must reject the mutation.

The proof suite uses named tolerances in `test/proof/tolerance.ts`; see
`test/proof/README.md` for the independence argument, tolerance table, and
rule-coverage matrix. Run it with:

```bash
npm run test:proof
```

CI runs that command on Node 26 in its own job. It executes the proof suite and
nothing else, so a proof failure has its own signal while `npm test` remains the
full gate.

## 4. Unit and component tests

`test/unit/` covers small engine contracts and registry behaviour: projection
identities, debt rollover, timeline merging, and column ids and filters.
Component tests live beside the UI:

- `src/App.test.tsx` covers the default sample landing, the sample menu, saved
  plan restore, header and history navigation, JSON import, and the file
  indicator;
- `src/ui/form/draft.test.ts` covers sample round-trips, draft parsing, required
  values, account type switching, and referential cleanup;
- `src/ui/form/ScenarioForm.test.tsx` covers blur validation, the required
  account type, conditional TFSA fields, warnings, error summaries, required
  announcements, and the TFSA checkbox hint;
- `src/io/storage.test.ts` covers the autosave envelope, the separate
  orientation preference, unavailable storage, failed writes, malformed saves,
  and JSON import errors;
- `src/io/print.test.ts` covers the browser print-dialog call;
- `src/ui/results/ResultsView.test.tsx` covers section presence, chart table
  fallbacks, the print masthead, mobile periods, the income reality check and
  shortfall markings, and the "only filled sections" rule;
- `src/ui/results/IncomeRealityCheck.test.tsx` covers met, shortfall, unset, and
  no-drawdown states plus the print copy of the expanded detail;
- `test/unit/timeline.test.ts` covers the print column priority (totals kept,
  component columns dropped);
- `test/unit/print-contract.test.ts` keeps fragmentation declarations in
  `ui/print/print.css` and raw paper dimensions out of chart components;
- `src/ui/app/SiteFooter.test.tsx` covers base-path link resolution, the
  disclaimer link, the model-scope action, version and copyright text, the print
  source line, and the withheld source link;
- `src/ui/app/AppShell.test.tsx` covers the More disclosure state and Escape
  return;
- `src/ui/about/AboutDialog.test.tsx` covers the model-scope dialog in both
  locales, the glossary, focus on open, Escape and backdrop close, and focus
  restoration;
- `src/ui/form/PlanStatus.test.tsx` covers naming the next field;
- `src/ui/results/cover.test.ts` covers the mobile headline selection;
- `src/ui/timeline/TimelineCards.test.tsx` covers collapsed and expanded card
  detail, independent cards, and the exclusion of summary duplicates;
- `test/unit/version.test.ts` covers the single-source version check and the
  synchronized lockfile, engine constant, and disclaimer;
- `test/unit/legal.test.ts` covers the legal Markdown renderer, HTML escaping,
  the page manifest, and byte-for-byte artifact copies.

Component tests use React Testing Library and belong here or beside the component
they cover.

## 5. End-to-end

`test/e2e/` is configured with Playwright. It covers:

- the default sample results landing and header plan switching;
- the Plans menu order, current plan, New plan and Edit plan actions, and the
  saved-plan state;
- the brand tagline at every width in both locales and the progressive results
  eyebrow;
- the debt-only sample with its debt-focused summary and payoff panel;
- the unified results view and the gallery sample chooser;
- building a scenario from empty through the form;
- header navigation between results and the editor, including browser history;
- frozen table headers and first columns, and full-height timeline header rules;
- chart expansion, rendered chart content, dialog close behaviour, focus
  restoration, and the mobile portrait hint;
- axe scans of the results view (with chart data tables open), each expanded
  chart dialog, the populated form, the validation summary, and the gallery;
- keyboard paths for the skip link, sample menu, chart dialog, validation
  summary, and footer legal/source links;
- inline validation at a phone viewport with no horizontal overflow;
- reload persistence through local autosave;
- JSON export, re-import, and round-trip equality;
- unreadable import handling;
- the mobile card layout without horizontal scrolling;
- the first-home purchase sample: mobile HBP cards with hidden tables,
  expandable card detail, no horizontal overflow, a centered and bordered
  expanded chart dialog, the printed table, and the desktop table view;
- the first-home-near-retirement sample: its HBP repayments marked as
  overlapping drawdown and the absence of horizontal overflow;
- the mobile cover, primary sample actions, sample statement, and the compact
  auto-hiding header at portrait and landscape widths, including the always
  visible brand tagline in both locales, the Plans menu, the More panel, and
  anchor clearance;
- the first-run note, dismissal persistence, storage-unavailable fallback, the
  in-app model scope and glossary, and Start from scratch focusing Birth date;
- mobile timeline cards expanded into account, flow, income, tax, and debt
  detail, including per-card collapse and no horizontal overflow;
- header height stays within the mobile chrome budget;
- the results chart layout: income full width, tax/composition side by side on
  desktop, and stacked detail charts on mobile;
- the printed report at Letter and A4: visible report surfaces, white print
  surfaces, hidden screen chrome and chart disclosures, the shared fragmentation
  contract, the print-grid width and 7pt floor, a fixed-size print copy for every
  chart card, full-width chart fill from desktop and mobile viewports, and
  generated Letter/A4 PDFs;
- the shared footer on every view, every legal page, the model-scope dialog and
  its screen-only boundary, unchanged canonical legal file copies, and no
  third-party requests.

Install browsers locally with `npx playwright install chromium` before running
e2e tests.

### Print audit

`npm run audit:print` starts from the running dev server and writes PDFs to
`test-results/print-audit/` for the representative print samples in English and
French at Letter and A4. Add `--all` to cover every sample. With
`poppler-utils` installed, the script also writes page PNGs and reports the page
count. Review for split bordered surfaces, orphaned headings, footer-only pages,
and unexplained page gaps. This is a maintainer review tool; the automated print
contract lives in `test/e2e/print.spec.ts` and
`test/unit/print-contract.test.ts`.

## Model purity and time

- ESLint rejects imports from `ui/`, `io/`, or `schema/` in `src/model/` (type
  imports excepted).
- ESLint rejects `new Date()` and `Date.now()` in `src/model/`.
- `test/specification/time-determinism.test.ts` scans the model source and
  requires identical output under Toronto, UTC, and Tokyo.
- CI runs the full suite under all three process timezones.

## Reviewing tests

- Never bless a changed number without understanding it.
- A specification, property, or proof failure is evidence; investigate before
  changing a number.
- Prefer engine entry points for characterization-style tests and internal
  helpers only when the helper is the unit under test.
- Keep scenario fixtures synthetic; never commit personal financial data.
