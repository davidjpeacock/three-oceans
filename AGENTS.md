# AGENTS.md — Three Oceans

Guidance for agents working in this repository. Read this before changing code.

## What this project is

**Three Oceans** is a static, client-side Canadian retirement and debt-payoff
modeller. It is a Vite + React + TypeScript application with no backend, no
server-side calculation, no accounts, and no uploads. All financial modelling
runs in the browser.

The Google Sheets / Apps Script implementation ended at `v0.8.2`. The
`sheets-final` tag is a temporary provenance reference through Phase 7; Phase 8
removes it with the other legacy tags. Do not reintroduce `.gs` files, a
`legacy/` directory, clasp configuration, or a Sheets compatibility path.

> **PIVOT ONLY.** This repository is a carry-forward of the existing
> Sheets-era financial functionality, not a redesign and not a
> feature-development project. Do not add, remove, or alter financial
> behaviour. The proof suite is the correctness gate; the frozen corpus is the
> regression bridge through Phase 7. The only permitted deltas are those
> recorded in `corpus/known-deviations.json` and the modelling decisions in the
> agreed pivot plan.

- License: **GPL-3.0-only**. `LICENSE` carries the full license text, `NOTICE`
  carries ownership, and `THIRD_PARTY_NOTICES.md` carries dependency and font
  notices. Do not add a duplicate `COPYING` file.
- Version: **`0.9.0`** is the approved web release. Tag `v0.9.0` in Phase 7 and
  retain it. The unapproved `1.0.0` placeholders are retired in Phase 5; do not
  reintroduce them.
- Hosting: **`https://threeoceans.ca/`**; `www.threeoceans.ca` redirects to the
  apex. The repository stays private through Phase 6 and becomes public at the
  Phase 7 release. The footer already links to the GitHub repository, so the
  site must not be deployed until that release makes the repository public.
- Educational/personal modelling only — never present outputs as financial,
  tax, or legal advice.

## Current phase

Phases 0–6 are complete. Phase 7 is next: CI, custom domain, release, and
launch. Phase 8 removes the corpus, parity harness, and legacy tags. Issue #23
(French `fr-CA`) stays on the post-pivot backlog and is not part of Phases 5–8.

The repository now contains:

- a pure TypeScript model;
- the frozen v0.8.2 parity corpus, retained through Phase 7;
- specification, property, proof, parity, unit, component, and e2e tests;
- independent tax, LIF/CRA, debt, rollover, projection, and drawdown references;
- a proof suite that runs without the corpus (`npm run test:proof`);
- the unified results view: summary cards, overview chart, desktop tables,
  mobile cards, detail charts, debt panel, assumptions stamp, and print grid;
- the Phase 3 form, sample gallery, autosave, and canonical JSON file workflow;
- default sample results with header sample switching and browser-history views;
- a debt-only sample with debt-focused summary and payoff surfaces;
- frozen table headers/first columns and accessible chart-expansion dialogs;
- the Phase 5 legal foundation: the full GPL-3.0-only `LICENSE`, `NOTICE`,
  `THIRD_PARTY_NOTICES.md`, `npm run verify:licenses`, one shared `SiteFooter`,
  generated legal pages, canonical copies in `dist/`, and a GitHub source link;
- the Phase 6 print report, Letter/A4 page-break rules, print column priorities,
  axe coverage, keyboard paths, and contrast/focus fixes;
- the self-hosted Mulish typeface under the SIL Open Font License.

The remaining pivot phases execute in this order: **7 → 8**. Phase 5 closed #17
and #24; Phase 6 closed the print report and accessibility pass; Phase 7
publishes `v0.9.0` at `https://threeoceans.ca/`; Phase 8 removes the parity
corpus and the legacy tags, retaining `v0.9.0`.

## Architecture and dependency rule

```
src/
  model/        # pure engine: no DOM, IO, storage, or clock
  schema/       # Zod scenario, defaults, migrate(), tax-config re-export
  io/           # JSON import/export, localStorage draft envelope
  ui/           # shell, form, gallery, results, timeline, charts
  assets/       # self-hosted fonts and their OFL licenses
  fonts.css     # @font-face for the self-hosted typeface
test/
  specification # hand-calculated financial correctness
  property      # generated-input invariants (fast-check)
  parity        # frozen corpus comparison, removed in Phase 8
  unit          # engine and component units
  e2e           # Playwright against the built site
scripts/        # license allowlist and legal page generation (Node)
corpus/         # parity bridge through Phase 7, removed in Phase 8
LICENSE         # full GPL-3.0-only text
NOTICE          # project ownership and license identifier
THIRD_PARTY_NOTICES.md  # dependency and font notices
```

Phase 5 added the shared `SiteFooter`, the generated legal pages, and the legal
artifact copy/verification scripts. Keep legal content canonical at the
repository root; do not duplicate license text in multiple source files. The
footer's GitHub source link means the site must not be deployed before Phase 7
makes the repository public.

**Hard rule:** `src/model/` must not import from `ui/`, `io/`, or `schema/`
except type-only imports. It must not read the DOM, storage, or the wall clock.
This is enforced by ESLint and by the time-determinism test.

`schema/` may import model code. `ui/` and `io/` may import anything.

## Model rules that must not regress

- **Today is a parameter.** `buildProjection`, `buildDrawdown`, `buildDebtModel`,
  and timeline/drawdown entry points take `today` explicitly. There is no
  `new Date()` or `Date.now()` in `src/model/`.
- **Dates are strings.** Use `YYYY-MM` for months and `YYYY-MM-DD` for dates.
  Use `model/dates.ts` and `model/parse.ts`; do not use timezone-dependent
  `Date` parsing.
- **Account type is legal fact.** `type` is one of `RRSP`, `RRIF`, `LIRA`,
  `LIF`, `TFSA`, `Non-Registered`. Never infer it from a name or vehicle.
- **Drawdown membership is derived once.** Use `entersDrawdown()`. TFSA has a
  `retirement` intent flag (default true); Non-Registered is projection-only in
  v1.
- **No silent defaults.** Missing birthdate, province, income, or invalid
  conversion settings must fail validation. Do not fabricate a birthdate.
- **Tax data lives in one place.** `src/model/tax-config.ts` owns
  `TAX_CONFIG_2026`, the OAS clawback parameters, the CRA minimum table, and
  LIRA unlock caps. Put new tax-year rules there, not in scattered constants.
- **Do not reintroduce grid coupling.** Projection exposes balances by account
  id and `openingBalances`; drawdown consumes those directly. Column positions
  belong only in the registry/UI.
- **Debt rollover is strict.** An explicit rollover target that matches no
  account allocates nothing. `Proportional` / `Any` is the explicit “no target”
  choice that spreads funds.

## The frozen parity corpus

`corpus/` is the numeric contract captured from v0.8.2. It is retained through
Phase 7 as the regression bridge and removed in Phase 8, now that the
mathematical proof suite stands on its own.

- Run it with `npm test` or `npm run test:parity` through Phase 7.
- A mismatch is a stop condition. Fix the engine, not the corpus.
- Never regenerate or re-bless existing values.
- Genuine old bugs and deliberate changes go in `corpus/known-deviations.json`.
  Cases that cannot be compared because of a recorded extractor artifact go in
  `parityExclusions`; their inputs and outputs stay untouched.
- The extractor and old `.gs` sources are gone. Provenance is repository history
  and the committed corpus. Before Phase 8 deletes the `sheets-final` tag, record
  its commit SHA; the tag is not a permanent reference.
- Phase 4 replaced corpus-as-oracle with mathematical tests. Phase 8 deletes the
  corpus, the parity harness, and every corpus reference; the proof suite is
  independent and green without it. Phase 8 removes the legacy tags but retains
  `v0.9.0`.

## Testing

```bash
npm ci
npm run typecheck
npm run lint
npm test                 # unit + component + specification + property + proof + parity
npm run test:unit
npm run test:specification
npm run test:property
npm run test:proof
npm run test:parity
npm run build
npm run test:e2e         # Playwright; install browsers first
npm run verify:licenses  # Phase 5 dependency-license allowlist
npm run verify:legacy    # Phase 7 legacy and .gs verification
```

CI runs the full suite on Node 22 and 24, and repeats it under
`TZ=America/Toronto` (default), `TZ=UTC`, and `TZ=Asia/Tokyo`. Phase 6 added the
print and accessibility e2e coverage locally; Phase 7 adds the
`End-to-end (built site)` CI job and the license/artifact/legacy checks.

Property tests are deterministic with seed `20261130`. Use `PROPERTY_SEED` and
`PROPERTY_RUNS` locally to explore more cases; record the seed and shrunk
counterexample when a run fails.

Testing layers:

- **Specification** proves hand-calculated financial correctness.
- **Property** proves invariants over generated inputs.
- **Proof** derives every financial rule from the documented rule itself:
  closed forms, finite domains, independent references, invariants, and
  negative controls. See `test/proof/README.md`.
- **Parity** proves numeric equivalence with the frozen v0.8.2 corpus.
- **Unit** covers small contracts and component behavior.
- **E2E** covers the built site, gallery and sample navigation, form validation,
  round-trip export/import, mobile cards, frozen table scrolling, and chart
  dialog behaviour. Phase 5 added footer/legal-page and
  no-third-party-request coverage; Phase 6 added axe, keyboard, screen chart
  layout, mobile print fill, and Letter/A4 print coverage. The PDF check is a
  smoke test only; do not add manual PDF rendering.

Never weaken an invariant to make a test pass. If a policy intentionally
changes, record it with a regression test and update the relevant doc.

## Engineering conventions

- TypeScript strict mode; no `any` unless a boundary genuinely requires it.
- Two-space indentation; semicolons; `const`/`let`; arrow callbacks.
- Model functions are pure and side-effect free. Rendering and IO stay outside
  `src/model/`.
- Use stable ids for accounts, loans, pensions, and events. Never use names as
  identity.
- Prefer `Record<string, OutputValue>` rows keyed by stable column ids; the
  column registry is the single source for labels, formats, sections, mobile
  priority, and chart type.
- CSS modules. No CDN, external font requests, analytics, or third-party
  network requests. Self-hosted open-source fonts are allowed. No router or
  state-management library in v1.
- **Typography:** the app uses the self-hosted Mulish variable WOFF2. Keep the
  OFL license with the font and do not introduce external font requests.
- **Tables:** the timeline table uses a sticky `<thead>` and sticky first
  column. Keep the header in a higher stacking context than body cells so rows
  cannot paint over it.
- **Charts:** every visual chart goes through `ChartFrame` and `ChartCanvas` so
  it keeps its card height, expands into the dialog, and retains its accessible
  data-table fallback. The visual canvas stays `aria-hidden`, so the Recharts
  accessibility layer is disabled; the data table is the accessible view.
  Full-width charts may pass a `printWidth` to `ChartCanvas`; the screen chart
  stays responsive and a fixed-size print copy fills the paper card.
- **Print:** the **Print report** action opens the browser print dialog through
  `printReport()`; the app does not generate a report file. Print the masthead,
  summary, assumptions, charts, debt panel, print grid, footer legal line,
  disclaimer, and source URL. Hide screen chrome, expand controls, chart data
  disclosures, and screen tables. The overview and income charts are full-width
  panels on screen and paper; the tax, composition, and debt charts are two-up,
  stacking on narrow screens. Full-width print charts use the optional
  `ChartCanvas` print width because the print/PDF pass does not reliably
  remeasure Recharts from a phone or desktop viewport. Use
  `@page { size: auto; margin: 12mm; }`, repeat table headers, avoid splitting
  chart/summary cards and the assumptions stamp, and keep printed text at
  roughly 7pt or larger. Keep the Letter/A4 PDF smoke test; do not add manual
  PDF rendering or PDF image inspection.
- **Print columns:** the registry’s optional `print` priority drops component
  columns in favour of their totals. Keep total columns on paper; do not hide
  data to fit or shrink below the stated floor. If totals cannot fit, split the
  print grid into grouped tables rather than dropping a total.
- **Accessibility:** axe covers the form, results view, gallery, chart tables,
  and expanded dialog. Keep skip targets focusable, required fields announced,
  hints linked with `aria-describedby`, and dialog names/descriptions stable
  while the dialog is closed. Fix violations; do not disable axe rules.
- **Legal surfaces:** use one `SiteFooter` rendered from `AppShell`; resolve
  in-site links from `import.meta.env.BASE_URL`; keep the full canonical
  `LICENSE`, `NOTICE`, `DISCLAIMER.md`, and `THIRD_PARTY_NOTICES.md` in the
  artifact. The footer's **Source code** link points at the GitHub repository,
  so do not deploy the site before Phase 7 makes that repository public.
- **Hosting:** canonical URL is `https://threeoceans.ca/`, with `www` redirecting
  to the apex. Phase 7 sets `base: "/"`, adds `CNAME`, and updates the Playwright
  base URL; do not hard-code the old `/three-oceans/` path in new links.
- Money is represented as JS numbers; the corpus fixes the expected precision.
  Do not introduce a second money representation without a corpus plan.
- Preserve `LICENSE`, `NOTICE`, `DISCLAIMER.md`, `THIRD_PARTY_NOTICES.md`, and
  the GPL headers.

## Git workflow

- Start every change on a short-lived branch from `main`.
- Stack focused commits as the work progresses; do not wait until the end to
  commit.
- Open a pull request when the branch is ready, and let CI pass.
- Never merge a pull request. The maintainer reviews and merges.
- Never push directly to `main`, including for documentation or one-line fixes.

## Commit conventions

- Use the subject form `type: imperative summary`.
- Write the subject in the **imperative mood**, not future tense and not past
  tense:
  - `feat: add the unified timeline view`
  - `fix: preserve the selected account on import`
  - `refactor: remove the legacy parity extractor`
  - `test: cover the mobile card layout`
  - **Not** `feat: will add ...` and **not** `feat: added ...`.
- Do **not** use `chore` as a prefix. Choose the meaningful type: `feat`,
  `fix`, `refactor`, `test`, `docs`, `ci`, `perf`, or `build`.
- Keep the subject around 72 characters, omit the trailing period, and describe
  the outcome rather than listing files.
- Leave a blank line after the subject. Use short plain-text headings such as
  `Motivation`, `Changes`, `Tests`, `Verification`, and `Follow-ups`.
- Keep each commit focused on one coherent behaviour change. Put a regression
  test in the same commit as the fix it covers.
- Do not add co-author trailers unless explicitly requested.

## Change checklist

1. Identify whether the change affects the scenario schema. If so, update
   `schema/scenario.ts`, defaults/migration, validation, and docs together.
2. Keep model math inside `model/` and rendering inside `ui/`.
3. Add or update specification/property tests for policy changes.
4. Run the corpus through Phase 7. A mismatch blocks the change. After Phase 8,
   the proof suite is the numeric gate.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:proof`,
   `npm run build`, and `npm run test:e2e`.
6. Run `npm run verify:licenses` when dependencies or legal files change, and
   `npm run verify:legacy` when touching release or cleanup surfaces.
7. Update `README.md`, `doc/USER_GUIDE.md`, and `doc/METHODOLOGY.md` when a
   field, rule, output, legal surface, or release step changes.
8. Keep `src/model/version.ts`, `package.json`, `package-lock.json`, and
   `DISCLAIMER.md` on `0.9.0`. Do not reintroduce `1.0.0`.
9. Do not delete tags. Phase 8 removes legacy tags only; `v0.9.0` is retained.
10. Follow the commit conventions above: imperative subject, meaningful type,
    no `chore` prefix, structured body.
11. Open a pull request; never push directly to `main`.

## Gotchas

- `import.meta.dirname` is used in tests; keep Node 20.19+ compatibility.
- Vitest runs tests under jsdom by default. Use
  `// @vitest-environment node` for filesystem/parity tests.
- Do not add `Date` usage to `src/model/`; pass `today`.
- `corpus/digests.json` is compact JSON and should not be reformatted.
- The `boundary-debt-targeted-missing` case is excluded for a documented
  extractor artifact. Do not “fix” the engine to reproduce it.
- The old Sheets tag `sheets-final` is temporary provenance, not a live branch.
  Do not resurrect it. Phase 8 records its commit SHA and deletes it with the
  legacy `v0.8.x` tags; `v0.9.0` is retained.
- The font files in `src/assets/fonts/` are self-hosted assets. Keep the
  matching license text and do not add a runtime font CDN.
- Table sticky behaviour depends on the `thead` being the sticky unit and the
  body sticky column staying below it; do not reintroduce per-row header
  `top` offsets without testing vertical scroll bleed.
- Chart expansion is a native `<dialog>`; preserve Escape/backdrop/close
  behaviour and focus restoration when changing `ChartFrame`.
- Print layout depends on the `.screen-only` / `.print-only` split. Keep the
  report’s data and break rules intact; do not hide data or shrink below 7pt to
  make it fit. The optional registry `print` priority is presentation metadata:
  keep totals and drop only component columns.
- The print/PDF pass does not reliably remeasure Recharts when the same chart
  moves from a phone or desktop viewport to paper. Full-width print charts must
  use the `ChartCanvas` `printWidth` copy; do not reintroduce `max-width`
  overrides on the Recharts wrapper or add manual PDF rendering.
- Recharts’ accessibility layer stays disabled because the visual chart is
  `aria-hidden`; the chart data table is the accessible alternative. Do not add
  a focusable surface back inside the hidden canvas.
- Do not disable axe rules to make an accessibility test pass; fix the surface
  instead. If a rule needs hiding data, stop and reduce scope explicitly.
- The footer's **Source code** link points at the GitHub repository; do not
  deploy the site while that repository is private. Do not add a duplicate
  `COPYING` file or revert to `GPL-3.0-or-later`.
- Do not reintroduce `.tab` or spreadsheet vocabulary in `src/`; the §1.5
  `\btab\b` / `\bsheet\b` checks must stay clean.
- The release version is `0.9.0`. Do not tag, deploy, or remove tags before
  Phase 7/8; the maintainer performs the release and tag cleanup.

## Phase sequence

Phase numbers follow the execution order:

3. **Phase 3 — Form and persistence (complete):** validation UX, sample gallery,
   localStorage autosave, JSON import/export.
4. **Phase 4 — Mathematical proof suite (complete):** independent references,
   closed-form identities, exhaustive finite-domain tests, timeline/registry
   coverage, and financial-rule negative controls.
5. **Phase 5 — License, legal foundation, shared footer (complete; #17, #24):**
   full GPL-3.0-only `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, license
   allowlist, one `SiteFooter`, legal pages, `dist/` legal copies, the GitHub
   source link, and the `0.9.0` version cleanup. The site is not deployed until
   Phase 7.
6. **Phase 6 — Print and accessibility (complete):** browser print dialog report
   with masthead, charts, debt panel, print grid, assumptions, and footer source
   line; white print surfaces; Letter/A4 page-break rules; print priorities that
   keep totals and drop component columns; full-width income chart on screen and
   paper with tax/composition and debt charts two-up; fixed-size print copies
   for the full-width charts so mobile print fills the card; axe coverage on the
   form, results, gallery, chart tables, and dialog; keyboard paths; contrast,
   focus, skip-target, file-input, dialog, checkbox-hint, and required-field
   fixes. The only PDF check is the Letter/A4 smoke test.
7. **Phase 7 — CI, custom domain, release, launch:** e2e/license/artifact/legacy
   CI checks, tag-triggered Pages release, `https://threeoceans.ca/`, repo public
   at release, footer source link resolving, and tag `v0.9.0`.
8. **Phase 8 — Corpus, parity, and legacy tag cleanup:** delete `corpus/`,
   `test/parity/`, known deviations, every corpus reference, and the legacy tags
   `sheets-final`, `v0.8.0`, `v0.8.1`, and `v0.8.2`. Retain `v0.9.0`.

Issue #23 (French `fr-CA`) is post-pivot backlog and is not part of Phases 5–8.

The proof suite precedes launch because the corpus is a temporary oracle; do not
launch while correctness still rests on it. The corpus is removed last, after
the release has been verified with the bridge present. Do not reorder these
phases without an explicit decision.

When adding a UI or IO layer, keep the model purity rule intact and update this
file if the architecture changes.
