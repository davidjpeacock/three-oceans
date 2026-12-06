# Getting Started

Three Oceans is a static web app. The production deployment runs entirely in the
browser; development uses Node and Vite.

## Run locally

Requires **Node 20.19+** and npm.

```bash
npm ci
npm run dev
```

Open the local URL Vite prints. The dev server uses the root base path.

Other commands:

```bash
npm run build          # production bundle in dist/
npm run preview        # serve the production bundle locally
npm test               # full unit, component, specification, property, and proof suite
npm run test:proof     # mathematical proof suite
npm run test:e2e       # Playwright against the built site
npm run verify:artifacts # checks the built dist/ artifact
SHEETS_FINAL_SHA=bad52e820aaf608fcc9d46b23da1e28ceee654bc npm run verify:legacy
npm run verify:licenses  # dependency license allowlist
npm run typecheck
npm run lint
```

## Using the app

1. The app opens on the default sample results so the unified timeline and
   charts are visible immediately.
2. Use the header **Samples** menu to switch sample, return to a saved plan, or
   browse all samples. **Customize this sample** turns the preview into an
   editable plan; **New plan** starts blank.
3. Enter your birthdate, province, plan ages, assumptions, accounts, debts,
   pensions, and dated amounts. Empty parts stay out of the plan.
4. Fields validate as you leave them. Errors appear beside the field; warnings
   appear in a summary panel.
5. Review the unified timeline, summary cards, charts, and assumptions stamp.
   Scroll tables inside their pane to keep the header and first column in view,
   use **Expand** on a chart for the larger dialog, and use **Print report** for
   the browser print dialog.
6. Download the scenario as JSON. The file is the durable save; browser storage
   is only an autosave cache.

Browser back/forward moves between the gallery, editor, and results views. It
does not undo individual field edits.

The form, autosave, sample gallery, JSON import/export, view navigation, frozen
tables, chart expansion, shared legal footer, mathematical proof suite, browser
print report, and accessibility pass are implemented. The build writes readable
license, disclaimer, and third-party notice pages under `legal/` and copies the
canonical legal files into `dist/`. The tag-triggered Pages workflow publishes
the built site when the maintainer tags a release.

## Privacy and storage

- Calculations run in the browser.
- Nothing is uploaded.
- No accounts, analytics, tracking, external font requests, or third-party
  requests. Mulish is self-hosted with its OFL license.
- Scenario files are JSON. Local autosave uses `localStorage`; clearing site data
  can remove it, so download the file when the plan matters.

## Hosting

The canonical deployment target is `https://three-oceans.ca/`, with
`www.three-oceans.ca` redirecting to the apex. The build uses `base: "/"` and
`public/CNAME` names the custom domain. The maintainer configures Pages and DNS
before tagging the release; see [RELEASING.md](RELEASING.md).

## Troubleshooting

| Symptom | Check |
| :--- | :--- |
| `npm ci` fails on an old Node | Use Node 20.19+; CI uses Node 22 and 24. |
| The page is blank | Run `npm run build` and inspect the Vite error output. |
| Imported JSON is rejected | Validation errors are field-specific; fix the named field. |
| A scenario disappeared | `localStorage` is not a backup. Import the last JSON file. |

See [USER_GUIDE.md](USER_GUIDE.md) for fields and outputs, and
[METHODOLOGY.md](METHODOLOGY.md) for the financial rules.
