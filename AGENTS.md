# AGENTS.md — Three Oceans

Guidance for AI coding agents working in this repository. Read this before
changing code. It describes the runtime, architecture, and conventions that are
not obvious from the file names alone.

## What this project is

**Three Oceans** is a self-contained Canadian retirement and debt-payoff
modeling suite for **Google Sheets / Google Apps Script**. It is *not* a Node,
Python, or web application, and the production code has no build step. The repo
does include Node-based development tooling (`npm` + Vitest) for tests and CI.

- Users edit a single `Setup` tab. The script generates and maintains up to six
  other tabs, only for active modules: `Projection`, `Projection Charts`,
  `Drawdown`, `Drawdown Charts`, `Debt Payoff`, and `Debt Charts`.
- Current version: **0.8.1**.
- License: **GPL-3.0**; copyright headers must be preserved.
- Educational/personal modeling only — never present outputs as financial,
  tax, or legal advice.

## Runtime and constraints

- Apps Script **V8** runtime, plain ES5+/ES6 JavaScript. Files are concatenated
  into one global script scope by Google — there are no `import`/`export`
  statements and no module boundaries. Every top-level `function`/`const` is
  globally visible to every other file.
- Production code uses Google Sheets/Apps Script services only:
  `SpreadsheetApp`, `Utilities`, `Charts`, `LockService`, `Session`. No external
  network calls or third-party runtime dependencies. Test-only npm packages are
  fine and must never be pushed to Apps Script.
- Manifest scopes are intentionally minimal (`spreadsheets.currentonly`,
  `script.container.ui`). **Do not add OAuth scopes** without an explicit
  request.
- `appsscript.json` uses `"runtimeVersion": "V8"` and timezone
  `America/Toronto`; script dates are normally derived from the spreadsheet's
  timezone.
- Dev tooling requires Node 22+; CI runs the suite on Node 22 and 24. Production
  code remains plain Apps Script.

### Verification

Run the automated test suite first:

```bash
npm ci
npm test
```

Then manually exercise the script in a Google Sheet (or via `clasp push`):

1. Run `initializeSetupOnly` / **Three Oceans → Initialize / Verify Setup Tab**.
2. Run `rebuildAllSheets` / **Three Oceans → Rebuild All Sheets & Charts**.
3. Edit each `Setup` block (accounts, center settings/lump sums/drawdown,
   debts/settings, pensions) and confirm `onEdit` rebuilds only the affected
   sheets and that the active cell/viewport is preserved.
4. Confirm tab order and that no legacy `* Chart` tabs remain.
5. Check that charts render and that formulas/values contain no `NaN`,
   `undefined`, or `Infinity`.

## Testing

The suite runs the real `.gs` files in a Node `vm` context with mocked Apps
Script globals. Four layers are implemented, and all run through `npm test`:

- **Characterization** (`test/characterization`) — normalized output against
  reviewed JSON goldens.
- **Specification** (`test/specification`) — hand-calculated correctness for
  tax, LIF/CRA minimums, parsers, drawdown boundaries, DB indexing, and debt
  limits.
- **Contract** (`test/contract`) — `onEdit` scoping, row readiness, tab order,
  viewport preservation, formatting, module activation, and idempotent rebuilds.
- **Property** (`test/property`) — `fast-check` invariants for tax, projection,
  debt, drawdown, and rollover.

Repository-integrity tests in `test/repo` validate version consistency and the
Apps Script manifest as part of `npm test`.

`test/gas/SelfTests.gs` is a manual in-Spreadsheet smoke harness. Its logic has a
local dry-run test in `test/gas/self-tests.test.js`; the real run still requires
a dedicated test spreadsheet with the real Spreadsheet service and charts. The
harness is not part of the release artifact. See `doc/TESTING.md`. The proposed
CI-driven release gate is documented in `doc/REMOTE_SMOKE.md`.

Harness and fixtures:

- `test/harness/load-gas.js` — concatenates `src/*.gs` in deployment order
  (`Main.gs` first) and exports top-level constants.
- `test/harness/fake-sheets.js` — in-memory `SpreadsheetApp`, sheets, ranges,
  validations, and chart metadata.
- `test/harness/time.js` — fixed clock and `America/Toronto` date helpers.
- `test/fixtures/scenarios/*.json` — synthetic snapshot scenarios.
- `test/golden/` — committed expected output.
- `test/specification/` — hand-calculated correctness tests for tax
  boundaries, LIF/CRA minimums and jurisdiction resolution, parser fallbacks,
  projection/drawdown edge cases, DB indexing, and debt limits.
- `test/contract/` — orchestration and generated-tab lifecycle tests.
- `test/property/` — `fast-check` invariants for tax, projection, debt,
  drawdown, and rollover.

Characterization tests prove stability; specification tests prove correctness;
contract tests prove workbook behavior (`onEdit` scoping, row readiness, tab
order, viewport, formatting, and idempotent rebuilds); property tests prove
invariants across generated inputs.

Commands:

```bash
npm test                      # run the suite
npm run test:watch            # watch mode
npm run test:characterization # run only characterization tests
npm run test:specification    # run only specification tests
npm run test:contract         # run only contract tests
npm run test:property         # run only property tests
npm run test:update-goldens   # regenerate goldens, then review the diff
```

Property runs use a fixed seed (`20261130`) for reproducibility. Use
`PROPERTY_SEED` and `PROPERTY_RUNS` locally to explore more cases. Failing runs
print the seed and shrunk counterexample.

Golden rules:

- Characterization tests prove stability, not correctness. Hand-check new or
  changed values against the tax tables or an independent calculation.
- Never bless a golden blindly. If the output is wrong, fix the code.
- Keep scenario fixtures synthetic; no real personal financial data.
- Prefer engine entry points for characterization tests; specification and
  contract tests may target internal helpers when that is the unit under test.
  This keeps the suite resilient to future file moves.
- Property tests should express invariants, not duplicate policy values.
- `test/` must stay out of `clasp push` (see `.claspignore`).

## Repository layout

```
three-oceans/
├── AGENTS.md                  ← this file
├── README.md                  ← user-facing overview
├── DISCLAIMER.md              ← financial/tax disclaimer
├── LICENSE                    ← GPL-3.0
├── package.json               ← dev tooling (Vitest, fast-check)
├── package-lock.json
├── vitest.config.js
├── .npmrc                     ← reproducible npm install settings
├── .gitignore
├── .claspignore               ← keeps tests out of Apps Script pushes
├── .github/
│   ├── workflows/test.yml     ← CI full test suite (Node 22/24)
│   ├── workflows/release.yml  ← tag-triggered GitHub Release
│   ├── pull_request_template.md
│   └── ISSUE_TEMPLATE/
│       ├── bug_report.yml
│       └── config.yml
├── scripts/                   ← release validation helpers
├── doc/
│   ├── GETTING_STARTED.md     ← install + first-run auth
│   ├── USER_GUIDE.md          ← field-by-field Setup reference
│   ├── METHODOLOGY.md         ← financial math, sequencing, tax rules
│   ├── TESTING.md             ← test strategy, commands, golden workflow
│   ├── RELEASING.md           ← versioning, tagging, artifact, release runbook
│   └── GITHUB_SETTINGS.md     ← rulesets, required checks, merge policy
├── test/
│   ├── harness/               ← VM loader, fake Sheets, fixed clock, goldens
│   ├── fixtures/scenarios/    ← synthetic Setup snapshots
│   ├── golden/                ← reviewed expected outputs
│   ├── characterization/      ← characterization tests
│   ├── specification/         ← hand-calculated correctness tests
│   ├── contract/              ← orchestration and tab-lifecycle tests
│   ├── property/              ← generated-input invariant tests
│   ├── repo/                  ← version and manifest integrity tests
│   └── gas/                   ← manual in-Spreadsheet smoke harness
└── src/
    ├── appsscript.json        ← manifest (scopes + timezone + runtime)
    ├── Main.gs                ← menu, triggers, orchestration, module activation
    ├── AppConfig.gs           ← constants, 2026 tax config, input parsing
    ├── SheetSupport.gs        ← tab order, viewport, borders, column sizing
    ├── SetupSheet.gs          ← Setup formatting, self-healing, snapshot reader
    ├── ProjectionEngine.gs    ← accumulation model + Projection rendering/charts
    ├── RetirementDrawdown.gs  ← tax engine, drawdown sequencing, Drawdown charts
    └── DebtPayoff.gs          ← debt simulation/charts + rollover helpers
```

## Execution pipeline

`Main.gs` owns the entry points and orchestration:

- `onOpen()` builds the **Three Oceans** menu.
- `initializeSetupOnly()` formats/repairs `Setup` and enforces tab order.
- `rebuildAllSheets()` is the full pipeline.
- `onEdit(e)` reactively formats the edited section and rebuilds only what is
  needed.

Full rebuild flow (`rebuildAllSheets`):

```
ensureSetupSheet_(ss)                 // format Setup exactly once
→ readSetupSnapshot_(setupSheet)      // read-only in-memory snapshot
→ syncGeneratedTabs_(ss, activeModulesForSnapshot_(snapshot)) // remove inactive tabs
→ computeDebtModel(snapshot, ss)      // debt simulation + rollover allocation
→ buildDebtPayoffSheet(...)           // Debt Payoff + Debt Charts
→ buildProjectionSheet(...)           // Projection + chart data; returns model
→ buildDrawdownSheet(...)             // uses in-memory projection; Drawdown + charts
→ enforceSheetOrder_(ss)              // single tab reorder; removes legacy chart tabs
→ SpreadsheetApp.flush()              // single flush
```

Reactive flow (`onEdit`) calls `rebuildOrchestrated_(ss, snapshot, options)`
with `{ debt, projection, drawdown }` flags. Edits to accounts or debts rebuild
everything; center-column projection edits rebuild projection + drawdown;
drawdown-settings edits rebuild drawdown only; pension edits rebuild drawdown
only. Clearing the last account, debt, or pension row is a valid edit because
the row-readiness guards accept empty rows, so tab synchronization removes the
now-inactive generated tabs.

### Builder tiering rules — important

Each builder (`buildProjectionSheet`, `buildDrawdownSheet`,
`buildDebtPayoffSheet`) accepts an `inner` options object that suppresses
chained side effects:

```js
const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
```

When adding a builder or side effect:

- Do **not** call `ensureSetupSheet_`, `enforceSheetOrder_`,
  `SpreadsheetApp.flush()`, or restore the viewport inside a builder when the
  orchestration context already owns that responsibility.
- Acquire `LockService.getScriptLock()` around write/rebuild flows.
- Capture and restore the user's viewport (`captureViewport_` /
  `restoreViewport_`) around multi-sheet operations so the active tab/cell is
  not hijacked.
- Prefer passing the in-memory `projection` / `debtModel` between stages.
  **Do not read generated sheets back** to recover model values (see the
  "in-memory" commits in `git log`).

### Generated tab lifecycle

Generated tabs are data-driven, not permanent:

- `activeModulesForSnapshot_(snapshot)` activates `debt` when debts exist,
  `projection` when any investment account exists, and `drawdown` when a
  retirement account or DB pension exists.
- `syncGeneratedTabs_(ss, modules)` deletes inactive generated tabs and their
  chart tabs. It never deletes `Setup`, user-created sheets, or active modules.
- `buildDebtPayoffSheet` returns without creating a tab when there are no
  debts. Projection and Drawdown already return without rendering when empty.
- `restoreViewport_` falls back to `Setup` if the previously active generated
  tab was deleted.
- Call tab synchronization only from orchestration (`rebuildAllSheets`,
  `rebuildOrchestrated_`), not from individual builders.
- Contract coverage lives in `test/contract/`.

## `Setup` tab schema

`Setup` is the single source of truth. Layout is defined and self-healed by
`SetupSheet.gs`; the canonical order is in `TAB_ORDER` (`SheetSupport.gs`).

| Columns | Section | Key columns |
| :--- | :--- | :--- |
| `A:E` | Investment accounts (unlimited rows) | name, vehicle, starting balance, monthly contribution, annual return |
| `F` | spacer | — |
| `G:I` | Projection settings (`G1:H3`), account lump sums, drawdown settings | `H2` projection length, `H3` unit, lump-sum date/amount/account, 14 drawdown fields in `H` |
| `J` | spacer | — |
| `K:N` | Debts (unlimited rows) + debt settings + debt lump sums | name/balance/minimum/APR; strategy, monthly top-up, rollover toggle/account/vehicle; lump date/amount/target |
| `O` | spacer | — |
| `P:T` | Defined Benefit pensions (unlimited, blank by default) | name, start age, annual benefit, bridge-to-65, `% of CPI` indexing |

Row labels and header text are load-bearing. `readSetupSnapshot_` locates
dynamic sections by scanning for labels such as `"Lump Sum Date"`,
`"Drawdown Settings"`, `"Debt Settings"`. If you rename a header, update both
the writer (`format*` functions) and the reader. Existing workbooks are
migrated in place; never assume a clean sheet.

`readSetupSnapshot_` returns:

```js
{
  cfg: { projLength, projUnit, projMonths, provinceCode, provinceName,
         lifJurisdiction, birthDate, birthYear, birthMonth, birthDay,
         startAge, endAge, rrspConversionAge, liraConversionAge,
         liraUnlockPercent, desiredAfterTaxIncome,
         cppBase65, cppStartAge, oasBase65, oasStartAge, inflationRate },
  accounts: [{ name, vehicle, startBal, monthlyContrib, annualReturn, sourceRow }],
  lumpEvents: [{ ymStr, amount, accountName }],
  centerLayout,
  dbPensions: [{ name, startAge, annualBenefit, bridgeTo65, indexingShare }],
  rawLoans: [{ name, balance, minPayment, rate }],
  strategy, monthlyTopUp, rolloverEnabled, rolloverAccount, rolloverVehicle,
  lumpSumSchedule
}
```

Keep this shape stable; `ProjectionEngine`, `RetirementDrawdown`, and
`DebtPayoff` all consume it.

## File responsibilities

### `Main.gs`

- Menu, triggers, and orchestration: `onOpen`, `onEdit`, `rebuildAllSheets`,
  `rebuildOrchestrated_`, and `initializeSetupOnly`.
- `activeModulesForSnapshot_`: decides which generated tabs should exist.
- Owns viewport capture/restore and the single tab-sync/reorder/flush pass.

### `AppConfig.gs`

- Tax and jurisdiction constants: `PROVINCE_CODES`,
  `LIF_JURISDICTION_OPTIONS`, `TAX_CONFIG_2026`.
- `TAX_CONFIG_2026`: federal + all 13 provincial/territorial brackets, BPAs,
  credit rates, Ontario surtax/health premium flags, Quebec federal abatement.
  Tax constants are **data**, not scattered magic numbers; put new 2026 rules
  here.
- Shared input parsing: `makeSheetDate_` (strict timezone-safe date
  construction), `parseLocalBirthDate_`, `parseLumpSumYearMonth_`,
  `parsePercentInput_`, `parseCurrencyInput_`.

### `SheetSupport.gs`

- Global tab constants: `TAB_ORDER`, `LEGACY_CHART_TABS`, `MODULE_TABS`.
- Generated-tab cleanup: `syncGeneratedTabs_`; viewport restore falls back to
  `Setup` when the active tab was deleted.
- Workbook layout helpers: `captureViewport_`, `restoreViewport_`,
  `enforceSheetOrder_`, `resizeSetupColumns_`, `applySettingsBoxBorders_`,
  `applyTableGroupBorders_`.

### `SetupSheet.gs`

- `ensureSetupSheet_`: creates/repairs the whole `Setup` layout and formatting;
  performs legacy-column migration.
- `formatCenterSettingsAndLumps_`: compatibility wrapper; its
  `readCenterSettingsAndLumps_` step parses existing projection, lump-sum, and
  drawdown state, and `renderCenterSettingsAndLumps_` writes and formats it.
- `formatDebtsSection_`: compatibility wrapper; `readDebtsSection_` parses
  existing debt, settings, and lump-sum state, and `renderDebtsSection_` writes
  and formats it.
- Other `format*` functions: accounts, pensions.
- Row-readiness guards (`isAccountRowReady_`, `isDebtRowReady_`, etc.) prevent
  rebuilding on partially typed rows.
- `parseSetupConfig_`: single parser for projection and drawdown settings,
  shared by `readSetupSnapshot_` and `readSetupConfig_`.
- `readSetupSnapshot_` and typed readers (`readSetupConfig_`,
  `readAccountsAndLumpSums_`, `readDefinedBenefitPensions_`).
- Setup layout and formatting only; debt simulation, rollover allocation, and
  model-time helpers live in their owning modules.

### `ProjectionEngine.gs`

- `buildProjectionData`: pure in-memory month-by-month accumulation model
  (monthly rate = `(1 + annual)^(1/12) - 1`; cash flows applied at month start;
  balances floored at zero).
- `renderProjectionSheet`: writes the `Projection` grid and creates the two
  charts on `Projection Charts`.
- `buildProjectionSheet`: orchestration wrapper preserving the tier flags.
- `assignProjectionLayout_`: shared projection/drawdown column layout.

### `RetirementDrawdown.gs`

- Tax primitives: `applyBrackets_`, `calculateOntarioHealthPremium_`,
  `computeCanadianTaxAndClawback_`, `getLifMaxRateByJurisdiction_`,
  `solveGrossNeededForNet_` (binary search for gross-up).
- Shared drawdown timing/inflation helpers: `firstDrawdownYear_`,
  `inflationFactorForYear_`, `getCraMinimumRate_`.
- `buildDrawdownData`: pure year-by-year model (fixed income → mandatory
  minimums → LIF/RRIF to clawback threshold → TFSA → registered overflow) that
  returns the grid, headers, layout, and chart-series values.
- `renderDrawdownSheet`: writes and formats the `Drawdown` grid and creates
  `Drawdown Charts`.
- `buildDrawdownSheet`: orchestration wrapper preserving the tier flags.
- `accountTaxCategory_` infers the tax category from the account **name or
  vehicle** containing `RRSP`, `RRIF`, `LIRA`, `LIF`, or `TFSA`. Only those
  retirement account types and DB pensions enter drawdown; accounts without a
  recognized keyword remain projection-only. Reuse this helper rather than
  re-implementing the keyword match.

### `DebtPayoff.gs`

- `simulateDebtPayoff_`: monthly avalanche/snowball simulation, lump sums,
  surplus cascade, minimums-only baseline, interest/months saved. The monthly
  loop snapshots each loan's total obligation before cascading surplus; do not
  recompute it from the post-settlement balance or interest is double-counted.
- `computeDebtModel`: single source of the debt model used by all builders.
- Rollover helpers: `getDebtRolloverByYm_`, `allocateDebtRollover_`,
  `evaluateRolloverMatch_`, `sampleRollover_`.
- `buildDebtPayoffSheet` / `buildDebtCharts_`: rendering and charts.

## Coding conventions

- **Style:** two-space indentation; semicolons; `const`/`let` (avoid `var`);
  `function` declarations for named/global functions; arrow functions for
  local callbacks and array methods.
- **Naming:** `camelCase`; private/internal helpers end with a trailing
  underscore (e.g. `readSetupSnapshot_`, `applyBrackets_`). Public entry points
  exposed to menus/triggers have no trailing underscore.
- **No modules:** do not introduce `import`/`export`, `require`, or class-based
  service layers. Follow the existing direct-function style.
- **Sections:** re-use existing helpers instead of duplicating parsing,
  border, column-width, or viewport logic.
- **Formatting:** preserve the visual system — pale yellow bold labels, white
  editable values, light red mismatch warnings, thick `#455A64` table borders,
  and existing chart palettes.
- **Preserve user data:** `Setup` is user-owned. Formatting/migration code may
  add/repair rows and labels but must not silently overwrite valid inputs.
- **Performance:** Apps Script has a ~6-minute execution limit and per-call
  quotas. Batch reads/writes with `getValues`/`setValues`; avoid per-row or
  per-cell service calls in loops; keep the single-flush/single-reorder
  orchestration intact.
- **File headers:** every `.gs` file begins with the project/version/license
  block. Copy it when creating a new file, or update every existing header when
  bumping the version.

## Change checklist

When making a change:

1. Identify whether it touches the `Setup` reader/writer contract. If so,
   update `readSetupSnapshot_`, the corresponding `format*` writer, and the
   docs together.
2. Keep model math inside `build*Data`/`simulate*`/`compute*` functions and
   rendering inside `render*`/`build*Sheet`/`build*Charts` functions. Avoid
   mixing spreadsheet I/O into pure model code.
3. Confirm the `inner` skip flags still prevent duplicate ensure/order/flush.
4. Update user-facing documentation for any changed field, rule, or output:
   `README.md`, `doc/USER_GUIDE.md`, `doc/METHODOLOGY.md` as applicable.
5. If the change affects whether a module has data, update
   `activeModulesForSnapshot_` and `test/contract/module-activation.test.js`.
6. If behavior changes for an existing workbook, add migration logic or make
   the change backward-compatible. Never require users to start from a blank
   sheet.
7. For a release, follow `doc/RELEASING.md`. It lists every version location
   and the tag/validation steps; run `npm run validate:release` before tagging.
8. Run `npm test`. If behavior intentionally changed, regenerate goldens with
   `npm run test:update-goldens` and review every diff before committing.
9. For engine-math changes, run the property suite with an alternate
   `PROPERTY_SEED` to explore more cases.
10. Manually verify the affected tabs and charts in a real Google Sheet.
11. Write a structured commit message using the format in Git conventions
    below.

## Gotchas

- `Utilities.parseDate` is strict: it rejects out-of-range month/day values. Use
  `makeSheetDate_`, which normalizes overflow (e.g. `2025-13-01`) before
  parsing.
- Dates must be timezone-consistent. Use the spreadsheet timezone from
  `SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone()`, not the
  browser timezone.
- Percent inputs may arrive as `0.07`, `7`, or `"7%"`. Use
  `parsePercentInput_` / `parseCurrencyInput_` rather than `Number()` directly.
- `getValues()` returns mixed types (numbers, strings, `Date`, blank). String
  comparisons should `.trim()` and often lowercase first.
- Empty/partial rows are common. Rebuilds are gated on row-readiness guards;
  do not remove those guards.
- Charts are recreated by clearing the chart sheet. Any new chart must be added
  to the correct `* Charts` tab and counted by `enforceSheetOrder_`'s
  `TAB_ORDER`.
- `SpreadsheetApp.getActiveSpreadsheet()` is used throughout; scripts are
  container-bound, so do not convert them to standalone or add `openById`
  unless explicitly requested.
- `src/appsscript.json` is a strict Apps Script manifest. Do not add custom
  metadata fields such as `_meta`; Google rejects unknown top-level keys. Keep
  version/license metadata in the `.gs` headers, `package.json`, and docs.
- The `LEGACY_CHART_TABS` cleanup deletes old singular chart tabs; preserve that
  migration path.
- In `simulateDebtPayoff_`, monthly total owed is snapshotted before surplus
  cascades to other loans. Recomputing `d[c] + interest` after a settlement
  double-counts interest when one loan's overage pays another loan in the same
  month.
- Dev tooling requires Node 22+. Node 20 may still run Vitest locally but emits
  `EBADENGINE` and is not a supported development environment.
- Property failures print a seed and shrunk counterexample. Reproduce with
  `PROPERTY_SEED=<seed> npm run test:property` before changing an invariant.

## Releases

Releases are tag-triggered and documented in full in `doc/RELEASING.md`.

- A release-prep commit bumps every version reference and merges to `main`.
  Use `npm run release:bump -- X.Y.Z` rather than hand-editing version files.
- Pushing a tag such as `v1.2.3` runs `.github/workflows/release.yml`.
- The workflow runs the full suite, validates versions/manifest/tag, builds a
  zip containing `src/` plus documentation, `LICENSE`, and `DISCLAIMER.md`,
  and creates the GitHub Release.
- Tests and tooling are excluded from the artifact.
- CI does not deploy to Apps Script and holds no Google credentials.
- `scripts/release-validation.js` is shared by the integrity tests and the
  release validator.
- Branch/tag rulesets and required checks are documented in
  `doc/GITHUB_SETTINGS.md`; the required aggregate check is `CI gate`.

## Git conventions

Newer commits use Conventional Commit-style subjects with a structured body.
The older `Tier N Step X` labels are historical and are not the current format.

### Subject

Use `type: imperative summary`, for example:

- `feat: activate generated tabs only for modules with data`
- `fix: avoid double-counting interest on cascaded debt overpayments`
- `test: complete Phase 2 with property-based invariants`
- `ci: require Node 22+ and update Actions to Node 24-compatible majors`

Common types are `feat`, `fix`, `test`, `docs`, `ci`, `refactor`, and `chore`.
Keep the subject around 72 characters, omit the trailing period, and describe
the outcome rather than listing files.

### Body

Leave a blank line after the subject. Use short plain-text section headings as
needed, such as `Motivation`, `Changes`, `Tests`, `Golden updates`,
`Documentation`, `Verification`, and `Follow-ups`.

A useful body explains:

- why the change is needed and what behavior changes;
- the important files, functions, and tests involved;
- any intentional golden-output changes and why they are correct;
- whether production code changed;
- the exact verification performed, including Node versions;
- remaining limitations or follow-up work.

Keep each commit focused on one coherent behavior change or phase increment.
Split a production bug fix from later test/tooling work when each can stand on
its own; the fix commit should include its regression test and any intentional
golden updates. Do not add co-author trailers unless explicitly requested.
