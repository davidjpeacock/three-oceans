# AGENTS.md — Three Oceans

Guidance for agents working in this repository. Read this before changing code.

## What this project is

**Three Oceans** is a static, client-side Canadian retirement and debt-payoff
modeller. It is a Vite + React + TypeScript application with no backend, no
server-side calculation, no accounts, and no uploads. All financial modelling
runs in the browser.

> **SCOPE: carry-forward only.** This repository carries the existing financial
> functionality forward. Do not add, remove, or alter financial behaviour. The
> proof suite is the correctness gate. The only permitted deltas are the
> modelling decisions in the external release plan.

- License: **GPL-3.0-only**. `LICENSE` carries the full license text, `NOTICE`
  carries ownership, and `THIRD_PARTY_NOTICES.md` carries dependency and font
  notices. Do not add a duplicate `COPYING` file.
- Version: **`0.9.0`** is the approved web release. The maintainer tags
  `v0.9.0` and retains it. Do not reintroduce `1.0.0` placeholders.
- Hosting: **`https://three-oceans.ca/`**, live with HTTPS; `www.three-oceans.ca`
  redirects to the apex. The repository is public and the footer links to it.
  The site was not deployed until the repository became public, and that order
  still holds for any future hosting move.
- Educational/personal modelling only — never present outputs as financial,
  tax, or legal advice.

## Release state

**v0.9.0 is released and live at `https://three-oceans.ca/`** with enforced
HTTPS and the `www` redirect. The repository is public, the tag `v0.9.0` is
retained, and the release asset `three-oceans-v0.9.0.zip` matches the deployed
`dist/`.

The proof suite is the released numeric gate. The legacy provenance tags are
gone; the recorded base commit still guards against new spreadsheet sources.

The maintainer performs merges, repository-visibility changes, Pages/DNS
configuration, tag creation, and tag deletion. Agents never merge. The release
runbook and release history are in [doc/RELEASING.md](doc/RELEASING.md).

The repository contains:

- a pure TypeScript model;
- specification, property, proof, unit, component, and e2e tests;
- independent tax, LIF/CRA, debt, rollover, projection, and drawdown references;
- a proof suite that is the numeric gate (`npm run test:proof`);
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
  unit          # engine and component units
  e2e           # Playwright against the built site
scripts/        # license, artifact, and legacy verification; legal generation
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
- **Debt flows stop at payoff.** Timeline rows after a debt series’ final row
  carry zero payment, principal, and interest; only remaining debt (zero) and
  cumulative interest (final total) carry forward. Accelerated and
  minimums-only series stop independently.

## The numeric gate and legacy guard

The proof suite is the released numeric gate. It derives each rule from
`doc/METHODOLOGY.md`; see `test/proof/README.md`. `npm test` runs the proof tests
with the rest of the non-E2E suites, and `npm run test:proof` runs the dedicated
proof gate.

`npm run verify:legacy` proves that no spreadsheet product code or vocabulary
remains and that no `.gs` file was added after the recorded base commit. CI
supplies `SHEETS_FINAL_SHA` (`bad52e820aaf608fcc9d46b23da1e28ceee654bc`); local
runs must set it after the legacy tags are deleted. Never add `.gs` files or
spreadsheet vocabulary to `src/`.

## Testing

```bash
npm ci
npm run typecheck
npm run lint
npm test                 # unit + component + specification + property + proof
npm run test:unit
npm run test:specification
npm run test:property
npm run test:proof
npm run build
npm run verify:artifacts # requires a built dist/
npm run verify:legacy    # source-history and legacy checks (set SHEETS_FINAL_SHA)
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
  Every chart passes a `printWidth` to `ChartCanvas`; the screen chart stays
  responsive and a fixed-size print copy fills the paper card. Full-width
  charts use 640; the two-up tax/composition and debt charts use 300.
- **Print:** the **Print report** action opens the browser print dialog through
  `printReport()`; the app does not generate a report file. Print the masthead,
  summary, assumptions, charts, debt panel, print grid, footer legal line,
  disclaimer, and source URL. Hide screen chrome, expand controls, chart data
  disclosures, and screen tables. The overview and income charts are full-width
  panels on screen and paper; the tax, composition, and debt charts are two-up,
  stacking on narrow screens. Every print chart uses the `ChartCanvas` print
  width because the print/PDF pass does not reliably remeasure Recharts from a
  phone or desktop viewport; full-width charts use 640 and two-up charts use
  300. Use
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
- **Hosting:** canonical URL is `https://three-oceans.ca/`, with `www` redirecting
  to the apex. `base` is `/`, `public/CNAME` names the custom domain, and
  Playwright uses the root URL. Do not hard-code a repository-path base in new
  links.
- Money is represented as JS numbers; the specification and proof suites fix
  the expected precision. Do not introduce a second money representation
  without a precision plan.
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
4. The proof suite is the numeric gate. A proof failure blocks the change.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:proof`,
   `npm run build`, `npm run verify:artifacts`, `npm run verify:legacy`, and
   `npm run test:e2e`.
6. Run `npm run verify:licenses` when dependencies or legal files change.
7. Update `README.md`, `doc/USER_GUIDE.md`, and `doc/METHODOLOGY.md` when a
   field, rule, output, legal surface, or release step changes.
8. Keep `src/model/version.ts`, `package.json`, `package-lock.json`, and
   `DISCLAIMER.md` on `0.9.0`. Do not reintroduce `1.0.0`.
9. Do not delete tags. The legacy provenance tags are removed by the maintainer
   during cleanup; `v0.9.0` is retained.
10. Follow the commit conventions above: imperative subject, meaningful type,
    no `chore` prefix, structured body.
11. Open a pull request; never push directly to `main`.

## Gotchas

- `import.meta.dirname` is used in tests; keep Node 20.19+ compatibility.
- Vitest runs tests under jsdom by default. Use
  `// @vitest-environment node` for filesystem tests.
- Do not add `Date` usage to `src/model/`; pass `today`.
- The legacy base commit is `bad52e820aaf608fcc9d46b23da1e28ceee654bc` (the
  peeled pre-web commit). CI supplies it as `SHEETS_FINAL_SHA`; local runs must
  set it. Do not resurrect the legacy tags.
- The font files in `src/assets/fonts/` are self-hosted assets. Keep the
  matching license text and do not add a runtime font CDN.
- Table sticky behaviour depends on the `thead` being the sticky unit and the
  body sticky column staying below it; do not reintroduce per-row header
  `top` offsets without testing vertical scroll bleed.
- Chart expansion is a native `<dialog>`; preserve Escape/backdrop/close
  behaviour and focus restoration when changing `ChartFrame`. Keep the dialog
  chart wrapper at 100% height so the Recharts container fills the dialog; an
  auto-height `.screen-only` wrapper collapses the chart.
- Print layout depends on the `.screen-only` / `.print-only` split. Keep the
  report’s data and break rules intact; do not hide data or shrink below 7pt to
  make it fit. The optional registry `print` priority is presentation metadata:
  keep totals and drop only component columns.
- The print/PDF pass does not reliably remeasure Recharts when the same chart
  moves from a phone or desktop viewport to paper. Every print chart must use
  the `ChartCanvas` `printWidth` copy—640 for full-width charts and 300 for the
  two-up tax/composition and debt charts; do not reintroduce `max-width`
  overrides on the Recharts wrapper or add manual PDF rendering.
- Recharts’ accessibility layer stays disabled because the visual chart is
  `aria-hidden`; the chart data table is the accessible alternative. Do not add
  a focusable surface back inside the hidden canvas.
- Do not disable axe rules to make an accessibility test pass; fix the surface
  instead. If a rule needs hiding data, stop and reduce scope explicitly.
- The footer's **Source code** link points at the GitHub repository, which is
  public. Do not deploy the site from a private repository. Do not add a
  duplicate `COPYING` file or revert to `GPL-3.0-or-later`.
- Do not reintroduce `.tab` or spreadsheet vocabulary in `src/`; the legacy
  `\btab\b` / `\bsheet\b` checks must stay clean.
- The release version is `0.9.0`; `v0.9.0` is published and retained. The
  maintainer performs merges, tags, and deployment.

## Release sequence

1. **Cleanup (complete).** The legacy provenance tags were removed and the
   release workflow is proof-only.
2. **Launch (complete, 2026-12-06).** The repository is public, Pages and the
   custom domain are configured, `v0.9.0` is tagged on the clean tree, and the
   site is live at `https://three-oceans.ca/`.

Future releases use a new patch tag on `main`; the tag-triggered workflow runs
the proof-only gate, deploys Pages, and creates the GitHub Release. Do not move
or delete a published tag.

When adding a UI or IO layer, keep the model purity rule intact and update this
file if the architecture changes.
