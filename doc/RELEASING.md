# Releasing Three Oceans

This is the maintainer runbook for versioning, verifying, and publishing the
static web app.

**Current state (Phase 5 complete):** the engine, corpus, proof suite, legal
footer, and tests are complete. The tag-triggered GitHub Pages deployment and
the custom domain are Phase 7 work. Until they land, a release is a local
verification plus a build artifact. Do not describe a release as deployed until
the Pages workflow exists and succeeds.

## 1. Version locations

The project version is declared in:

- `package.json`
- `package-lock.json` (root package version and lockfile)
- `src/model/version.ts` (`ENGINE_VERSION`)
- `DISCLAIMER.md`
- `README.md` and `AGENTS.md` when they state a version

Keep these in step. The assumptions stamp uses `ENGINE_VERSION`. `LICENSE` and
`NOTICE` do not carry a release version.

## 2. Pre-release verification

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run test:proof
PROPERTY_SEED=424242 PROPERTY_RUNS=200 npm run test:property
TZ=UTC npm test
TZ=Asia/Tokyo npm test
npm run verify:licenses
npm run build
```

The full suite includes specification, property, proof, parity, and unit tests.
`npm run test:proof` proves the suite is green without the corpus. The parity
corpus remains a regression bridge through the Phase 7 release and is removed in
Phase 8; a mismatch still blocks the release. `npm run verify:licenses` audits
every dependency against the allowlist and confirms the canonical legal files.

## 3. Version preparation

1. Update `package.json`, `package-lock.json`, and
   `src/model/version.ts` together.
2. Update any version statement in the docs.
3. Run the verification commands again.
4. Commit the release-prep change and merge it to `main`.

The web app is `0.9.0`. It continues the Sheets `0.8.x` line rather than
implying a `1.0` release.

## 4. Tagging

After the release-prep commit is on `main`:

```bash
VERSION=0.9.0
git tag "v${VERSION}"
git push origin "v${VERSION}"
```

Tags must be protected against updates and deletions. See
[GITHUB_SETTINGS.md](GITHUB_SETTINGS.md).

## 5. Build artifact

`npm run build` writes `dist/`:

- `index.html`
- hashed CSS and JavaScript assets
- `legal/license.html`, `legal/disclaimer.html`, and
  `legal/third-party-notices.html`, generated from the canonical files
- byte-identical copies of `LICENSE`, `NOTICE`, `DISCLAIMER.md`,
  `THIRD_PARTY_NOTICES.md`, and `mulish-OFL.txt`
- no external fonts, CDN references, analytics, or third-party requests

The canonical legal files live at the repository root; the build copies them and
never rewrites them. Do not add a duplicate `COPYING` file. GPL-3.0-only is
satisfied by serving the client-side JavaScript source and shipping the full
`LICENSE`, the `NOTICE`, and the third-party notices.

The footer links to `https://github.com/davidjpeacock/three-oceans`. That
repository must be public before the Pages site is deployed, so the link cannot
resolve to a private repository. The Phase 7 release makes the repository public
and deploys the site in the same release.

## 6. GitHub Pages deployment

The intended release workflow is:

1. Check out the tag.
2. `npm ci`.
3. Run the full suite, the proof suite without the corpus, and corpus parity.
4. `npm run build`.
5. Upload `dist/` as the Pages artifact.
6. Deploy to GitHub Pages.
7. Create the GitHub Release with the build artifact and generated notes.

No Google account, OAuth client, refresh token, or secret is required. GitHub
Actions permissions are `contents: read` for CI and `contents: write` plus
`pages: write` / `id-token: write` for release deployment.

Before deploying, confirm `https://github.com/davidjpeacock/three-oceans` is
public: the footer source link points at it. Deploy only as part of the Phase 7
release that makes the repository public.

Until that workflow exists, treat the Pages URL as unreleased and verify
`npm run preview` locally.

## 7. Release notes

Use GitHub’s generated notes from the merged PRs and commits. Structured commit
subjects make the generated notes useful without a separate changelog.

Include:

- the version and tag;
- a short summary of user-visible changes;
- any known deviations or model limitations;
- a link to the proof-suite and corpus/testing evidence;
- the license (`GPL-3.0-only`), the third-party notices, and the disclaimer.

## 8. Rollback

The previous Sheets product is recoverable from tag `sheets-final`, but it is
not a web-app rollback path. For a bad web release:

1. Revert the offending change on `main`.
2. Re-run verification.
3. Publish a new patch tag.
4. If GitHub Pages serves a broken artifact, redeploy the previous successful
   release artifact or rerun the previous tag’s workflow.

Do not move or delete a published `v*` tag.
