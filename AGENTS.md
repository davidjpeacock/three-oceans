# AGENTS.md — Three Oceans

Guidance for agents working in this repository. Read this before changing code.

## What this project is

**Three Oceans** is a static, client-side Canadian retirement and debt-payoff
modeller. It is a Vite + React + TypeScript application with no backend, no
server-side calculation, no accounts, and no uploads. All financial modelling
runs in the browser.

> **SCOPE: carry-forward only.** This repository carries the existing financial
> functionality forward. Do not add, remove, or alter financial behaviour. The
> proof suite is the correctness gate; the frozen parity corpus is the
> release-candidate bridge until the cleanup step. The only permitted deltas are
> those recorded in `corpus/known-deviations.json` and the modelling decisions
> in the external release plan.

- License: **GPL-3.0-only**. `LICENSE` carries the full license text, `NOTICE`
  carries ownership, and `THIRD_PARTY_NOTICES.md` carries dependency and font
  notices. Do not add a duplicate `COPYING` file.
- Version: **`0.9.0`** is the approved web release. The maintainer tags
  `v0.9.0` and retains it. Do not reintroduce `1.0.0` placeholders.
- Hosting: **`https://threeoceans.ca/`**; `www.threeoceans.ca` redirects to the
  apex. The repository becomes public before the release is tagged. The footer
  links to the GitHub repository, so the site must not be deployed before that
  release makes the repository public.
- Educational/personal modelling only — never present outputs as financial,
  tax, or legal advice.

## Release state

The v0.9.0 web app is feature-complete. The remaining work is a three-step
release sequence:

1. **Release preparation and candidate verification.** Finish CI, custom-domain
   configuration, the release workflow, and the candidate gate. The corpus and
   parity suite are present and are the regression bridge for this gate.
2. **Cleanup.** Remove the corpus and parity harness, remove the remaining
   corpus references, and delete the legacy provenance tags after recording the
   base commit SHA. The release workflow becomes proof-only.
3. **Launch.** Make the repository public, configure GitHub Pages and the custom
   domain, tag `v0.9.0`, let the tag-triggered workflow deploy, and verify the
   live site.

The maintainer performs merges, repository-visibility changes, Pages/DNS
configuration, tag creation, and tag deletion. Agents never merge.

The repository contains:

- a pure TypeScript model;
- the frozen parity corpus used for release-candidate verification;
- specification, property, proof, parity, unit, component, and e2e tests;
- independent tax, LIF/CRA, debt, rollover, projection, and drawdown references;
- a proof suite that runs without the corpus (`npm run test:proof`);
- the unified results view: summary cards, overview chart, desktop tables,
  mobile cards, detail charts, debt panel, assumptions stamp, and print grid;
- the form, sample gallery, autosave, and canonical JSON file workflow;
- default sample results with header sample switching and browser-history views;
- a debt-only sample with debt-focused summary and payoff surfaces;
- frozen table headers/first columns and accessible chart-expansion dialogs;
- the legal foundation: the full GPL-3.0-only `LICENSE`, `NOTICE`,
  `THIRD_PARTY_NOTICES.md`, `npm run verify:licenses`, one shared `SiteFooter`,
  generated legal pages, canonical copies in `dist/`, and a GitHub source link;
- the print report, Letter/A4 page-break rules, print column priorities, axe
  coverage, keyboard paths, and contrast/focus fixes;
- the self-hosted Mulish typeface under the SIL Open Font License.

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
  parity        # frozen corpus comparison, removed in cleanup
  unit          # engine and component units
  e2e           # Playwright against the built site
scripts/        # license, artifact, and legacy verification; legal generation
corpus/         # release-candidate bridge, removed in cleanup
public/         # static files copied into dist/ (CNAME)
LICENSE         # full GPL-3.0-only text
NOTICE          # project ownership and license identifier
THIRD_PARTY_NOTICES.md  # dependency and font notices
```

Keep legal content canonical at the repository root; do not duplicate license
text in multiple source files. The footer's GitHub source link means the site
must not be deployed before the repository is public.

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

## The release-candidate parity corpus

`corpus/` is the numeric contract captured from the prior engine. It is retained
through the candidate-verification step as the regression bridge and removed in
the cleanup step before launch.

- Run it with `npm test` or `npm run test:parity` while it is present.
- A mismatch is a stop condition. Fix the engine, not the corpus.
- Never regenerate or re-bless existing values.
- Genuine old bugs and deliberate changes go in `corpus/known-deviations.json`.
  Cases that cannot be compared because of a recorded extractor artifact go in
  `parityExclusions`; their inputs and outputs stay untouched.
- The extractor and old `.gs` sources are gone. Provenance is repository history
  and the committed corpus. Before cleanup deletes the legacy tags, record the
  `sheets-final` commit SHA with `git rev-parse sheets-final^{commit}`; the tag
  is not a permanent reference.
- The proof suite is independent and green without the corpus. After cleanup,
  the proof suite is the numeric gate and the parity harness is removed.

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
npm run verify:artifacts # requires a built dist/
npm run verify:legacy    # source-history and legacy vocabulary checks
npm run verify:licenses  # dependency license allowlist
npm run test:e2e         # Playwright; install browsers first
```

CI runs the full suite on Node 22 and 24, and repeats it under
`TZ=America/Toronto` (default), `TZ=UTC`, and `TZ=Asia/Tokyo`. Pull-request CI
also runs the separate proof job, the built-site e2e job, and the
license/artifact/legacy verification job. Main pushes run the `CI gate`, which
includes the proof tests through `npm test`. The tag-triggered release workflow
runs the full release gate against the tag.

Property tests are deterministic with seed `20261130`. Use `PROPERTY_SEED` and
`PROPERTY_RUNS` locally to explore more cases; record the seed and shrunk
counterexample when a run fails.

Testing layers:

- **Specification** proves hand-calculated financial correctness.
- **Property** proves invariants over generated inputs.
- **Proof** derives every financial rule from the documented rule itself:
  closed forms, finite domains, independent references, invariants, and
  negative controls. See `test/proof/README.md`.
- **Parity** proves numeric equivalence with the frozen candidate corpus while
  it is present.
- **Unit** covers small contracts and component behavior.
- **E2E** covers the built site, gallery and sample navigation, form validation,
  round-trip export/import, mobile cards, frozen table scrolling, chart dialog
  behaviour, footer/legal pages, no-third-party requests, axe, keyboard paths,
  screen chart layout, mobile print fill, and Letter/A4 print coverage. The PDF
  check is a smoke test only; do not add manual PDF rendering.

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
  artifact. The footer's **Source code** link points at the GitHub repository.
- **Hosting:** canonical URL is `https://threeoceans.ca/`, with `www` redirecting
  to the apex. `base` is `/`, `public/CNAME` names the custom domain, and
  Playwright uses the root URL. Do not hard-code a repository-path base in new
  links.
- Money is represented as JS numbers; the corpus fixes the expected precision
  while it is present. Do not introduce a second money representation without a
  corpus plan.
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
  - `refactor: simplify the timeline registry`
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
4. While the parity corpus is present, run it. A mismatch blocks the change.
   After cleanup, the proof suite is the numeric gate.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:proof`,
   `npm run build`, `npm run verify:artifacts`, `npm run verify:legacy`, and
   `npm run test:e2e`.
6. Run `npm run verify:licenses` when dependencies or legal files change.
7. Update `README.md`, `doc/USER_GUIDE.md`, and `doc/METHODOLOGY.md` when a
   field, rule, output, legal surface, or release step changes.
8. Keep `src/model/version.ts`, `package.json`, `package-lock.json`, and
   `DISCLAIMER.md` on `0.9.0`. Do not reintroduce `1.0.0`.
9. Do not delete tags. The maintainer deletes legacy provenance tags during
   cleanup; `v0.9.0` is retained.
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
- The legacy `sheets-final` tag is temporary provenance, not a live branch. Do
  not resurrect it. Cleanup records its commit SHA and deletes it with the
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
- Do not reintroduce `.tab` or spreadsheet vocabulary in `src/`; the legacy
  `\btab\b` / `\bsheet\b` checks must stay clean.
- The release version is `0.9.0`. The maintainer performs the release, tag
  cleanup, and deployment.

## Release sequence

1. **Release preparation and candidate verification.** CI, custom-domain
   configuration, the release workflow, and the full candidate gate with the
   corpus and parity suite. No tag or deployment.
2. **Cleanup.** Remove the corpus, parity harness, corpus references, and legacy
   provenance tags after recording the base commit SHA. The release workflow
   becomes proof-only.
3. **Launch.** Make the repository public, configure Pages and the custom
   domain, tag `v0.9.0`, deploy, and verify the live site.

When adding a UI or IO layer, keep the model purity rule intact and update this
file if the architecture changes.
