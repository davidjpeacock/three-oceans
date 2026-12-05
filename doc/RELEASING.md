# Releasing Three Oceans

This is the maintainer runbook for versioning, verifying, and publishing the
static web app at `https://threeoceans.ca/`.

The release has three steps:

1. **Release preparation and candidate verification.** CI, custom-domain
   configuration, the release workflow, and the full candidate gate with the
   frozen parity corpus still present.
2. **Cleanup.** Remove the corpus, parity harness, and legacy provenance tags.
   The release workflow becomes proof-only.
3. **Launch.** Make the repository public, configure Pages and DNS, tag
   `v0.9.0`, deploy, and verify the live site.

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

## 2. Release-candidate gate

Run with the parity corpus present:

```bash
npm ci
npm run typecheck
npm run lint
npm test
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run test:proof
npm run test:parity
npm run verify:licenses
npm run build
npm run verify:artifacts
npm run verify:legacy
npm run test:e2e
```

Open the pull request and let CI pass. Pull-request CI runs the full suite on
Node 22 and 24, the proof job, the built-site e2e job, and the
license/artifact/legacy verification job.

Record the candidate evidence before cleanup:

- the candidate commit SHA;
- the green CI run URL;
- the parity result;
- a sorted checksum of `dist/`.

Example:

```bash
find dist -type f -print0 | sort -z | xargs -0 sha256sum > candidate-dist.sha256
```

Do not tag or deploy at this stage.

## 3. Cleanup

After the candidate evidence is recorded:

1. Remove `corpus/`, `test/parity/`, corpus-input tests, known deviations, and
   every remaining corpus reference from the docs, scripts, CI, and release
   workflow.
2. Remove the parity step and `test:parity` from the release gate. The proof
   suite becomes the released numeric gate.
3. Record the `sheets-final` commit SHA with
   `git rev-parse sheets-final^{commit}` and set `SHEETS_FINAL_SHA` in CI and
   the release workflow. `verify:legacy` uses that commit value after the tag is
   deleted.
4. Rebuild `dist/` and compare its checksum with the candidate checksum. The
   cleanup changes only tests, docs, CI, and tags; the production artifact must
   be identical. A difference is a stop condition.
5. Delete the legacy tags locally and remotely: `sheets-final`, `v0.8.0`,
   `v0.8.1`, and `v0.8.2`. Temporarily relax the tag ruleset’s deletion
   restriction, delete the tags, then re-enable it. Confirm `v0.9.0` does not
   exist yet.
6. Re-run the full suite without parity under three timezones, the proof suite,
   build, `verify:artifacts`, `verify:legacy`, and e2e.

The tagged release is built from the clean tree. The corpus and parity harness
must not be present in the `v0.9.0` tree.

## 4. Repository and Actions settings

Before tagging:

- **Repository visibility:** make the repository public. The footer links to it,
  and the release workflow refuses to deploy while it is private. If the account
  is on a plan that supports Pages for private repositories, you may prepare the
  settings earlier, but do not deploy until the repository is public.
- **Pages source:** **Settings → Pages → Build and deployment → Source: GitHub
  Actions.** Do not use “Deploy from a branch.”
- **Environment:** **Settings → Environments → `github-pages` → Deployment
  branches and tags.** Allow `main` and the `v*` tag pattern, or “All branches
  and tags.”
- **Actions permissions:** the release workflow requests `contents: write`,
  `pages: write`, and `id-token: write` at job level. No repository secret,
  OAuth client, or Google credential is needed.
- **Tag ruleset:** allow creating `v0.9.0`; keep updates and deletions
  restricted.
- **Branch ruleset:** require the CI checks described in
  [GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

## 5. Custom domain and DNS

Canonical domain: `threeoceans.ca`. `www.threeoceans.ca` redirects to the apex.

With GitHub Actions publishing, GitHub does not use a `CNAME` file to configure
the domain. The committed `public/CNAME` is a repository record and ships in
`dist/`, but the **Custom domain** field in Pages settings is authoritative.

### 5.1 Verify the domain (recommended)

This prevents another GitHub Pages site from claiming the domain.

1. Personal account: **Settings → Pages → Add a domain**. Organization:
   **Organization settings → Pages → Add a domain**.
2. Enter `threeoceans.ca`.
3. Add the TXT record GitHub displays, named
   `_github-pages-challenge-davidjpeacock` unless GitHub shows a different name.
4. Wait for DNS propagation, then click **Verify**.

### 5.2 Add the custom domain in the repository

**Settings → Pages → Custom domain → `threeoceans.ca` → Save.**

Enter the apex, not `www`, and do not include `https://`. GitHub may show “DNS
check in progress”; that is expected.

### 5.3 DNS records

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
dig threeoceans.ca +noall +answer -t A
dig threeoceans.ca +noall +answer -t AAAA
dig www.threeoceans.ca +nostats +nocomments +nocmd
```

When GitHub sees the records, **Settings → Pages** shows “DNS check successful.”

### 5.4 HTTPS

After the DNS check succeeds, enable **Settings → Pages → Enforce HTTPS**.

The checkbox can remain unavailable for up to 24 hours while GitHub provisions
the certificate. Do not remove and re-add the custom domain repeatedly. If it
stays unavailable, check for conflicting records, a CAA record that blocks the
certificate authority, or a Cloudflare proxy.

Once enforced, `http://threeoceans.ca/` redirects to HTTPS.

## 6. Tagging and release workflow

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

## 7. Post-release verification

```bash
curl -I http://threeoceans.ca/           # 301 -> https://threeoceans.ca/
curl -I https://threeoceans.ca/          # 200
curl -I https://www.threeoceans.ca/      # 301 -> https://threeoceans.ca/
curl -I https://www.threeoceans.ca/legal/license.html
# 301 -> https://threeoceans.ca/legal/license.html
curl -I https://threeoceans.ca/legal/license.html
# 200
```

Also confirm:

- the footer **Source code** link resolves to the public repository;
- the legal pages and JSON export/import work;
- the GitHub Release asset is present;
- `git tag` and `git ls-remote --tags origin` show only `v0.9.0`;
- no `.gs` file was added after the recorded `SHEETS_FINAL_SHA`;
- the proof suite is green in the release run;
- the tagged tree contains no corpus or parity harness;
- the site makes zero third-party requests.

## 8. Clean-clone reproduction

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
SHEETS_FINAL_SHA=<recorded-sha> npm run verify:legacy
npx playwright install chromium
npm run test:e2e
npm run verify:licenses
```

## 9. Rollback

For a bad web release:

1. Revert the offending change on `main`.
2. Re-run verification.
3. Publish a new patch tag.
4. If Pages serves a broken artifact, redeploy the previous successful release
   artifact or rerun the previous tag’s workflow.

Do not move or delete a published `v*` tag. Legacy provenance tags are deleted
only during cleanup, after the candidate evidence and base SHA are recorded.

## 10. Release notes

Use GitHub’s generated notes from the merged PRs and commits. Structured commit
subjects make the generated notes useful without a separate changelog.

Include:

- the version and tag;
- a short summary of user-visible changes;
- any known model limitations;
- a link to the proof-suite evidence;
- the license (`GPL-3.0-only`), third-party notices, and disclaimer.
