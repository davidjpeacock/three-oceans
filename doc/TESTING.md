# Testing Three Oceans

This repository uses a layered test strategy. The first layer is a
**characterization suite**: it runs the real `.gs` source and locks in the
current debt, projection, drawdown, tax, and Setup-reader behavior so refactors
are provably safe. The second layer is a **specification suite** that checks
hand-calculated correctness for tax boundaries, LIF/CRA minimums, and parser
fallbacks.

> Characterization tests prove the output is **stable**; specification tests
> prove it is **correct**. Fake-Sheets contract tests and real-runtime smoke
> tests are planned follow-up layers.

---

## Quick start

```bash
npm ci
npm test
```

Useful commands:

| Command | Purpose |
| :--- | :--- |
| `npm test` | Run all characterization and specification tests once |
| `npm run test:watch` | Re-run tests on file changes |
| `npm run test:characterization` | Run only `test/characterization` |
| `npm run test:specification` | Run only `test/specification` |
| `npm run test:contract` | Run only `test/contract` |
| `npm run test:update-goldens` | Rewrite golden files from current output |

CI runs `npm ci && npm test` on Node 22 and 24 for every pull request and push
to `main` (`.github/workflows/test.yml`).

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
flow. Orchestration entry points such as `onEdit` and `rebuildAllSheets` are
covered by the planned contract layer, not this one. No production logic is
duplicated in the test suite.

### Layers in this phase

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
  table, the age-95 cap, and first-year-zero-min behavior.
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
- DB pension indexing at 0%, 50%, and 100% CPI, bridge benefits only before 65,
  and lifetime benefits starting at the configured DB start age.

### Module lifecycle tests (start of Phase 3)

`test/contract/module-activation.test.js` covers the generated-tab lifecycle:

- Debt tabs are active only when debts exist.
- Projection tabs are active only when investment accounts exist.
- Drawdown tabs are active only when a retirement account or DB pension exists.
- Inactive generated tabs and their chart tabs are deleted.
- Non-generated sheets are never deleted.
- The viewport falls back to `Setup` if the active generated tab is removed.
- A debt-only rebuild leaves only `Setup`, `Debt Payoff`, and `Debt Charts`.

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

The scenario test discovers JSON files automatically and writes
`test/golden/scenarios/<name>.json`.

---

## Known limitations

- Charts are asserted as metadata (type, title, ranges, position), not pixels.
- The suite does not exercise Google Apps Script quotas, triggers, or the real
  Spreadsheet service.
- `buildDrawdownSchedule` currently computes and renders in one function, so the
  drawdown characterization captures the rendered grid rather than a pure model
  object. A later refactor can expose a pure `buildDrawdownData`.
- Golden files are intentionally broad. Prefer adding focused specification
  tests for new edge cases instead of growing one scenario indefinitely.
- Non-registered/general savings accounts are projection-only. Drawdown
  coverage for them is out of scope until that feature is designed.

---

## Planned next layers

1. **Remaining Phase 2 work** — property-based invariants for tax, projection,
   debt, drawdown, and rollover.
2. **Remaining contract tests** — `onEdit` rebuild scoping, tab order,
   legacy-tab cleanup, viewport preservation, row-readiness guards, formatting,
   and idempotent rebuilds.
3. **Real-runtime smoke tests** — a dedicated test spreadsheet and optional
   nightly Apps Script execution.
