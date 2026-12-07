# Releasing Three Oceans

This is the maintainer runbook for versioning, verifying, and publishing the
static web app at `https://three-oceans.ca/`.

The maintainer performs merging, repository-visibility changes, Pages/DNS
configuration, and tag creation. Agents never merge or deploy.

## 1. Version source and synchronization

`package.json` is the single source of truth for the project version. The
release tag, the lockfile root version, `ENGINE_VERSION`, and the disclaimer
must match it, but they are never edited by hand.

The synchronized copies are:

- `package-lock.json` (root package version and lockfile)
- `src/model/version.ts` (`ENGINE_VERSION`)
- `DISCLAIMER.md` (the backticked release version)

`LICENSE` and `NOTICE` do not carry a release version. This document does not
state the current version; read it from `package.json` when needed.

### 1.1 Bump the version

Choose the next version (`patch` for fixes, `minor` for features, `major` for
breaking changes), then run the synchronization workflow from a clean branch:

```bash
npm run version:bump -- patch
npm run version:check
git diff --stat
```

`version:bump` runs `npm version --no-git-tag-version`, which updates
`package.json` and `package-lock.json` without creating a commit or tag. It then
rewrites `src/model/version.ts` and `DISCLAIMER.md`. Pass `minor`, `major`, or an
exact version such as `1.2.3` instead of `patch` when needed. `version:check`
also rejects hardcoded `engineVersion` literals in `src/` and `test/`; those
assertions must use `ENGINE_VERSION`.

Both commands require a clean working tree. Commit the bump on a branch and push
it. The maintainer reviews and tests the branch locally; open the pull request
only after the maintainer explicitly instructs you to. `version:check` runs in CI
and in the release workflow, so drift fails before a tag can publish.

Merge the bump to `main` before creating the tag in
[section 5.2](#52-tag-the-merged-commit). The tag workflow verifies the version;
it does not edit any file.

## 2. Release gate

Run the full gate before tagging:

```bash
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
npm run test:e2e
```

After the maintainer instructs you to, open the pull request and let CI pass.
Pull-request CI runs the three jobs described in [TESTING.md](TESTING.md) on
Node 26, and the release workflow repeats the gate against the tag.

Do not tag or deploy until the change is merged.

## 3. Repository and Actions settings

The release depends on these settings; the full record is in
[GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

- **Repository visibility:** public. The footer links to the repository, and the
  release workflow refuses to deploy from a private repository.
- **Pages source:** **Settings → Pages → Build and deployment → Source: GitHub
  Actions.** Do not use "Deploy from a branch."
- **Environment:** **Settings → Environments → `github-pages` → Deployment
  branches and tags.** `main` and the `v*` tag pattern are allowed.
- **Actions permissions:** the release workflow requests `contents: write`,
  `pages: write`, and `id-token: write` at job level and uses OIDC. The release
  smoke workflow requests `contents: write` for its draft release job. No
  repository secret is configured.
- **Tag ruleset:** the `v*` ruleset restricts updates and deletions.

## 4. Custom domain and DNS

`three-oceans.ca` is live with enforced HTTPS and `www.three-oceans.ca`
redirecting to the apex. The steps below remain the reference for a domain or DNS
change.

With GitHub Actions publishing, GitHub does not use a `CNAME` file to configure
the domain. The committed `public/CNAME` is a repository record and ships in
`dist/`, but the **Custom domain** field in Pages settings is authoritative.

### 4.1 Verify the domain (recommended)

This prevents another GitHub Pages site from claiming the domain.

1. Personal account: **Settings → Pages → Add a domain**. Organization:
   **Organization settings → Pages → Add a domain**.
2. Enter `three-oceans.ca`.
3. Add the TXT record GitHub displays, named
   `_github-pages-challenge-davidjpeacock` unless GitHub shows a different name.
4. Wait for DNS propagation, then click **Verify**.

### 4.2 Add the custom domain in the repository

**Settings → Pages → Custom domain → `three-oceans.ca` → Save.**

Enter the apex, not `www`, and do not include `https://`. GitHub may show "DNS
check in progress"; that is expected.

### 4.3 DNS records

| Type | Name | Value |
| :--- | :--- | :--- |
| `A` | `@` | `185.199.108.153` |
| `A` | `@` | `185.199.109.153` |
| `A` | `@` | `185.199.110.153` |
| `A` | `@` | `185.199.111.153` |
| `AAAA` | `@` | `2606:50c0:8000::153` |
| `AAAA` | `@` | `2606:50c0:8001::153` |
| `AAAA` | `@` | `2606:50c0:8002::153` |
| `AAAA` | `@` | `2606:50c0:8003::153` |
| `CNAME` | `www` | `davidjpeacock.github.io` |

- If the DNS provider supports `ALIAS`/`ANAME` at the apex, use
  `@ → davidjpeacock.github.io` instead of the A/AAAA records.
- The `www` CNAME points to `davidjpeacock.github.io`, not the repository URL.
- Remove conflicting A, AAAA, or CNAME records at `@` and `www`. Do not use
  wildcard DNS.
- If using Cloudflare, set these records to **DNS only** during setup. Proxying
  can interfere with GitHub's certificate and redirects.
- A lower TTL during setup makes changes propagate faster.

Verify:

```bash
dig three-oceans.ca +noall +answer -t A
dig three-oceans.ca +noall +answer -t AAAA
dig www.three-oceans.ca +nostats +nocomments +nocmd
```

When GitHub sees the records, **Settings → Pages** shows "DNS check successful."

### 4.4 HTTPS

After the DNS check succeeds, enable **Settings → Pages → Enforce HTTPS**.

The checkbox can remain unavailable for up to 24 hours while GitHub provisions
the certificate. Do not remove and re-add the custom domain repeatedly. If it
stays unavailable, check for conflicting records, a CAA record that blocks the
certificate authority, or a Cloudflare proxy.

Once enforced, `http://three-oceans.ca/` redirects to HTTPS.

## 5. Release workflow

A normal release has two phases: merge the version bump, then tag the merged
`main` commit. The tag is the publish action. `package.json` is the only version
file a maintainer edits, and `npm run version:bump` does that edit.

The workflow can be invoked four ways. They are not interchangeable:

| Goal | Entry point | Pages | GitHub Release |
| :--- | :--- | :--- | :--- |
| Publish a new version | `version:bump`, merge the PR, push a new `v*` tag | Deploys | Creates |
| Verify an existing tag | **Actions → Release → Run workflow**, `dry_run: true` | No | No |
| Redeploy an existing tag | **Actions → Release → Run workflow**, `dry_run: false` | Deploys | Creates only if missing |
| Test release plumbing | **Actions → Release smoke → Run workflow** | No | Draft only; deleted during cleanup |

### 5.1 Bump and merge the version

Start from a clean `main` and run the version workflow:

```bash
git switch main
git pull --ff-only
git switch -c release/version-bump

npm run version:bump -- patch      # or minor, major, or 1.2.3
npm run version:check

VERSION=$(node -p "require('./package.json').version")
git add package.json package-lock.json src/model/version.ts DISCLAIMER.md
git commit -m "build: bump version to ${VERSION}"
git push -u origin HEAD
```

`version:bump` updates `package.json`, `package-lock.json`,
`src/model/version.ts`, and `DISCLAIMER.md`. Do not edit any other file for the
bump. If `version:check` fails, fix the bump before the maintainer's local
review. Open the pull request only after the maintainer explicitly instructs you
to.

After that instruction, open the pull request against `main`; the maintainer
merges it after CI passes. Do not create the release tag from the release branch;
tag the merged `main` commit in 5.2.

### 5.2 Tag the merged commit

After the bump PR is merged, publish from a clean, up-to-date `main`:

```bash
git switch main
git pull --ff-only
git status
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
npm run version:check

VERSION=$(node -p "require('./package.json').version")
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

The tag name is `v` plus the version in `package.json`. Pushing it is the
publish action. The release workflow in `.github/workflows/release.yml` then:

1. checks out the tag;
2. fails if the repository is private;
3. checks that the tag matches `package.json`;
4. runs typecheck, lint, the full suite under three timezones, the proof suite,
   and the license audit;
5. builds `dist/` once and verifies the artifact;
6. runs e2e against that same artifact;
7. configures and uploads the Pages artifact;
8. deploys Pages and creates the GitHub Release with generated notes and
   `three-oceans-v<version>.zip`.

A verify failure leaves the tag in place. Do not delete or move it: the `v*`
ruleset owns published tags. Re-run the workflow if the failure was transient.
If the code or toolchain must change, fix forward with a new patch version and a
new tag.

### 5.3 Verify or redeploy an existing tag

Use **Actions → Release → Run workflow** when the version tag already exists.
The tag is required, it must already be pushed, and the workflow never creates
or moves one.

- **Verify only.** Leave `dry_run` at its default `true`. The gate runs against
  the tag and publishes nothing. Use this to rehearse the release, check the
  toolchain, or confirm a tag still reproduces.
- **Redeploy.** Set `dry_run: false` to verify, deploy Pages from that tag, and
  create the GitHub Release if it does not already exist. An existing release
  and its asset are left untouched. This is also the rollback path, because an
  older tag rolls the live site back.
- **Re-run.** Re-running a failed run uses the same tag and inputs. Repeating a
  `dry_run: false` dispatch deploys Pages again; the release job skips creation
  when the release already exists.

The dispatch path checks out the tag's tree, so the tag must carry the current
toolchain files. `v0.9.0` predates `.nvmrc` and fails at **Set up Node**; tags
created after the Node 26 change are the first that can be dispatched.

### 5.4 Test the release plumbing

Run **Actions → Release smoke → Run workflow** on `main`. This is a plumbing
test, not a release.

- It builds the current default branch and creates a draft release on a
  disposable `smoke-*` tag.
- It verifies that the release is a draft and that the expected zip asset
  uploaded.
- It deletes the draft release and any tag it created. A draft release normally
  does not publish its tag, so there is usually no tag to remove.
- It does not touch Pages, does not publish a release, and does not validate a
  version tag or the `v*` ruleset. Use the dispatch path in 5.3 for that.

The run summary records the smoke tag, the verified asset, and the cleanup
outcome. If cleanup fails, the step fails and the summary names what to remove
by hand.

A new workflow file cannot be dispatched until it exists on the default branch,
so `Release smoke` gets its first run after the change merges.

## 6. Post-release verification

```bash
curl -I http://three-oceans.ca/           # 301 -> https://three-oceans.ca/
curl -I https://three-oceans.ca/          # 200
curl -I https://www.three-oceans.ca/      # 301 -> https://three-oceans.ca/
curl -I https://www.three-oceans.ca/legal/license.html
# 301 -> https://three-oceans.ca/legal/license.html
curl -I https://three-oceans.ca/legal/license.html
# 200
curl -I https://three-oceans.ca/about.html
# 200
```

Also confirm:

- the footer **Source code** link resolves to the public repository;
- the footer **What the model does** link opens the scope page and glossary;
- the legal pages, model scope page, and JSON export/import work;
- the GitHub Release asset is present;
- `git tag` and `git ls-remote --tags origin` list the published tags;
- the proof suite is green in the release run;
- the site makes zero third-party requests.

## 7. Clean-clone reproduction

```bash
git clone https://github.com/davidjpeacock/three-oceans.git
cd three-oceans
VERSION=$(git describe --tags --abbrev=0)
git checkout "$VERSION"
npm ci
npm run version:check
npm run typecheck
npm run lint
TZ=America/Toronto npm test
npm run test:proof
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run build
npm run verify:artifacts
npx playwright install chromium
npm run test:e2e
npm run verify:licenses
```

`VERSION` defaults to the latest reachable tag. Set it explicitly to verify an
older tag.

## 8. Rollback

For a bad web release:

1. Revert the offending change on `main`.
2. Re-run verification.
3. Publish a new patch tag.
4. If Pages serves a broken artifact, redeploy the previous successful release
   artifact or rerun the previous tag's workflow.

Do not move or delete a published `v*` tag.

## 9. Release notes

Use GitHub's generated notes from the merged PRs and commits. Structured commit
subjects make the generated notes useful without a separate changelog.

Include:

- the version and tag;
- a short summary of user-visible changes;
- any known model limitations;
- a link to the proof-suite evidence;
- the license (`GPL-3.0-only`), third-party notices, and disclaimer.
