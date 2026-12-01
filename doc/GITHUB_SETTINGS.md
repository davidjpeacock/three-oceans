# GitHub Repository Settings

This document records the repository settings that enforce the development and
release workflow. It is maintainer-facing.

The CI workflow can run tests and fail a pull request, but it cannot prevent a
direct push to `main` or prevent an administrator from bypassing a failed
check. Those rules must be configured in GitHub.

---

## 1. Branch ruleset for `main`

Create a ruleset targeting `main`:

**Settings → Rulesets → New ruleset → New branch ruleset**

In the current repository UI, **Rulesets** is under the “Code, planning, and
automation” section of the Settings sidebar.

Name the ruleset something like `main-protection`, then use these settings:

- **Target branches:** `main`
- **Enforcement status:** Active
- **Bypass list:** empty
  - Do not add administrators or repository maintainers. A bypass list makes
    the gate advisory.
- **Restrict deletions:** enabled
- **Block force pushes:** enabled
- **Require a pull request before merging:** enabled
  - **Required approvals:** `0`
    - GitHub does not allow self-approval. Requiring one approval would block
      the sole maintainer. If the current GitHub UI will not accept zero,
      require a pull request without enabling the review requirement.
  - **Dismiss stale pull request approvals when new commits are pushed:** not
    applicable with 0 approvals.
  - **Require review from Code Owners:** disabled for now. Re-enable if a
    second technical reviewer joins.
  - **Require approval of the most recent reviewable push:** not applicable
    with 0 approvals.
- **Require status checks to pass before merging:** enabled
  - Add **`CI gate`**.
  - Enable **Require branches to be up to date before merging**.
- **Require conversation resolution before merging:** enabled
- **Require linear history:** enabled
- **Require signed commits:** optional; not required for correctness.

The required check name is the job name. Select **`CI gate`**, not the
individual Node 22/24 matrix entries. If GitHub displays the check with a
workflow prefix, select the entry ending in `CI gate`. The aggregate job is
present in `.github/workflows/test.yml`.

### Required check behavior

`CI gate` runs even when the test matrix fails, then fails because the matrix
result is not `success`. This gives branch protection one stable check instead
of requiring each matrix entry by name.

The test workflow has no path filters, so the check cannot remain in an
“Expected” state for documentation-only pull requests.

---

## 2. Tag ruleset for releases

Create a ruleset targeting tags:

**Settings → Rulesets → New ruleset → New tag ruleset**

Name the ruleset something like `release-tags`, then use these settings:

- **Target tags:** `v*`
- **Enforcement status:** Active
- **Bypass list:** empty
- **Restrict updates:** enabled
- **Restrict deletions:** enabled

This prevents a release tag from being moved or deleted after publication.
Release preparation and tagging are documented in
[RELEASING.md](RELEASING.md).

---

## 3. Pull request and merge settings

**Settings → General → Pull Requests**

- **Allow auto-merge:** disabled.
  - CI is mandatory, but merging should remain an explicit maintainer action
    while the project has no second technical reviewer.
  - Auto-merge can be reconsidered after review and CI are both mandatory; see
    the reviewer transition below.
- **Automatically delete head branches:** enabled.
- **Allow squash merging:** enabled.
- **Allow rebase merging:** enabled.
- **Allow merge commits:** disabled.
  - Use rebase merge by default to preserve the project's structured commits.
    Use squash only when the PR's individual commits are noisy.
  - Set the commit-message dropdown for each allowed merge method to the format
    you want. Keep pull request titles meaningful either way.

Recommended solo-maintainer loop:

1. Create a short-lived branch.
2. Open a pull request.
3. Run the self-review checklist below.
4. Let `CI gate` pass.
5. Review the final diff and merge manually with rebase or squash.
6. Delete the branch automatically.

### When a second technical reviewer joins

Update the ruleset at that point:

- Set **Required approvals** to `1`.
- Enable **Dismiss stale pull request approvals when new commits are pushed**.
- Enable **Require approval of the most recent reviewable push**.
- Optionally require Code Owner review for sensitive paths such as
  `src/**` and `.github/**`.
- Re-evaluate auto-merge only after review and `CI gate` are both mandatory.

External contributors still cannot merge without write access. Keep
**Require approval for all external contributors** enabled for fork workflow
runs, and review their changes manually.

---

## 4. Solo self-review checklist

Because there is currently no second technical reviewer, use the pull request
itself as the review record. The repository's PR template contains this
checklist:

- [ ] The change is focused on one behavior or phase.
- [ ] Production changes are separated from test/tooling changes where practical.
- [ ] Characterization goldens changed only where intended.
- [ ] Specification or property coverage was added for new behavior.
- [ ] Contract tests cover workbook/tab lifecycle changes.
- [ ] Version/manifest references remain consistent.
- [ ] User and maintainer docs are updated where behavior changed.
- [ ] `npm test` passes locally on Node 22 and 24.
- [ ] `git diff --check` is clean.
- [ ] Release implications are understood.

A second reviewer can be added later by enabling Code Owner review once the
repository has another technical maintainer.

---

## 5. GitHub Actions settings

**Settings → Actions → General**

- **Actions permissions:** choose **Allow all actions and reusable workflows**
  (or a restricted policy if you pin the allowed actions).
- **Workflow permissions:** default to **Read repository contents and packages
  permissions**.
  - The test workflow explicitly requests `contents: read`.
  - The release workflow explicitly requests `contents: write`.
- **Allow GitHub Actions to create and approve pull requests:** disabled unless
  an automation actually needs it.
- **Approval for running fork pull request workflows from contributors:**
  select **Require approval for all external contributors** if the repository
  accepts external pull requests.
  - The test workflow needs no secrets, so external PR checks can run safely
    once approved.

---

## 6. Verification

After applying the settings:

1. Open a test pull request.
2. Confirm `CI gate` appears and is required.
3. Confirm direct pushes to `main` are rejected.
4. Confirm a failing test prevents merge.
5. Confirm a passing test allows merge.
6. Confirm the head branch is deleted after merge.
7. Confirm a release tag cannot be moved or deleted.

If the required-check name does not appear, run the test workflow once on a pull
request, then return to the ruleset check list and select `CI gate`.

---

## 7. Settings as code

The workflow files are versioned, but the ruleset configuration is not enforced
by them. Options for reproducible settings are:

- document the settings here and apply them manually;
- use `gh api` against the repository rulesets API in a maintainer-run script;
- use Terraform or another GitHub configuration tool.

Do not attempt to apply repository rules from a normal pull request workflow:
that requires repository administration and would be circular.

See [TESTING.md](TESTING.md) for the test layers and
[RELEASING.md](RELEASING.md) for the release process.
