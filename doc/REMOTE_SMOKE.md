# Remote Runtime Smoke Automation

**Status:** proposal, not implemented. Last reviewed: December 2026.

This document captures the design discussion for running the in-Spreadsheet smoke
harness remotely and making it a hard release gate. The manual harness remains
the current real-runtime check until this plan is implemented.

See [TESTING.md](TESTING.md) for the existing automated layers and the manual
smoke harness.

---

## 1. Requirements

The design must satisfy two requirements:

1. No manual copy/paste of Apps Script source by a developer for the test
   project.
2. The smoke test is forced on every release, with a 100% pass requirement.

That means CI must both push code into Apps Script and execute the smoke test
before the GitHub Release is published.

This reverses the earlier project constraint that CI holds no Google
credentials. There is no way to automate Apps Script code sync without a Google
user credential.

---

## 2. Current platform constraints

These are the constraints that shape the design.

### Google Apps Script

- The Apps Script API **does not work with service accounts**. Domain-wide
  delegation does not solve this for `scripts.run`.
- A user OAuth refresh token is required for automated code push and remote
  execution.
- `scripts.run` requires:
  - an API Executable deployment,
  - a user OAuth token covering **all** scopes used by the script, not just the
    called function,
  - the calling application and the script to share a standard Google Cloud
    project.
- `devMode: true` executes the most recently saved code rather than the
  deployed version, but only the script owner can use it.
- The Apps Script API must be enabled for the executing account at
  `script.google.com/home/usersettings` and in the linked Cloud project.
- Bound-script methods such as `SpreadsheetApp.getActiveSpreadsheet()` and
  `SpreadsheetApp.getUi()` are unavailable when a bound script runs through the
  Apps Script API or as a web app. They are available from the editor, menus,
  dialogs, sidebars, and triggers.
- The API cannot create Apps Script triggers.

### OAuth refresh tokens

- A custom OAuth client with an External user type in **Testing** publishing
  status gets refresh tokens that expire after 7 days.
- Publish the OAuth client to **Production** for a long-lived refresh token.
- A Google Workspace Internal client avoids the 7-day limit and external
  verification, but is only available inside a Workspace domain.
- Refresh tokens can still be revoked: unused for six months, password change
  with Gmail scopes, user revocation, admin policy, or the per-client live-token
  limit.

### GitHub

- The repository is public, so branch/tag rulesets and environment protection
  are available.
- Environment secrets are only available to jobs that reference the environment
  and only after its protection rules pass.
- Environment deployment branch/tag policies can restrict an environment to
  release tags such as `v*`.
- OpenID Connect to Google Cloud uses `permissions: id-token: write` and a
  short-lived federated credential. This is the preferred way to access Google
  Cloud resources without service-account keys.
- Fork pull requests do not receive repository or environment secrets.
- Pin third-party actions by commit SHA in credential-bearing workflows.

---

## 3. Recommended architecture

Use a release-gated, CI-driven smoke test against a dedicated test workbook.

```text
Tag push v*
  -> verify job
       npm ci
       npm test
       npm run validate:release
  -> smoke job (needs verify)
       checkout the tag
       stage production files + SelfTests.gs + test manifest
       clasp push to dedicated test project
       scripts.run runSelfTests(spreadsheetId, devMode=true)
       assert 100% pass
  -> publish job (needs smoke)
       build release artifact
       create or update GitHub Release
```

The `publish` job must not receive the Google credential. The `smoke` job uses a
protected environment named something like `release-smoke`, restricted to tags
matching `v*`.

This keeps the existing tag-triggered release process while making the remote
smoke test a hard dependency.

---

## 4. One-time setup

1. Create a dedicated Google account for CI. Do not use the production/personal
   account.
2. Create a dedicated test spreadsheet with synthetic data only.
3. Create a bound Apps Script project owned by the dedicated account.
4. Link the test script to a standard Google Cloud project.
5. Enable the Apps Script API:
   - in the Cloud project;
   - for the dedicated account at `script.google.com/home/usersettings`.
6. Create an API Executable deployment with:

   ```json
   "executionApi": {
     "access": "MYSELF"
   }
   ```

7. Create a Desktop OAuth client and publish the OAuth consent screen to
   Production.
8. Generate a refresh token for the dedicated account with the scopes required
   by clasp and the test script.
9. Create a GitHub environment named `release-smoke`:
   - restrict deployments to tags matching `v*`;
   - store the clasp credential as an environment secret, for example
     `CLASPRC_JSON`.
10. Store non-secret identifiers as repository or environment variables:
    - test spreadsheet ID;
    - test script ID;
    - API executable deployment ID;
    - Cloud project ID, if needed.

After this setup, developers only commit and tag. They do not copy code into the
test Apps Script project.

---

## 5. Test project staging

Do not reuse the repository's `.claspignore` for the test project. It excludes
`test/`, but the test project needs `SelfTests.gs`.

Build a temporary staging directory in CI:

```text
dist/gas-smoke/
  AppConfig.gs
  DebtPayoff.gs
  Main.gs
  ProjectionEngine.gs
  RetirementDrawdown.gs
  SetupSheet.gs
  SheetSupport.gs
  SelfTests.gs
  appsscript.json
  .clasp.json
```

The test manifest should be a test-only file, not the production
`src/appsscript.json`. It needs:

- the production manifest settings;
- the `executionApi` block;
- the test-specific OAuth scopes.

The test project may need a broader `spreadsheets` scope than production's
`spreadsheets.currentonly`, because API execution has no active spreadsheet and
the harness must open the test workbook by ID.

The CI credential must cover the test manifest's scopes.

---

## 6. Harness changes required

Direct API execution does not provide an active spreadsheet. The remote entry
point must open the test workbook explicitly.

Proposed test-only flow:

```text
runSelfTestsForSpreadsheet(spreadsheetId)
  -> SpreadsheetApp.openById(spreadsheetId)
  -> run the smoke scenarios against that spreadsheet
```

To support this without changing normal behavior:

- allow `rebuildAllSheets` to accept an optional spreadsheet;
- pass that spreadsheet through `rebuildOrchestrated_`;
- allow `buildProjectionSheet`, `buildDrawdownSheet`, and
  `buildDebtPayoffSheet` to accept an optional spreadsheet;
- keep `SpreadsheetApp.getActiveSpreadsheet()` as the default for menu, trigger,
  and editor callers.

The existing `onEdit` cleanup scenario is compatible because `onEdit` derives the
spreadsheet from `e.range.getSheet().getParent()`.

The manual `runSelfTests` entry point should continue to work unchanged for the
in-editor smoke run.

---

## 7. Remote execution

Use the Apps Script API directly for the release gate. `clasp run` is possible,
but a small test-only Node runner using the Apps Script API gives cleaner
parameter passing and result parsing.

The runner should:

1. Read the clasp credential from the environment.
2. Build an OAuth client and refresh the access token.
3. Call `scripts.run` with:
   - the API executable deployment ID;
   - function `runSelfTestsForSpreadsheet`;
   - the test spreadsheet ID as a parameter;
   - `devMode: true`.
4. Treat any Apps Script API error as a smoke failure.
5. Parse the returned JSON.
6. Exit non-zero unless the result is 100% passing.
7. Write `smoke-result.json` for artifact upload.

The Apps Script function may return only basic data types. Returning a JSON
string is the simplest contract.

Allow at least a 15-minute job timeout; Apps Script functions can run for up to
six minutes.

---

## 8. 100% pass enforcement

The release job must fail unless all of these are true:

```text
no Apps Script API error
summary.ok === true
summary.failed === 0
summary.passed === expectedScenarioCount
every summary.results[].ok === true
```

Require the exact expected scenario count, not merely `passed > 0`. This prevents
a broken harness from returning `ok: true` with zero scenarios executed.

Do not use:

- `continue-on-error`;
- `|| true`;
- automatic retries for assertion failures.

Infrastructure failures should fail the release too. The workflow can be re-run
on the same tag after the infrastructure issue is resolved.

If the smoke test fails, the tag may already exist. Do not move or delete a
protected tag; fix the issue and create a new patch tag.

---

## 9. Credential custody options

### Option 1: GitHub environment secret

Store the complete `.clasprc.json` as a `release-smoke` environment secret.

Advantages:

- simplest setup;
- matches current official clasp CI guidance;
- environment tag policy limits exposure to release tags;
- fork PRs cannot access it.

Mitigations:

- dedicated Google account with access only to the test project;
- rotate the credential periodically;
- monitor for `invalid_grant`;
- never log the credential.

### Option 2: Google Secret Manager + Workload Identity Federation

Store the credential in Secret Manager and fetch it in CI using GitHub OIDC and a
Google Cloud service account.

Advantages:

- no long-lived secret in GitHub;
- auditable access and rotation through Secret Manager;
- short-lived Google Cloud access token.

Mitigations:

- restrict the WIF provider with attribute conditions for the repository and
  release tag;
- grant only Secret Manager secret access;
- still rotate the underlying user refresh token.

The credential remains a user refresh token because the Apps Script API does not
support service accounts.

For a solo maintainer and a dedicated test account, start with the environment
secret and treat Secret Manager/WIF as a later hardening step.

---

## 10. Public-repository hardening

Apply these before enabling the release gate:

- branch ruleset requiring `CI gate`;
- tag ruleset preventing tag deletion and movement;
- restrict who can create release tags;
- enable GitHub secret scanning and push protection;
- add to `.gitignore`:
  - `.clasprc.json`
  - `.clasp.json`
  - `client_secret*.json`
  - generated smoke staging directories;
- keep `contents: write` only on the publish job;
- pin third-party actions by commit SHA in the release workflow;
- use a concurrency group so two releases cannot overlap.

---

## 11. Alternatives considered and rejected

### Service account with domain-wide delegation

Rejected: the Apps Script API does not support service accounts. DWD does not
make `scripts.run` work.

### Nightly trigger as the release gate

Rejected as the primary gate: it is not synchronous, and it tests whatever code
was last pushed to the test project rather than the current release tag.

A nightly trigger remains a reasonable additional monitoring layer, but it
cannot enforce a 100% release gate.

### Web app endpoint

Rejected: bound-script active-spreadsheet methods are unavailable in web app
execution, and the endpoint would need either OAuth or a shared secret.

### Manual copy/paste into the test project

Rejected: it violates the no-manual-copy requirement and makes the release gate
dependent on developer discipline.

---

## 12. Release workflow shape

Split the existing release workflow into three jobs.

### `verify`

- `permissions: contents: read`
- checkout the tag
- set up Node
- `npm ci`
- `npm test`
- `npm run validate:release`

### `smoke`

- `needs: verify`
- `permissions: contents: read`
- `environment: release-smoke`
- checkout the tag
- stage the test project
- push with clasp
- run `runSelfTestsForSpreadsheet`
- assert the exact 100% result
- upload `smoke-result.json`

### `publish`

- `needs: smoke`
- `permissions: contents: write`
- build the release artifact
- create or update the GitHub Release

The publish job must not receive the smoke credential.

---

## 13. Open decisions

- Should the same smoke job also run on release-prep pull requests, or only on
  tags?
- Should the credential live in a GitHub environment secret initially, or go
  directly to Secret Manager/WIF?
- What is the exact expected scenario count for the 100% assertion?
- Does the test manifest need the broader `spreadsheets` scope, or can
  `spreadsheets.currentonly` work with `openById` under API execution?
- Should releases also deploy the production workbook script, or only run smoke
  against the dedicated test workbook? Production deployment is a separate risk
  decision and is not part of this plan.
