# GitHub Repository Settings

This document records the repository settings that enforce the development and
release workflow. It is maintainer-facing.

The CI workflow can fail a pull request, but it cannot prevent a direct push or
an administrator bypass. Those rules must be configured in GitHub.

## 1. Branch ruleset for `main`

Target `main` with an active ruleset:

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
  - Required checks: **`CI gate`** and **`Proof suite (no corpus)`** (both the
    Node 22 and 24 matrix entries).
  - Require branches to be up to date before merging.
- **Require conversation resolution:** enabled.
- **Require linear history:** enabled.
- **Require signed commits:** optional.

`CI gate` is the main job in `.github/workflows/ci.yml`. It installs, typechecks,
lints, runs the full suite under three timezones, and builds on Node 22 and 24.
`Proof suite (no corpus)` is the parallel proof job; it runs `npm run test:proof`
and does not depend on the frozen corpus. There are no path filters, so the
checks cannot remain “Expected” for a docs-only PR.

## 2. Tag ruleset for releases

Create a tag ruleset targeting `v*`:

- **Enforcement status:** active.
- **Bypass list:** empty.
- **Restrict updates:** enabled.
- **Restrict deletions:** enabled.

This prevents a published release tag from moving or disappearing. The
historical `sheets-final` tag is provenance and is not a release tag; do not
reuse it for a web release.

## 3. Pull request and merge settings

- Allow auto-merge: disabled while a sole maintainer must explicitly merge.
- Automatically delete head branches: enabled.
- Allow squash merging: enabled.
- Allow rebase merging: enabled.
- Allow merge commits: disabled.
- Keep PR titles meaningful; release notes use generated notes.

Recommended loop:

1. Create a short-lived branch.
2. Open a PR.
3. Self-review the diff and the test evidence.
4. Let `CI gate` and `Proof suite (no corpus)` pass.
5. The maintainer rebase-merges or squash-merges explicitly. Agents never
   merge.

## 4. Pages settings

When the release phase (Phase 7) lands:

- **Source:** GitHub Actions, not a branch.
- **Environment:** `github-pages`.
- **Artifact:** the `dist/` directory produced by `npm run build`, including the
  generated legal pages and canonical legal file copies.
- **Custom domain:** `threeoceans.ca`, with `www.threeoceans.ca` redirecting to
  the apex. Set `vite.config.ts` `base` to `/` and add `CNAME` in the same
  change.
- **HTTPS:** enforced.

No Google credentials, OAuth client, refresh token, or repository secret is
needed. If a secret appears, treat it as a regression in the architecture.

## 5. Actions settings

- Allow GitHub Actions and the pinned first-party actions used by the workflows.
- Default workflow permissions: read repository contents.
- Release deployment gets `contents: write`, `pages: write`, and
  `id-token: write` only in the release job.
- Disable “Allow GitHub Actions to create and approve pull requests.”

## 6. Accepted operational limits

- No per-PR preview deployment on GitHub Pages. If previews become important,
  move to Cloudflare Pages without changing the build artifact.
- No usage analytics or access-log product analytics. Do not add tracking to a
  financial tool.
- GitHub Pages has no server-side code; all calculation is client-side.
