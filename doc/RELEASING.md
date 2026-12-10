# Releasing Three Oceans

`package.json` is the version source. Only the maintainer merges and tags. The
full gate and every command are in [TESTING.md](TESTING.md).

Already configured, do not change without a reason: the repository is public;
Pages builds from GitHub Actions; the `github-pages` environment allows `main`
and `v*`; the `v*` tag ruleset blocks updates and deletions.

## Schema versions

`schemaVersion` identifies the persisted scenario format that shipped. Bump it
only when a released format changes.

While a format change is unreleased, extend the current target version in place
and keep one migration from the last released version. Do not add an
intermediate version number for each staged pull request. `scenarioSchema`,
`SCHEMA_VERSION`, defaults, samples, draft candidates, and the assumptions stamp
must agree. At release, `migrate()` contains one path from the last released
version to the new one.

`engineVersion` is written into exported files from `src/model/version.ts`. It is
provenance, not part of `scenarioSchema`; changing it needs no migration and does
not change `schemaVersion`.

## Release

### 1. Bump the version on a branch

```bash
git switch main
git pull --ff-only
git switch -c release/version-bump
npm run version:bump -- patch        # or minor, major, or x.y.z
npm run version:check
VERSION=$(node -p "require('./package.json').version")
git add package.json package-lock.json src/model/version.ts DISCLAIMER.md
git commit -m "build: bump version to ${VERSION}"
git push -u origin HEAD
```

Open the pull request against `main` only when instructed; the maintainer merges
it.

### 2. Tag the merged commit

```bash
git switch main
git pull --ff-only
npm run version:check
VERSION=$(node -p "require('./package.json').version")
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

Pushing a `v*` tag is the publish action. `release.yml` runs the gate, builds
`dist/`, deploys Pages, and creates the GitHub Release with the versioned zip.
Never move or delete a published tag; fix forward with a new patch version.

### 3. Verify

```bash
curl -I https://three-oceans.ca/
curl -I https://www.three-oceans.ca/
```

The apex returns `200`, the `www` host returns `301` to the apex. Confirm the
footer source link and the release asset on the tag.

## Rollback

Roll back with git and publish a new patch tag:

```bash
git switch main
git pull --ff-only
git switch -c revert/<short-name>
git revert <bad-commit>              # repeat for each offending commit
npm run version:bump -- patch
npm run version:check
VERSION=$(node -p "require('./package.json').version")
git add package.json package-lock.json src/model/version.ts DISCLAIMER.md
git commit -m "build: bump version to ${VERSION}"
git push -u origin HEAD
```

Merge, then tag the merged `main` as in step 2. Never move or delete a tag.

One rollback is not git: if Pages serves a broken artifact from a tag whose code
is good, re-run that tag's **Release** workflow from the Actions UI with
`dry_run: false`.

## Clean-clone reproduction

```bash
git clone https://github.com/davidjpeacock/three-oceans.git
cd three-oceans
git checkout "$(git describe --tags --abbrev=0)"
npm ci
npm run version:check
npm run typecheck
npm run lint
TZ=America/Toronto npm test
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run test:proof
npm run verify:licenses
npm run build
npm run verify:artifacts
npx playwright install chromium
npm run test:e2e
```

Set `git checkout vX.Y.Z` explicitly to verify an older tag.
