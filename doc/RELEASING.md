# Releasing Three Oceans

This is the maintainer runbook for versioning, verifying, and publishing the
static web app at `https://three-oceans.ca/`.

The maintainer performs merging, repository-visibility changes, Pages/DNS
configuration, and tag creation. Agents never merge or deploy.

## 1. Version locations

The project version is declared in:

- `package.json`
- `package-lock.json` (root package version and lockfile)
- `src/model/version.ts` (`ENGINE_VERSION`)
- `DISCLAIMER.md`

Keep these in step. The assumptions stamp uses `ENGINE_VERSION`. `LICENSE` and
`NOTICE` do not carry a release version.

The current version is `0.9.0`, tagged `v0.9.0`. This document is the only place
the release number is stated; update it when the version changes.

## 2. Release gate

Run the full gate before tagging:

```bash
npm ci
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

Open the pull request and let CI pass. Pull-request CI runs the three jobs
described in [TESTING.md](TESTING.md) on Node 26, and the release workflow
repeats the gate against the tag.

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

## 5. Tagging and release workflow

On the merged `main` commit:

```bash
VERSION=$(node -p "require('./package.json').version")
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

The tag-triggered release workflow in `.github/workflows/release.yml`:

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

### 5.1 Rehearsing without a tag

`release.yml` also accepts `workflow_dispatch` with a `tag` input and a
`dry_run` flag that defaults to `true`.

- **Verify only.** Dispatch a released tag with the default flag; the gate runs
  against that tag and nothing is published.
- **Re-release.** Dispatch the current tag with `dry_run: false` to redeploy
  Pages and create the release if it does not exist. Dispatch only the tag that
  is published: an older tag would roll the live site back. An existing release
  is left untouched.
- **Release plumbing.** Run the `Release smoke` workflow. It builds the site,
  creates a draft release on a disposable `smoke-*` tag, checks the asset
  upload, then deletes the release and any tag it created. A draft release does
  not publish its tag, so there is usually no tag to remove. It exercises the
  `gh release` command, token scope, and artifact hand-off without publishing
  anything, and it does not touch Pages. The run page records the tag, the
  verified asset, and the cleanup outcome in its summary. If cleanup fails, the
  step fails and the summary names what to delete by hand.

The dispatch path checks out the tag's tree, so the tag must carry the current
toolchain files. `v0.9.0` predates `.nvmrc` and fails at **Set up Node**; tags
created after the Node 26 change are the first that can be dispatched.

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
VERSION=0.9.0
git clone https://github.com/davidjpeacock/three-oceans.git
cd three-oceans
git checkout "v${VERSION}"
npm ci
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

Set `VERSION` to the tag under test.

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
