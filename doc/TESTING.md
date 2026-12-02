# Testing Three Oceans

This repository uses a layered test strategy. The automated layers run in Node
against the real `.gs` source:

1. **Characterization** locks in current debt, projection, drawdown, tax, and
   Setup-reader behavior so refactors are provably safe.
2. **Specification** checks hand-calculated correctness for tax boundaries,
   LIF/CRA minimums, parsers, drawdown boundaries, DB indexing, and debt limits.
3. **Contract** checks `onEdit` scoping, row readiness, tab order, viewport,
   formatting, module activation, and idempotent rebuilds.
4. **Property** generates wide input ranges to verify invariants across the
   engines.

A fifth layer is a **manual in-Spreadsheet smoke harness** that runs against a
dedicated real Google Sheet. Its harness logic also has a local dry-run test.

> Characterization tests prove the output is **stable**; specification tests
> prove it is **correct**; contract tests prove workbook behavior; property
> tests prove invariants across generated inputs. The manual smoke harness
> covers real Spreadsheet and chart behavior; automated remote runtime testing
> remains a future option.

---

## Quick start

```bash
npm ci
npm test
```

Useful commands:

| Command | Purpose |
| :--- | :--- |
| `npm test` | Run all test suites once |
| `npm run test:watch` | Re-run tests on file changes |
| `npm run test:characterization` | Run only `test/characterization` |
| `npm run test:specification` | Run only `test/specification` |
| `npm run test:contract` | Run only `test/contract` |
| `npm run test:property` | Run only `test/property` |
| `npm run test:update-goldens` | Rewrite golden files from current output |
| `npm run validate:release` | Validate version, manifest, and optional release tag |

CI runs `npm ci && npm test` on Node 22 and 24 for every pull request and push
to `main` (`.github/workflows/test.yml`). Branch protection should require the
aggregate `CI gate` check; see [GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

---

## How the harness works

Google Apps Script has no module system, so the tests do **not** import the
source files. Instead:

1. `test/harness/load-gas.js` concatenates `src/*.gs` in deployment order.
2. The bundle runs in a Node `vm` context with mocked Apps Script globals.
3. A fixed `Date` and `America/Toronto` timezone make output deterministic.
4. `test/harness/fake-sheets.js` provides an in-memory `SpreadsheetApp`:
   sheets, ranges, values, validations, and chart metadata.
5. The bundle appends an export object so tests can reach top-level `const`
   values such as `TAX_CONFIG_2026`.

The tests call the same engine functions used by the real menu and `onEdit`
flow. Contract tests also cover orchestration entry points such as `onEdit`,
`rebuildAllSheets`, and `rebuildOrchestrated_`. No production logic is
duplicated in the test suite.

### Coverage overview

| Area | What is captured |
| :--- | :--- |
| Default workbook | `ensureSetupSheet_` grid and `readSetupSnapshot_` output |
| Custom reader | A fully populated `Setup` grid read back into a snapshot |
| Debt engine | Summary, per-loan totals, monthly amortization rows, baseline |
| Projection engine | Headers, month summaries, full rendered `Projection` grid |
| Drawdown engine | Full rendered `Drawdown` grid, including tax and balances |
| Charts | Sheet, chart type, title, header count, ranges, options, and position |
| Tax engine | Federal/provincial tax + clawback across all 13 jurisdictions |
| LIF / health premium | Jurisdiction-by-age LIF rates and Ontario premium curve |
| Shared helpers | Percent/currency/date parsing, drawdown year, inflation, rollover matching/allocation |
| Module lifecycle | Active-module detection, generated-tab cleanup, chart-tab cleanup, viewport fallback |
| Contract behavior | `onEdit` scoping, row readiness, tab order, viewport, formatting, idempotent rebuilds |
| Property invariants | Tax bounds/monotonicity, projection accounting, debt balance identity, drawdown accounting, rollover allocation |
| Repository integrity | Version consistency across source and docs; Apps Script manifest keys and scopes |
| In-Spreadsheet smoke | Local dry run plus manual real-Sheets run: tabs, charts, frozen panes, invalid values, onEdit cleanup |

### Specification tests (Phase 2)

`test/specification/` adds hand-checked correctness tests alongside the
regression goldens:

- Exact 2026 federal/provincial tax totals at selected incomes.
- Marginal-rate changes at bracket boundaries, including federal BPA phaseout,
  Manitoba BPA phaseout, Ontario surtax, and Quebec abatement.
- OAS clawback threshold and cap behavior.
- Ontario health premium boundary values.
- LIF maximum rates at jurisdiction and age boundaries.
- LIF jurisdiction resolution: `Same as Residence`, empty values, and unknown
  codes falling back to the standard table.
- CRA minimum rates through the `1 / (90 - age)` formula, the fixed 71–95
  table, the age-95 cap, and the conversion-year zero-minimum rule.
- Parser fallbacks, invalid inputs, and date-overflow normalization.
- Empty projection and empty drawdown early-return paths, plus DB-only
  drawdown with no investment accounts.
- Projection auto-extension to January of the drawdown start year and
  non-negative months-to-drawdown.
- Debt edge cases: no debts, 0% APR, one-month payoff, lump sums exceeding the
  balance, negative amortization, the 360-month cap, and no-rollover behavior
  when debts never pay off.
- Drawdown boundaries: `endAge === startAge`, zero target income with mandatory
  minimums only, and a very high target that depletes assets and leaves a
  shortfall.
- Registered conversion timing: RRSP minimums begin after the conversion year,
  LIRA accounts stay locked until conversion, LIF maximums apply in the
  conversion year, and the one-time LIRA unlock is split and capped by
  jurisdiction.
- DB pension indexing at 0%, 50%, and 100% CPI, bridge benefits only before 65,
  and lifetime benefits starting at the configured DB start age.

### Property tests (Phase 2)

`test/property/` uses `fast-check` to generate valid inputs and assert
invariants across the engines:

- Tax: finite, non-negative, no greater than income, monotonic in income, and
  clawback no greater than OAS received.
- Projection: per-account and combined balance/flow/growth conservation, and
  non-negative balances.
- Debt: remaining-balance identity, cumulative interest, 360-month cap, and
  zero interest when every APR is 0%.
- Drawdown: net equals gross minus tax, total ending balance equals account
  endings, non-negative balances, and TFSA withdrawals within the starting
  balance.
- Rollover: allocations are non-negative, sum to the pool for valid targets,
  are zero for invalid targets, and only hit matched accounts.

Runs are deterministic by default with seed `20261130`. Override locally with
`PROPERTY_SEED` and `PROPERTY_RUNS`; a failing run prints its seed and shrunk
counterexample.

These tests found and drove the fix for a debt-simulation bug where a lump-sum
overage cascading to another loan in the same month counted that loan's interest
twice.

### Module lifecycle tests (Phase 3)

`test/contract/module-activation.test.js` covers the generated-tab lifecycle:

- Debt tabs are active only when debts exist.
- Projection tabs are active only when investment accounts exist.
- Drawdown tabs are active only when a retirement account or DB pension exists.
- Inactive generated tabs and their chart tabs are deleted.
- Non-generated sheets are never deleted.
- The viewport falls back to `Setup` if the active generated tab is removed.
- A debt-only rebuild leaves only `Setup`, `Debt Payoff`, and `Debt Charts`.

### Contract behavior tests (Phase 3)

The contract behavior tests cover workbook behavior around the engines:

- `onEdit` rebuild scoping:
  * Account and debt edits rebuild every module.
  * Projection and account-lump edits rebuild projection and drawdown.
  * Drawdown-setting and pension edits rebuild drawdown only.
  * Partial rows and edits outside tracked columns do not rebuild.
- Row-readiness guards for accounts, account lumps, debts, debt lumps, and
  pensions, including empty-row acceptance.
- Tab order, legacy chart-tab removal, and viewport preservation.
- Setup headers, frozen rows, spacer widths, and data-validation lists.
- Generated-sheet frozen panes and chart counts.
- Identical output on a second full rebuild.

### Repository integrity and release checks

`test/repo/release-integrity.test.js` checks that every declared project version
is consistent and that `src/appsscript.json` contains only recognized manifest
keys and the expected OAuth scopes.

The tag-triggered release workflow runs the same validation through
`npm run validate:release`, then builds the artifact and publishes the GitHub
Release. The full maintainer process is documented in
[RELEASING.md](RELEASING.md).

### In-Spreadsheet smoke harness (manual)

`test/gas/SelfTests.gs` is a test-only harness for a dedicated test spreadsheet.
Its logic has a local dry-run test in `test/gas/self-tests.test.js`, which runs
as part of `npm test`. The real runtime run is manual, and the harness is not
part of the release artifact.

Setup:

1. Create a dedicated Google Sheet for smoke tests. Do not use a personal
   financial workbook.
2. Open **Extensions → Apps Script** and copy the seven production `.gs` files,
   `appsscript.json`, and `test/gas/SelfTests.gs`.
3. Save the project and run `runSelfTests` from the Apps Script editor.

The harness seeds and rebuilds:

- full plan,
- debt-only,
- retirement-only,
- DB-pension-only,
- empty plan,
- an `onEdit` cleanup that removes retirement tabs after accounts are cleared.

It validates active tabs, chart counts, frozen panes, module activation, and
scans generated values for `NaN`, `Infinity`, and spreadsheet errors. Each
scenario logs a timestamped start/pass/fail line to the execution log. The
`Test Results` tab is written once at the end, and a final JSON summary is
returned and logged.

A regular consumer Google account and a dedicated test spreadsheet are
sufficient. No CI credentials are required.

---

## Golden files

Golden outputs live in `test/golden/` and are plain JSON. Numbers are rounded to
six decimal places and object keys are sorted, so diffs stay readable.

### Updating goldens

```bash
npm run test:update-goldens
git diff test/golden
```

Review the diff before committing:

- A change in one scenario is expected when you change engine logic.
- A change across all scenarios often means a shared helper, tax constant, or
  rendering change.
- If the new numbers are wrong, fix the code and regenerate — do not bless a
  bug just because the golden changed.

When adding a scenario, generate its golden once, then hand-check a few values
against the tax tables or an independent calculation before committing.

---

## Adding a scenario

Create `test/fixtures/scenarios/<name>.json`:

```json
{
  "name": "my-scenario",
  "description": "What this scenario exercises",
  "now": "2026-01-15T17:00:00.000Z",
  "snapshot": {
    "cfg": { "...": "..." },
    "accounts": [],
    "lumpEvents": [],
    "centerLayout": {},
    "dbPensions": [],
    "rawLoans": [],
    "strategy": "Avalanche",
    "monthlyTopUp": 0,
    "rolloverEnabled": true,
    "rolloverAccount": "Proportional",
    "rolloverVehicle": "Any",
    "lumpSumSchedule": []
  }
}
```

The scenario test discovers JSON files automatically and compares each result
with `test/golden/scenarios/<name>.json`. Run `npm run test:update-goldens` to
create or refresh the golden, then review the diff.

---

## Known limitations

- Automated chart assertions verify metadata (type, title, ranges, position),
  not rendered pixels. The manual smoke harness checks chart counts, not
  rendering.
- The automated suite does not exercise Google Apps Script quotas, real trigger
  events, or the real Spreadsheet service. The manual in-Spreadsheet harness
  covers real Spreadsheet and chart behavior but is not part of CI.
- Drawdown is split into a pure `buildDrawdownData` model and
  `renderDrawdownSheet`; characterization still captures the rendered grid,
  while the property suite consumes the model directly.
- Golden files are intentionally broad. Prefer adding focused specification
  tests for new edge cases instead of growing one scenario indefinitely.
- Non-registered/general savings accounts are projection-only. Drawdown
  coverage for them is out of scope until that feature is designed.
- Property tests verify invariants, not exact policy values. Tax-table and
  threshold correctness still comes from the specification suite.
- Property runs are deterministic in CI; use `PROPERTY_SEED` and
  `PROPERTY_RUNS` to explore additional cases locally.

---

## Planned next layer

1. **Remote runtime smoke automation** — proposed release-gated CI design using
   the Apps Script API against a dedicated test project. See
   [REMOTE_SMOKE.md](REMOTE_SMOKE.md).
