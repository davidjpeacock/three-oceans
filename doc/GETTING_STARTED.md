# Getting Started

Three Oceans is a static web app. The production deployment runs entirely in the
browser; development uses Node and Vite.

## Run locally

Requires **Node 20.19+** and npm.

```bash
npm ci
npm run dev
```

Open the local URL Vite prints. The dev server uses base path
`/three-oceans/`.

Other commands:

```bash
npm run build      # production bundle in dist/
npm run preview    # serve the production bundle locally
npm test           # full test suite
npm run typecheck
npm run lint
```

## Using the app

The current build renders a synthetic sample scenario so the results surfaces can
be reviewed before the input form lands:

1. Open the app and review the summary cards and overview chart.
2. Use the section nav to move between the timeline, retirement charts, debt
   panel, and assumptions stamp.
3. Resize to a phone viewport to see the annual cards instead of the desktop
   grid.

In Phase 3 the flow becomes:

1. Start from a sample scenario or an empty scenario.
2. Enter your birthdate, province, plan ages, accounts, debts, and pensions.
3. Review the unified timeline, summary cards, charts, and assumptions stamp.
4. Download the scenario as JSON. The file is the durable save; browser storage
   is only an autosave cache.

The current build contains the engine, schema, corpus, and the Phase 2 results
view. The form and persistence surfaces are the next product phase.

## Privacy and storage

- Calculations run in the browser.
- Nothing is uploaded.
- No account, analytics, tracking, or third-party requests.
- Scenario files are JSON. Local autosave uses `localStorage`; clearing site data
  can remove it, so download the file when the plan matters.

## Hosting

The target is GitHub Pages at the repository base path. A custom domain changes
only `vite.config.ts` `base`.

## Troubleshooting

| Symptom | Check |
| :--- | :--- |
| `npm ci` fails on an old Node | Use Node 20.19+; CI uses Node 22 and 24. |
| The page is blank | Run `npm run build` and inspect the Vite error output. |
| Imported JSON is rejected | Validation errors are field-specific; fix the named field. |
| A scenario disappeared | `localStorage` is not a backup. Import the last JSON file. |

See [USER_GUIDE.md](USER_GUIDE.md) for fields and outputs, and
[METHODOLOGY.md](METHODOLOGY.md) for the financial rules.
