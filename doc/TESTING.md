# Testing Three Oceans

Three Oceans has a pure TypeScript engine and a frozen numeric corpus. The test
strategy has five automated layers plus an end-to-end layer.

## Quick start

```bash
npm ci
npm test
```

| Command | Purpose |
| :--- | :--- |
| `npm test` | Run everything: unit, specification, property, parity |
| `npm run test:unit` | Engine and component units |
| `npm run test:specification` | Hand-calculated financial correctness |
| `npm run test:property` | Generated-input invariants with fast-check |
| `npm run test:proof` | Mathematical proof suite without the corpus |
| `npm run test:parity` | Frozen v0.8.2 corpus comparison |
| `npm run test:e2e` | Playwright against the app; install browsers first |
| `npm run verify:licenses` | Dependency license allowlist and legal files |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint, including model purity rules |
| `npm run build` | Production bundle |

CI runs on Node 22 and 24 and repeats the full suite under
`TZ=America/Toronto`, `TZ=UTC`, and `TZ=Asia/Tokyo`.

## 1. Specification tests

`test/specification/` asserts hand-calculated correctness:

- 2026 federal/provincial tax totals, marginal-rate changes, federal and
  Manitoba BPA phaseouts, Ontario surtax/health premium, and Quebec abatement;
- OAS clawback threshold and cap behaviour;
- LIF maximums and CRA minimums at age and jurisdiction boundaries;
- parser and date behaviour, including rejection of invalid dates;
- debt edge cases: no debt, 0% APR, one-month payoff, 360-month cap, excess
  lump sums, and cascading overpayment;
- drawdown boundaries, RRSP conversion timing, DB indexing, LIRA splits, and
  empty/DB-only schedules;
- time determinism and clock-boundary fixtures.

## 2. Property tests

`test/property/` uses `fast-check` to assert invariants over generated inputs:

- **Tax:** finite, non-negative, no greater than income, monotonic, and clawback
  no greater than OAS received.
- **Projection:** per-account and combined balance/flow/growth conservation;
  non-negative balances.
- **Debt:** remaining-balance identity, cumulative interest, 360-month cap, and
  zero interest at 0% APR.
- **Drawdown:** net = gross − tax; total ending balance equals account endings;
  non-negative balances; TFSA withdrawals never exceed the starting balance.
- **Rollover:** non-negative allocations; pool conservation for valid targets;
  zero allocation for invalid targets; only matched accounts receive targeted
  funds.

Runs default to seed `20261130`. Override with:

```bash
PROPERTY_SEED=424242 PROPERTY_RUNS=200 npm run test:property
```

A failing run prints the seed, path, and shrunk counterexample. Record it before
changing an invariant.

## 3. Mathematical proof suite

`test/proof/` is the Phase 4 correctness gate. It derives each financial rule
from `doc/METHODOLOGY.md` rather than from frozen output:

- **Tax:** closed-form bracket integration, continuity and marginal rates, BPA
  phaseouts, surtax, abatement, health premium, OAS clawback, and the gross-up
  solver across province, income, inflation, and OAS domains.
- **LIF/CRA:** full age and jurisdiction domains, statutory anchors, the CRA
  reciprocal/table rule, and LIRA unlock caps.
- **Debt:** amortization and zero-rate closed forms, ordering, lump-sum and
  cascade conservation, the 360-month cap, and exhaustive small loan spaces.
- **Rollover:** target matching and allocation conservation, TFSA capacity
  priority, even-split fallbacks, and payoff-month start.
- **Projection:** compound-growth and annuity-due closed forms, start-of-month
  timing, zero floor, rollover conservation, and exhaustive small spaces.
- **Drawdown:** single-account reference cases, CRA minimum and LIF cap
  boundaries, conversion timing, TFSA shielding and registered overflow, DB
  indexing, LIRA splits, and cash-flow/tax conservation.
- **Timeline and registry:** period coverage, age monotonicity, source
  conservation, debt alignment, the assumptions stamp, and bidirectional
  output/registry coverage.
- **Negative controls:** thirty deliberate rule mutations, each with a detector
  that must reject the mutation.

The proof suite uses named tolerances in `test/proof/tolerance.ts`; see
`test/proof/README.md` for the independence argument, tolerance table, and
rule-coverage matrix. It must pass with the corpus excluded:

```bash
npm run test:proof
```

CI runs that command on Node 22 and 24 in a separate job. The normal `npm test`
still runs parity.

## 4. Parity corpus bridge

`corpus/` is the numeric bridge from the final Sheets engine (tag
`sheets-final`, v0.8.2). It is retained through Phase 7 as the regression bridge
and removed in Phase 8, now that the mathematical proof suite stands on its own.

- Seven full cases with labelled rows.
- 318 digest cases with full inputs and one 16-hex SHA-256 per row.
- Outputs keyed by stable column ids, never row or column positions.
- Numbers canonicalised to six fixed decimal places before hashing.
- Digest cases store their column-id sets, so new output columns do not
  invalidate old hashes.

The parity suite in `test/parity/` compares projection, debt, drawdown, and
column-registry coverage. All comparable cases must match. A mismatch is a stop
condition: fix the engine, not the corpus.

`corpus/known-deviations.json` records old bugs and deliberate changes. Cases
that cannot be compared because of a recorded extractor artifact are listed in
`parityExclusions`; their frozen inputs and outputs remain unchanged. The
`boundary-debt-targeted-missing` case is the current example.

There is no regeneration command. The extractor was deleted with the `.gs`
engine. New cases may only be added by a reviewed commit; existing values are
never re-blessed.

Phase 4 replaced the corpus as the primary oracle with mathematical tests:
closed-form identities, exhaustive finite-domain enumeration, independent
reference calculations, and mutation/negative controls. The proof suite is
independent and green without the corpus. Phase 8 deletes the corpus, the
parity harness, and all corpus references after the Phase 7 release has been
verified with the bridge still present.

## 5. Unit and component tests

`test/unit/` covers small engine contracts and registry behaviour:
projection identities, debt rollover, timeline merging, column ids and filters,
and corpus structure. Component tests live beside the UI:

- `src/App.test.tsx` covers the default sample landing, the sample menu, saved
  plan restore, header and history navigation, JSON import, and the file
  indicator;
- `src/ui/form/draft.test.ts` covers sample round-trips, draft parsing,
  required values, account type switching, and referential cleanup;
- `src/ui/form/ScenarioForm.test.tsx` covers blur validation, the required
  account type, conditional TFSA fields, warnings, and error summaries;
- `src/io/storage.test.ts` covers the autosave envelope, unavailable storage,
  failed writes, malformed saves, and JSON import errors;
- `src/io/print.test.ts` covers the browser print-dialog call;
- `src/ui/results/ResultsView.test.tsx` covers section presence, chart table
  fallbacks, the print masthead, mobile periods, and the “only filled sections”
  rule;
- `test/unit/timeline.test.ts` covers the print column priority (totals kept,
  component columns dropped);
- `src/ui/form/ScenarioForm.test.tsx` covers required announcements and the
  TFSA checkbox hint in addition to validation behaviour;
- `src/ui/app/SiteFooter.test.tsx` covers base-path link resolution, the
  disclaimer link, version and copyright text, the print source line, and the
  withheld source link;
- `test/unit/legal.test.ts` covers the legal Markdown renderer, HTML escaping,
  the page manifest, and byte-for-byte artifact copies.

As later UI lands, component tests belong here or beside the components, using
React Testing Library.

## 6. End-to-end

`test/e2e/` is configured with Playwright. It covers:

- the default sample results landing and header sample switching;
- the debt-only sample with its debt-focused summary and payoff panel;
- the unified results view and the gallery sample chooser;
- building a scenario from empty through the form;
- header navigation between results and the editor, including browser history;
- frozen table headers and first columns while scrolling;
- chart expansion, dialog close behaviour, focus restoration, and the mobile
  portrait hint;
- axe scans of the results view (with chart data tables open), each expanded
  chart dialog, the populated form, the validation summary, and the gallery;
- keyboard paths for the skip link, sample menu, chart dialog, validation
  summary, and footer legal/source links;
- inline validation at a phone viewport with no horizontal overflow;
- reload persistence through local autosave;
- JSON export, re-import, and round-trip equality;
- unreadable import handling;
- the mobile card layout without horizontal scrolling;
- the results chart layout: income full width, tax/composition side by side on
  desktop, and stacked detail charts on mobile;
- the printed report at Letter and A4: visible report surfaces, white print
  surfaces, hidden screen chrome and chart disclosures, the print-grid width and
  7pt floor, full-width chart fill from desktop and mobile viewports, and
  generated Letter/A4 PDFs;
- the shared footer on every view, every legal page, unchanged canonical legal
  file copies, and no third-party requests.

Install browsers locally with `npx playwright install chromium` before running
e2e tests.

## 7. Later phases

- **Phase 4 — Mathematical proof suite (complete).** Independent references,
  closed-form identities, exhaustive finite domains, timeline/registry
  coverage, and financial-rule negative controls. The suite runs without the
  corpus through `npm run test:proof`.
- **Phase 5 — License, legal foundation, shared footer (complete).** Full GPL
  text, `NOTICE`, third-party notices, `npm run verify:licenses`, one shared
  footer, generated legal pages, and canonical copies in `dist/`.
- **Phase 6 — Print and accessibility (complete).** Browser print-dialog report,
  white print surfaces, Letter/A4 page-break rules, print priorities,
  full-width chart layout, fixed-size print copies for the full-width charts,
  axe coverage on the required surfaces, keyboard paths, and contrast/focus
  fixes. The e2e coverage runs locally in this phase; the PDF check is a smoke
  test only.
- **Phase 7 — CI, custom domain, release, launch.** E2E/license/artifact/legacy
  CI checks, tag-triggered Pages release, `https://threeoceans.ca/`, and the
  `v0.9.0` tag. The corpus is still present and parity remains a release gate.
- **Phase 8 — Remove corpus and parity legacy.** Delete `corpus/`, `test/parity/`,
  corpus fixtures, known deviations, and all references once the release has been
  verified. Delete the legacy tags; retain `v0.9.0`.

## Model purity and time

- ESLint rejects imports from `ui/`, `io/`, or `schema/` in `src/model/` (type
  imports excepted).
- ESLint rejects `new Date()` and `Date.now()` in `src/model/`.
- `test/specification/time-determinism.test.ts` scans the model source and
  requires identical output under Toronto, UTC, and Tokyo.
- CI runs the full suite under all three process timezones.

## Reviewing tests

- Never bless a changed number without understanding it.
- A specification or property failure is evidence; a corpus failure is a stop
  condition.
- Prefer engine entry points for characterization-style tests and internal
  helpers only when the helper is the unit under test.
- Keep scenario fixtures synthetic; never commit personal financial data.
