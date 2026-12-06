# Releasing Three Oceans

This is the maintainer runbook for versioning, verifying, and publishing the
static web app at `https://three-oceans.ca/`.

`v0.9.0` went live on 2026-12-06. The release gate is proof-only. The cleanup is
complete and the legacy provenance tags were removed; the proof suite is the
released numeric gate.

The maintainer performs merging, repository-visibility changes, Pages/DNS
configuration, tag creation, and tag deletion. Agents never merge or deploy.

## 1. Version locations

The project version is declared in:

- `package.json`
- `package-lock.json` (root package version and lockfile)
- `src/model/version.ts` (`ENGINE_VERSION`)
- `DISCLAIMER.md`
- `README.md` and `AGENTS.md` when they state a version

Keep these in step. The assumptions stamp uses `ENGINE_VERSION`. `LICENSE` and
`NOTICE` do not carry a release version.

The release is `0.9.0`, tagged `v0.9.0`. Do not reintroduce `1.0.0`.

## 2. Release gate

Run the full gate before tagging:

```bash
npm ci
npm run typecheck
npm run lint
npm test
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run test:proof
npm run verify:licenses
npm run build
npm run verify:artifacts
SHEETS_FINAL_SHA=bad52e820aaf608fcc9d46b23da1e28ceee654bc npm run verify:legacy
npm run test:e2e
```

Open the pull request and let CI pass. Pull-request CI runs the full suite on
Node 22 and 24, the proof job, the built-site e2e job, and the
license/artifact/legacy verification job. The release workflow repeats the gate
against the tag.

Do not tag or deploy until the change is merged.

## 3. Repository and Actions settings

Configured for the live v0.9.0 site; keep these settings for future releases:

- **Repository visibility:** public since 2026-12-06. The footer links to it, and
  the release workflow refuses to deploy from a private repository.
- **Pages source:** **Settings → Pages → Build and deployment → Source: GitHub
  Actions.** Do not use “Deploy from a branch.”
- **Environment:** **Settings → Environments → `github-pages` → Deployment
  branches and tags.** `main` and the `v*` tag pattern are allowed.
- **Actions permissions:** the release workflow requests `contents: write`,
  `pages: write`, and `id-token: write` at job level. No repository secret,
  OAuth client, or Google credential is needed.
- **Tag ruleset:** the `v*` ruleset restricts updates and deletions; `v0.9.0` is
  retained.
- **Branch ruleset:** the `main` ruleset requires the CI checks described in
  [GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

## 4. Custom domain and DNS

Configured and live for v0.9.0: `three-oceans.ca` with enforced HTTPS and
`www.three-oceans.ca` redirecting to the apex. The steps below remain the
reference for a domain or DNS change.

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

Enter the apex, not `www`, and do not include `https://`. GitHub may show “DNS
check in progress”; that is expected.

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
  can interfere with GitHub’s certificate and redirects.
- A lower TTL during setup makes changes propagate faster.

Verify:

```bash
dig three-oceans.ca +noall +answer -t A
dig three-oceans.ca +noall +answer -t AAAA
dig www.three-oceans.ca +nostats +nocomments +nocmd
```

When GitHub sees the records, **Settings → Pages** shows “DNS check successful.”

### 4.4 HTTPS

After the DNS check succeeds, enable **Settings → Pages → Enforce HTTPS**.

The checkbox can remain unavailable for up to 24 hours while GitHub provisions
the certificate. Do not remove and re-add the custom domain repeatedly. If it
stays unavailable, check for conflicting records, a CAA record that blocks the
certificate authority, or a Cloudflare proxy.

Once enforced, `http://three-oceans.ca/` redirects to HTTPS.

## 5. Tagging and release workflow

On the merged clean `main` commit:

```bash
VERSION=0.9.0
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

The tag-triggered release workflow:

1. checks out the tag with full history and tags;
2. fails if the repository is private;
3. checks that the tag matches `package.json` (`v0.9.0` ↔ `0.9.0`);
4. runs typecheck, lint, the full suite under three timezones, the proof suite,
   license/artifact/legacy checks, and e2e;
5. builds `dist/`;
6. uploads and deploys the Pages artifact;
7. creates the GitHub Release with generated notes and
   `three-oceans-v0.9.0.zip`.

No Google account, OAuth client, refresh token, or secret is involved.

### Release history

- **v0.9.0 (2026-12-06):** first public release. The tag workflow verified the
  tree and deployed Pages, but the final release job failed because
  `gh release create` ran without a checkout and could not infer the
  repository. The release was completed manually from the deployed `dist/`, and
  PR #42 added `--repo "${GITHUB_REPOSITORY}"` so later tags create their
  release automatically. The tag was never moved or deleted.

## 6. Post-release verification

```bash
curl -I http://three-oceans.ca/           # 301 -> https://three-oceans.ca/
curl -I https://three-oceans.ca/          # 200
curl -I https://www.three-oceans.ca/      # 301 -> https://three-oceans.ca/
curl -I https://www.three-oceans.ca/legal/license.html
# 301 -> https://three-oceans.ca/legal/license.html
curl -I https://three-oceans.ca/legal/license.html
# 200
```

Also confirm:

- the footer **Source code** link resolves to the public repository;
- the legal pages and JSON export/import work;
- the GitHub Release asset is present;
- `git tag` and `git ls-remote --tags origin` show only `v0.9.0`;
- no `.gs` file was added after the recorded `SHEETS_FINAL_SHA`;
- the proof suite is green in the release run;
- the tagged tree is built from the clean, proof-only release commit;
- the site makes zero third-party requests.

## 7. Clean-clone reproduction

```bash
git clone https://github.com/davidjpeacock/three-oceans.git
cd three-oceans
git checkout v0.9.0
npm ci
npm run typecheck
npm run lint
npm test
npm run test:proof
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run build
npm run verify:artifacts
SHEETS_FINAL_SHA=bad52e820aaf608fcc9d46b23da1e28ceee654bc npm run verify:legacy
npx playwright install chromium
npm run test:e2e
npm run verify:licenses
```

## 8. Rollback

For a bad web release:

1. Revert the offending change on `main`.
2. Re-run verification.
3. Publish a new patch tag.
4. If Pages serves a broken artifact, redeploy the previous successful release
   artifact or rerun the previous tag’s workflow.

Do not move or delete a published `v*` tag. The legacy provenance tags were
deleted during cleanup; `v0.9.0` is retained.

## 9. Release notes

Use GitHub’s generated notes from the merged PRs and commits. Structured commit
subjects make the generated notes useful without a separate changelog.

Include:

- the version and tag;
- a short summary of user-visible changes;
- any known model limitations;
- a link to the proof-suite evidence;
- the license (`GPL-3.0-only`), third-party notices, and disclaimer.
