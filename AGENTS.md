# AGENTS.md — Three Oceans

Three Oceans is a static, client-side Canadian retirement and debt-payoff
modeller: Vite, React, and TypeScript, with no backend, no accounts, no uploads,
and no analytics. Every calculation runs in the browser. The repository is
licensed `GPL-3.0-only`.

Read this before changing code. It states the architecture, the invariants the
test suite defends, the rules for changing the repository, and what to do when a
change crosses them.

## 1. Architecture

```
src/
  model/    pure engine: projection, drawdown, debt, tax, timeline, columns
  schema/   Zod scenario, defaults, samples, migrate()
  io/       JSON import/export, autosave envelope, print
  ui/       shell, footer, form, gallery, results, timeline, charts
  ui/i18n/  message catalogues, locale provider, column labels, problems
test/
  specification  hand-calculated correctness
  property       generated-input invariants (fast-check)
  proof          rules derived from doc/METHODOLOGY.md
  unit           engine and component contracts
  e2e            built site in Playwright
```

**Dependency rule.** `src/model/` imports model code and type-only schema
imports. It does not import values from `ui/`, `io/`, or `schema/`, and it does
not touch the DOM, storage, or the clock. `schema/` may import model code;
`ui/` and `io/` may import anything. ESLint enforces this; do not add an
exemption.

## 2. Model invariants

These are the rules the proof and property suites exist to protect. Breaking one
is a design change, not a refactor.

- **Today is a parameter.** `buildProjection`, `buildDrawdown`, `buildDebtModel`,
  and the timeline entry points take `today`. `src/model/` contains no
  `new Date()` and no `Date.now()`.
- **Dates are strings.** `YYYY-MM` for months, `YYYY-MM-DD` for dates. Use
  `model/dates.ts` and `model/parse.ts`; never timezone-dependent `Date`
  parsing.
- **Account type is legal fact.** `type` is `RRSP`, `RRIF`, `LIRA`, `LIF`, `DC`,
  `TFSA`, `FHSA`, `RDSP`, or `Non-Registered`. Never infer it from a name or
  vehicle.
- **A DC pension is an account, not a DB pension.** It accumulates employee and
  employer contributions, then converts at drawdown start to a LIF or unlocked
  RRSP path chosen by the required `conversion` field. Its drawdown behaviour is
  selected in `buildDrawdownAccounts()`; `accountState()` stays behaviour-driven.
- **An RDSP is a legal account with after-tax basis.** The projection tracks
  after-tax contribution basis separately from grants, bonds, and growth;
  contributions stop after December of the year the owner turns 59, and
  user-asserted grants and bonds are added monthly through age 49. Drawdown
  starts LDAP withdrawals in
  the year the owner turns 60 using `1 / (max(80, age) + 3 − age)` and a 10%
  maximum, splits withdrawals pro-rata by taxable share, excludes them from the
  OAS clawback and GIS measures, and ends the account at the first death rather
  than rolling it to a survivor. Projected grants above `$70,000` or bonds above
  `$20,000` warn but do not block.
- **Disability income is explicit.** Optional CPP/QPP disability is taxable,
  indexed, stops at 65, and starts CPP/QPP retirement no earlier than 65 with a
  warning for earlier selected ages. Provincial disability support is
  user-asserted, non-taxable cash over an age range with optional indexing; it
  counts in the OAS recovery base but not taxable income or GIS. Neither rule
  tests eligibility or program formulas.
- **Membership is derived once.** `entersDrawdown()` is the only drawdown
  membership rule. TFSA carries a `retirement` intent flag; `FHSA` and
  `Non-Registered` are projection-only. An FHSA must be transferred or withdrawn
  before drawdown.
- **Home purchases are user-asserted behaviour.** HBP and FHSA eligibility,
  prior participation, and contribution room are not calculated. The engine
  computes the entered flows, the HBP schedule, shortfalls, and the FHSA deadline;
  it never implies compliance.
- **No silent defaults.** A missing birthdate, province, income, or invalid
  conversion setting is a validation error. Never fabricate a value.
- **Tax rules are data.** `model/tax-config.ts` owns `TAX_CONFIG_2026`, the OAS
  clawback parameters, the CRA minimum table, the LIRA unlock caps, `GIS_2026`,
  and `RDSP_LIMITS`. New tax-year rules go there.
- **Tax and benefit scope is deliberate.** A proposed tax or benefit rule must
  pass the scope test in `doc/METHODOLOGY.md` §7 before it enters the engine.
  Elective rules enter as explicit inputs or documented defaults, never as an
  optimiser.
- **Household shape is explicit.** The schema stores `household.persons`, and
  every account and pension has an `owner`. The engine supports one or two
  people, including staggered retirement starts; the editor starts with one and
  can add a partner. `primaryPerson()` is the single-person shortcut; household
  drawdown reads the full persons array.
- **Survivor rules are explicit.** The earlier plan end is the last full year
  together; the survivor transition starts the following January. Registered
  and TFSA balances roll over tax-free, except RDSPs which end at death; rolled
  locked accounts keep the deceased’s jurisdiction and age schedule. Survivor
  spending, CPP survivor, and DB survivor percentages are explicit inputs and
  are never optimised. The deceased’s return and financial columns are zero in
  survivor years.
- **GIS is non-taxable and income-tested.** Countable income uses the separate
  GIS measure: current-year income before OAS and GIS, including taxable income
  sources and CPP/QPP disability, excluding TFSA withdrawals, RDSP withdrawals,
  and provincial disability support. The OAS recovery base similarly excludes
  RDSP withdrawals and includes provincial support. Use the single,
  couple-both-OAS, and couple-one-OAS categories from `GIS_2026`, with one linear
  phase-out between the published maximum and cutoff. The survivor is tested as
  a single person. GIS never enters taxable income, the OAS clawback, or an
  optimiser.
- **Balances are keyed.** Projection exposes balances by account id and
  `openingBalances`; drawdown consumes those keys. Column positions belong to
  the UI registry, never to the engine.
- **The model is locale-free.** `src/model/` holds canonical periods and
  numbers, never month names, display labels, or `Intl` output. Formatted text
  is derived at the UI boundary from the active locale.
- **Rollover is strict.** An explicit target that matches no account allocates
  nothing and warns. `Proportional` / `Any` is the explicit "no target" choice.
- **Debt flows stop at payoff.** After a series' final row, payment, principal,
  and interest are zero; remaining debt is zero and cumulative interest holds
  its final total. Accelerated and minimums-only series align independently.
- **Paid-off payments are a per-loan budget decision.**
  `loan.recycleFreedPayment` decides whether a paid-off minimum stays in the
  monthly debt budget. Recycling is separate from `debts.rollover`, which sends
  the budget in effect after the final payoff to investments. An exempt loan's
  minimum leaves the budget from the month after payoff, never in the payoff
  month.
- **A loan's input mode is explicit.** `paymentMode` is `Payment` or `Term`.
  Payment mode stores `paymentAmount`; term mode stores `amortizationTerm` and
  `termUnit` and derives the per-payment amount in `model/loan.ts`. The derived
  amount is never stored. A term over 360 months or a payment that does not
  cover interest is a validation error.
- **Contribution eligibility is legal fact.** `RRSP`, `DC`, `TFSA`, `FHSA`,
  `RDSP`, and `Non-Registered` accept regular contributions. `RRIF`, `LIRA`, and
  `LIF` do not; their schema shapes omit the fields and the projection treats
  them as zero. Switching an account to an ineligible type clears the
  contribution amount and frequency.
- **Retirement allocation is a drawdown blend.** An account may carry one
  `retirementAllocation` with `share`, `annualReturn`, and an optional `vehicle`.
  Drawdown uses the share-weighted return from the account's entry year; the
  projection keeps `annualReturn`. The model tracks one balance and does not
  imply sleeve balances. Only RRSP, RRIF, LIRA, LIF, DC, and TFSA accept the
  field.
- **Cadence is explicit.** `paymentAmount` and `contributionAmount` are the
  amount of each scheduled payment; `paymentFrequency` and
  `contributionFrequency` are `Monthly`, `SemiMonthly`, `BiWeekly`, or `Weekly`.
  The engine uses the monthly equivalent from `model/payments.ts`. Monthly is
  the default and preserves existing numbers; semi-monthly is exact, and
  bi-weekly and weekly are smoothed. `salaryFrequency`, the Monthly/Annual
  income units, and `topUpFrequency` are stored inputs: the scenario keeps the
  amount the user entered, and `model/income.ts` derives annual salary, annual
  income, and the monthly-equivalent top-up live. No computed annual value is
  stored. CPP and OAS are monthly benefits, so they only offer a monthly or
  annual entry unit. RRSP contributions stop after December of the year the
  owner turns `rrspConversionAge`; other drawdown account types stop at the
  owner's plan start, and a DC pension keeps that same plan-start stop.

## 3. Schema and validation

`src/schema/scenario.ts` is the single definition of a scenario. A field change
touches the schema, defaults, `migrate()`, validation, the samples, and
`doc/USER_GUIDE.md` in one change. The schema persists inputs only; results are
always recomputed. Version rules live in `doc/RELEASING.md` and
`src/model/version.ts`; migration rules live in `src/schema/migrate.ts`.

`schemaVersion` changes only when a released format changes. While a format
change is unreleased, extend the target version in place and keep one migration
from the last released version; do not ship intermediate version numbers.

An exported file also carries `engineVersion` as provenance. It lives outside
`scenarioSchema`, is stripped before validation, and is never treated as an
input or used to change behaviour.

## 4. UI, print, and accessibility

- **Column registry is the single source.** `model/columns.ts` owns ids,
  stable group keys, formats, sections, mobile priority, and chart type;
  `ui/i18n/columns.ts` owns the label text. Desktop tables, mobile cards, and
  print all read it. Do not hand-write a column list.
- **A one-person plan is an individual.** The form and results say “You”, not
  “household”. Partner language, owner selectors, pension splitting, survivor
  settings, and per-person columns appear only after the user adds a second
  person. Do not render an empty partner slot or a dominant household framing.
- **Language is a device preference.** The shell switch persists
  `three-oceans.locale.v1`, the first visit follows `navigator.languages`, and
  the choice never enters the scenario or exported JSON. Every screen, including
  print and accessible names, resolves through the message catalogue. The
  generated legal pages stay English with a bilingual notice; see
  [doc/I18N.md](doc/I18N.md).
- **Charts go through `ChartFrame` and `ChartCanvas`.** The canvas is
  `aria-hidden`; the data table is the accessible view. Keep the Recharts
  accessibility layer off.
- **Print is a fixed contract.** Paper dimensions live in
  `ui/timeline/printChart.ts`; every chart passes a `printSize` key, never raw
  width or height. Fragmentation rules live only in `ui/print/print.css`:
  `print-keep` for atomic surfaces, `print-clone` for long bordered surfaces,
  and `print-with-next` for headings. Component styles may change print layout,
  but must not add `break-*`, `page-break-*`, or `box-decoration-break`
  declarations. `test/unit/print-contract.test.ts` enforces both rules. The grid
  keeps total columns and may drop component columns through the registry's
  optional `print` priority. Printed text stays at roughly 7pt or larger. If
  totals do not fit, split the grid into grouped tables rather than hiding
  data.
- **No network.** No CDN, analytics, external font requests, or third-party
  requests at runtime. Fonts are self-hosted.
- **CSS modules, no router, no state library.** View state lives in `App`.
- **Accessibility is a test surface.** axe covers the form, results, gallery,
  chart tables, and expanded dialog. Fix violations; never disable a rule to get
  green. Keep skip targets focusable, required fields announced, hints linked
  with `aria-describedby`, and dialog names stable while the dialog is closed.

## 5. Testing gate

`npm test` is the gate: unit, component, specification, property, and proof.
`npm run test:proof` runs the proof suite alone in its own CI job; it is the
numeric gate and derives each financial rule from `doc/METHODOLOGY.md`. Both
must pass before a change is proposed. `doc/TESTING.md` owns the CI policy: what
runs on pull requests, on `main`, and on tags.

- Never weaken an invariant, tolerance, or assertion to make a test pass.
- A changed number needs an explanation; a policy change needs a regression test
  and a `doc/METHODOLOGY.md` update in the same change.
- Property tests are deterministic (seed `20261130`). Record the seed and the
  shrunk counterexample when a run fails.
- The non-monthly fixture at `test/fixtures/non-monthly.json` is test-only. It
  feeds the print audit and end-to-end coverage; never add it to the gallery
  samples.

Full command reference: `doc/TESTING.md`.

## 6. Versioning and release

- `package.json` is the single source of truth for the version.
  `npm run version:bump -- <patch|minor|major|x.y.z>` updates the lockfile,
  `src/model/version.ts`, and `DISCLAIMER.md`; `npm run version:check` is the CI
  gate. Do not hand-edit the derived copies.
- Tags are `v`-prefixed (`v0.9.0`) and must match `package.json`. Never move or
  delete a published tag.
- The release steps and rollback are in `doc/RELEASING.md`; the full gate is in
  `doc/TESTING.md`.
- Only the maintainer authorizes and merges pull requests, changes repository
  visibility, configures Pages or DNS, and creates or deletes tags. Agents open a
  pull request only after the maintainer explicitly instructs them to.
- Agents never merge, never deploy, and never push to `main`.

## 7. Git workflow

- Start every change on a short-lived branch from `main`.
- Stack focused commits as the work progresses; do not wait until the end. Push
  the branch.
- When the change has a visible surface, run `npm run dev -- --host` and leave it
  running for the session. Report the Local and Network URLs so the maintainer
  can test from a desktop and phone. Do not add `server.host` to
  `vite.config.ts`.
- Stop after pushing. Do not open a pull request until the maintainer has
  reviewed and tested the branch locally and explicitly instructed you to open
  one. A green local test run is not approval.
- When instructed, open the pull request against `main`, let CI pass, and stop
  the dev server.
- When the maintainer confirms the merge, run `git fetch --prune`, switch to
  `main`, fast-forward, and delete the local working branch. GitHub deletes the
  remote head branch; never delete a remote branch by hand.
- Do not push directly to `main`, including for documentation or a one-line fix.
- Never force-push any branch, including a short-lived feature branch. Integrate
  `main` with a merge or open a fresh branch instead of rewriting published
  history.
- Never merge, deploy, or move a tag. Leave the merge to the maintainer.

## 8. Commit conventions

- Use `type: imperative summary`, where the type is one of `feat`, `fix`,
  `refactor`, `test`, `docs`, `ci`, `perf`, or `build`. Do not use `chore`.
  Write the imperative mood: `feat: add the sample gallery`, not `feat: will add`
  or `feat: added`.
- Keep the subject around 72 characters, omit the trailing period, and describe
  the outcome rather than listing files.
- Leave a blank line after the subject, then short plain-text headings such as
  `Motivation`, `Changes`, `Tests`, and `Verification`.
- Keep each commit on one coherent behaviour change. Put a regression test in the
  same commit as the fix it covers. Do not add co-author trailers unless
  explicitly requested.

## 9. Documentation rules

Documentation describes the current code. History belongs in git, not in the
docs. When a system is removed, remove its description rather than keeping a
retrospective.

Each topic has one home:

| Topic | Document |
| :--- | :--- |
| Commands, test layers, tolerances | `doc/TESTING.md` |
| Version, tagging, release, rollback | `doc/RELEASING.md` |
| Fields, results, print, accessibility behaviour | `doc/USER_GUIDE.md` |
| Financial rules and simplifications | `doc/METHODOLOGY.md` |
| Locale policy, messages, glossary, translation review | `doc/I18N.md` |
| Architecture, invariants, change rules | `AGENTS.md` |
| Overview, quick start, privacy | `README.md` |

Everything else links to these. When a field, rule, output, legal surface, or
release step changes, update its owning document and `README.md` if the overview
changed. Repository, Pages, and DNS settings are personal maintainer notes, not
project documentation.

## 10. Gotchas

- Vitest runs under jsdom, and `test/setup.ts` installs jsdom's `Storage` on the
  global because Node 26 shadows `localStorage` and `sessionStorage`. Filesystem
  tests need `// @vitest-environment node`.
- `import.meta.dirname` is used in tests. The Node floor is 26; `.nvmrc` and
  `engines` carry it.
- The timeline table's sticky unit is the `<thead>`; the body's first column must
  stay below it in stacking order. Test vertical scroll bleed.
- Chart expansion is a native `<dialog>`; keep Escape, backdrop close, and focus
  restoration. The dialog chart wrapper must be 100% height or Recharts
  collapses.
- Print and PDF do not reliably remeasure Recharts when the viewport changes. Use
  the fixed `printWidth` copy; do not add `max-width` overrides.
- Money is a JS number. The specification and proof suites fix the expected
  precision; do not introduce a second representation.

## 11. Change checklist

1. Does this touch `src/schema/`? Update the schema, defaults, migration,
   samples, and the user guide together.
2. Does this change a financial rule or output? Apply the tax and benefit scope
   test in `doc/METHODOLOGY.md` §7, add the regression test, and update the
   methodology.
3. Does this add a column, chart, or print surface? Route it through the registry
   and `ChartCanvas`, and add its text to both catalogues.
4. Does this add or change user-visible text? Add it to `messages.en.ts` and
   `messages.fr.ts`, and check the glossary in `doc/I18N.md`.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Run
   `npm run test:e2e` when UI or the built site changed.
6. Update the owning document, push the branch, and stop for the maintainer's
   local review. Open a pull request only after the maintainer explicitly
   instructs you to.
