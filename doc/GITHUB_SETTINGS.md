# GitHub Repository Settings

This document records the repository settings that enforce the development and
release workflow. It is maintainer-facing.

The CI workflow can fail a pull request, but it cannot prevent a direct push or
an administrator bypass. Those rules must be configured in GitHub.

## 1. Branch ruleset for `main`

- **Bypass list:** empty.
- **Restrict deletions:** enabled.
- **Block force pushes:** enabled.
- **Require a pull request before merging:** enabled.
  - Required approvals: `0` while there is a sole maintainer. If the UI refuses
    zero, require a pull request without a review requirement.
  - Dismiss stale approvals and require approval of the latest push once a
    second technical reviewer joins.
  - Code Owner review: optional until there is a second maintainer.
- **Require status checks to pass:** enabled.
  - Required checks: **`CI gate`** and **`Proof suite`** (both the Node 22 and 24
    matrix entries), **`End-to-end (built site)`**, and
    **`Verification (licenses, artifacts, legacy)`**.
  - The proof, e2e, and verification jobs run on pull requests only; they do not
    run on pushes to `main`. `CI gate` still runs the proof tests as part of
    `npm test` on `main`.
  - Require branches to be up to date before merging.
- **Require conversation resolution:** enabled.
- **Require linear history:** enabled.
- **Require signed commits:** optional.

`CI gate` is the main job in `.github/workflows/ci.yml`. It installs, typechecks,
lints, runs the full suite under three timezones, and builds on Node 22 and 24.
`Proof suite` runs `npm run test:proof` and is the numeric gate.
`End-to-end (built site)` runs Playwright against the built site.
`Verification (licenses, artifacts, legacy)` runs the license audit, the
source-history check, the build, and the artifact check. There are no path
filters, so the checks cannot remain "Expected" for a docs-only pull request.

## 2. Tag ruleset for releases

The `v*` tag ruleset:

- **Enforcement status:** active.
- **Bypass list:** empty.
- **Restrict updates:** enabled.
- **Restrict deletions:** enabled.

This prevents a published release tag from moving or disappearing.

## 3. Pull request and merge settings

- Allow auto-merge: disabled while a sole maintainer must explicitly merge.
- Automatically delete head branches: enabled.
- Allow squash merging: enabled.
- Allow rebase merging: enabled.
- Allow merge commits: disabled.
- Keep pull request titles meaningful; release notes use generated notes.

## 4. Pages settings

- **Repository visibility:** public. The release workflow refuses to deploy from
  a private repository.
- **Source:** GitHub Actions, not a branch.
- **Environment:** `github-pages`; `main` and the `v*` tag pattern are allowed
  under **Deployment branches and tags**.
- **Artifact:** the `dist/` directory from `npm run build`, including the
  generated legal pages, canonical legal file copies, and `CNAME`.
- **Custom domain:** `three-oceans.ca`, with `www.three-oceans.ca` redirecting to
  the apex. Enter the apex in **Settings → Pages → Custom domain**.
- **HTTPS:** enforced.

DNS, HTTPS provisioning, and the Pages runbook are in
[RELEASING.md](RELEASING.md).

## 5. Actions settings

- Allow GitHub Actions and the pinned first-party actions used by the workflows.
- Default workflow permissions: read repository contents.
- Pull-request CI uses `contents: read`; the release workflow requests
  `contents: write`, `pages: write`, and `id-token: write` only in the jobs that
  need them.
- Disable "Allow GitHub Actions to create and approve pull requests."
- No repository secret is configured. If one appears, treat it as an architecture
  regression.

## 6. Accepted operational limits

- No per-pull-request preview deployment on GitHub Pages. If previews become
  important, move to Cloudflare Pages without changing the build artifact.
- No usage analytics or access-log product analytics. Do not add tracking to a
  financial tool.
- GitHub Pages has no server-side code; all calculation is client-side.
