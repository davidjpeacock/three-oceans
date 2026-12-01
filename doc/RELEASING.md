# Releasing Three Oceans

This is the maintainer runbook for versioning, tagging, building the release
artifact, and publishing the GitHub Release. It applies to maintainers; end
users should start with [Getting Started](GETTING_STARTED.md).

The release process is automated after a version tag is pushed. There is no
Google Apps Script deployment in CI, and no Google credentials are stored in
the repository or GitHub secrets.

---

## 1. What the process produces

Pushing a tag such as `v1.2.3` triggers `.github/workflows/release.yml`, which:

1. Checks out the tagged commit.
2. Installs Node 22 dependencies with `npm ci`.
3. Runs the full test suite with `npm test`.
4. Validates version consistency, the Apps Script manifest, and the tag.
5. Builds `three-oceans-v1.2.3.zip`.
6. Creates or updates the GitHub Release for the tag and attaches the zip.
7. Generates release notes from the commit history.

The GitHub Release is the release. The zip is the Apps Script source package.
Installing it into Google Sheets remains a manual step.

---

## 2. Version locations

A release version must be updated in every place it is declared:

- `src/Main.gs`
- `src/AppConfig.gs`
- `src/SheetSupport.gs`
- `src/SetupSheet.gs`
- `src/ProjectionEngine.gs`
- `src/RetirementDrawdown.gs`
- `src/DebtPayoff.gs`
- `package.json`
- `package-lock.json` (root package version and lockfile version)
- `README.md`
- `DISCLAIMER.md`
- `AGENTS.md`
- `doc/METHODOLOGY.md`

`src/appsscript.json` intentionally has no version field. It is a strict
manifest and must contain only Apps Script configuration keys.

The bump script updates all of these locations in one pass. Do not edit them by
hand; the repository-integrity test and the release validator both fail if they
disagree.

---

## 3. Release preparation

1. Confirm `main` is clean and green.
2. Run:

   ```bash
   npm ci
   npm test
   ```

3. If the target version differs from the current version, update every
   version reference with the bump script:

   ```bash
   npm run release:bump -- 0.9.0
   ```

   Preview without writing:

   ```bash
   npm run release:bump -- 0.9.0 --dry-run
   ```

   The script updates `package.json`, `package-lock.json`, the seven `.gs`
   headers, `README.md`, `DISCLAIMER.md`, `AGENTS.md`, and
   `doc/METHODOLOGY.md`. It refuses a same-version bump.

   If you are releasing the current version as-is — for example, the first
   release at `0.8.0` when the project is already at `0.8.0` — skip this step
   and go directly to validation.

4. Run the release validator without a tag:

   ```bash
   npm run validate:release
   ```

5. Run the full suite again:

   ```bash
   npm test
   ```

6. Commit the release-prep changes and merge them to `main`.

Development PRs do not need to bump the version. They simply must not leave
the existing version references inconsistent.

---

## 4. Tagging

After the release-prep commit is on `main`, replace the example version below
with the real one:

```bash
VERSION=0.9.0
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

The tag must be exactly `v` plus the project version. A tag such as
`v1.2.3` is valid for version `1.2.3`; `v1.2` or `release-1.2.3` is not.

Release tags should be protected against updates and deletions; see
[GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

GitHub Actions handles everything after the tag push. Watch the **Release**
workflow and confirm that the GitHub Release appears with the zip attached.

---

## 5. Release artifact

The zip contains:

```text
three-oceans-vX.Y.Z/
├── README.md
├── LICENSE
├── DISCLAIMER.md
├── src/
│   ├── appsscript.json
│   ├── Main.gs
│   ├── AppConfig.gs
│   ├── SheetSupport.gs
│   ├── SetupSheet.gs
│   ├── ProjectionEngine.gs
│   ├── RetirementDrawdown.gs
│   └── DebtPayoff.gs
└── doc/
    ├── GETTING_STARTED.md
    ├── USER_GUIDE.md
    ├── METHODOLOGY.md
    ├── TESTING.md
    └── RELEASING.md
```

The original relative paths are preserved so links in `README.md` and
`GETTING_STARTED.md` continue to work inside the zip.

Excluded from the artifact:

- `test/`
- `package.json`
- `package-lock.json`
- `vitest.config.js`
- `.github/`
- `.npmrc`
- `.gitignore`
- `.claspignore`
- `AGENTS.md`
- `scripts/`

The test suite does not ship, but `doc/TESTING.md` does so the README's
documentation links remain valid.

---

## 6. Installing from the artifact

Unzip the release, then follow **Setup Path B** in
[Getting Started](GETTING_STARTED.md). Copy the seven `.gs` files and
`appsscript.json` from the zip's `src/` directory into the Apps Script editor.

The release artifact is source code plus documentation, not a Google Sheets
template. The public template copy link remains separate in `README.md`.

---

## 7. Workflow details

The release workflow is `.github/workflows/release.yml`.

It triggers only on tags matching `v*`, and it requests `contents: write` so it
can create the GitHub Release.

The workflow runs `npm test` before publishing. If any test fails, no release is
created.

Release notes use GitHub's generated notes from commits and pull requests. The
project's structured commit format makes those notes useful without a separate
changelog file.

The release publish step is idempotent for reruns:

- If the release does not exist, it creates it and attaches the zip.
- If the release already exists, it uploads the zip with `--clobber`.

This means a failed workflow can be rerun after fixing the problem.

---

## 8. Verifying locally

Before tagging, with `VERSION` set to the release version:

```bash
VERSION=0.9.0
npm test
RELEASE_TAG="v${VERSION}" npm run validate:release
```

To inspect a release artifact after the workflow runs:

```bash
VERSION=0.9.0
gh release download "v${VERSION}" --pattern "three-oceans-v${VERSION}.zip"
unzip -l "three-oceans-v${VERSION}.zip"
```

Check that the zip contains `src/`, the user documentation, `LICENSE`, and
`DISCLAIMER.md`, and does not contain `test/` or tooling files.

---

## 9. Failure handling

### Tests or validation fail before publishing

Fix the issue on `main`, then delete and recreate the tag:

```bash
VERSION=0.9.0
git tag -d "v${VERSION}"
git push origin ":refs/tags/v${VERSION}"
# fix, commit, merge
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

If a GitHub Release was already created with the bad tag, delete it first:

```bash
VERSION=0.9.0
gh release delete "v${VERSION}"
```

### Version and tag disagree

The validator reports the expected tag. If the source version is wrong, run:

```bash
npm run release:bump -- <correct-version>
```

Then run the tests, commit, and retag. If only the tag is wrong, delete and
recreate the tag without changing the source.

### The workflow fails after creating the release

Fix the underlying problem and rerun the workflow. The publish step updates the
existing release asset rather than failing on a duplicate release.

---

## 10. Out of scope

- Google Apps Script deployment from CI.
- Google credentials in GitHub Actions.
- Automated version bumps on feature PRs.
- Publishing the Google Sheets template copy.
- Real-runtime smoke testing during release.

Real-runtime smoke testing, when added, will use a separate test-only Apps Script
project and will not be part of the release artifact or the tag workflow.
