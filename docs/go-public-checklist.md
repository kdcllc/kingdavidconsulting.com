# Go-public checklist

Status: Completed 2026-12-04; kept as a record of how the public repository was created.

This is the ordered runbook for publishing the purged history as a NEW repository, `kdcllc/kingdavidconsulting.com`. The current private repository is renamed to a private archive.

## Why a new repository

- GitHub keeps hidden `refs/pull/*` refs for every pull request, and a force-push cannot rewrite or delete them.
- GitHub also keeps cached views of old commits that stay reachable by commit id after a force-push.
- Making the old repository public would therefore expose the old history, including the purged secrets, even after a rewrite.
- A fresh repository receives only `refs/heads/*` and `refs/tags/*` from the purged mirror, so no hidden refs carry over.

Notes:

- All URLs use the `https://github.com/...` form.
- Commands were checked against gh 2.4.0 (`--confirm` instead of `--yes`; `gh secret remove`; no nested `-f 'a[b]=v'` support, so JSON goes through `--input -`).
- Push explicitly, never `git push --mirror`; it would copy hidden refs.
- The local `docs/reference/` PDF is now gitignored; git deletes it if you check out a commit that tracks it and then switch back. Recover it from the archive repo or the backup bundle.
- `tools/no-secret-check.py` runs from the repo root of the source repository (it reads history with `git rev-list --all`), not from the purged mirror.

## Run by the orchestrator at the Phase 7 gate (after a second explicit owner confirmation)

1. Confirm credentials are rotated (task 01 evidence in `_memory/work/goals/public-repo-ci-cd/evidence/01-rotation.md`). Re-run from the repo root: `python3 _memory/work/goals/public-repo-ci-cd/tools/no-secret-check.py --live _memory/work/goals/public-repo-ci-cd/evidence/01-rotation.md` and expect exit 0.

2. Commit the goal's changes on the feature branch and push it to the current private repo (it becomes the archive):

   Review `git status --short` first, so only intended files are staged:

   ```bash
   git status --short
   git add -A && git commit -m "chore: public-repo CI/CD and history hygiene"
   git push origin feat/upgrade-squad
   ```

3. Build the purged mirror from this working copy (the script lives in the ignored `_memory/work/` folder and is not published):

   ```bash
   bash _memory/work/goals/public-repo-ci-cd/tools/purge-history.sh <source> <out-dir> [--backup <path>]
   ```

   `<source>` is this repo's path, `<out-dir>` must not exist yet, and `--backup` is optional (a bundle of the unmodified mirror is written by default). The post-check must print `leaked value matches remaining: 0`, `removed path matches remaining: 0` and `stripped blob objects remaining: 0`, then `Purge complete.`, and the script must exit 0; stop if it does not.

4. Rename the current repo (it stays private), remove its deploy secret, and archive it so it can never deploy stale code:

   ```bash
   gh repo rename kingdavidconsulting.com-private-archive -R kdcllc/kingdavidconsulting.com --confirm   # --yes on newer gh
   gh secret remove AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN --repo kdcllc/kingdavidconsulting.com-private-archive
   gh repo archive kdcllc/kingdavidconsulting.com-private-archive --confirm
   ```

5. Create the new repo private, disable Actions on it before the first push, push branches and tags only, and set the default branch:

   ```bash
   gh repo create kdcllc/kingdavidconsulting.com --private
   gh api -X PUT repos/kdcllc/kingdavidconsulting.com/actions/permissions -F enabled=false
   git -C <out-dir> push https://github.com/kdcllc/kingdavidconsulting.com.git 'refs/heads/*:refs/heads/*' 'refs/tags/*:refs/tags/*'
   gh repo edit kdcllc/kingdavidconsulting.com --default-branch master
   ```

   Never use `--mirror`.

   Note: the purged `master` still holds the legacy workflows. Its first push would trigger `azure-static-web-apps.yml` (push to master) and possibly `sync-squad-labels` (push, paths `.squad/team.md`), and the `squad-heartbeat` schedule and `issues`-triggered squad workflows would also be live. The legacy deploy reads the same secret that step 6 sets, which is why Actions stays disabled until step 7. With Actions disabled, the push-triggered legacy workflows never run. The `squad-heartbeat` schedule and `issues`-triggered legacy workflows can still run between re-enabling Actions in step 7 and the step 8 merge. Source: GitHub REST, "Set GitHub Actions permissions for a repository" (`PUT /repos/{owner}/{repo}/actions/permissions`, `enabled` boolean); `-F` is gh's typed field (`gh api --help`, gh 2.4.0).

6. Set the deploy secret on the new repo. Fetch the token under `set -o pipefail`, check it is non-empty, then pipe it in (the value is never printed):

   ```bash
   set -o pipefail
   TOKEN=$(az staticwebapp secrets list --name swa-kdcllc-prod --resource-group rg-kdcllc-prod --query properties.apiKey -o tsv)
   { [ -n "$TOKEN" ] || { echo "token is empty" >&2; false; }; } \
     && printf '%s' "$TOKEN" | gh secret set AZURE_STATIC_WEB_APP_DEPLOYMENT_TOKEN --repo kdcllc/kingdavidconsulting.com
   unset TOKEN
   ```

7. Point the local `origin` at the new repo, fetch, reset local branches to the purged ones, re-enable Actions, and open the PR from the feature branch to `master` (CI runs):

   ```bash
   git remote set-url origin https://github.com/kdcllc/kingdavidconsulting.com.git
   git fetch origin --prune
   git checkout -B master origin/master
   git checkout -B feat/upgrade-squad origin/feat/upgrade-squad
   gh api -X PUT repos/kdcllc/kingdavidconsulting.com/actions/permissions -F enabled=true
   gh pr create --repo kdcllc/kingdavidconsulting.com --base master --head feat/upgrade-squad --fill
   ```

## Owner steps

8. Merge the PR. Confirm the `Deploy` workflow run succeeds (`gh run list --repo kdcllc/kingdavidconsulting.com --workflow Deploy`) and the site loads at https://kingdavidconsulting.com.

9. Flip visibility to public (gh 2.50 or newer also needs `--accept-visibility-change-consequences`; or use Settings, Danger Zone):

   ```bash
   gh repo edit kdcllc/kingdavidconsulting.com --visibility public
   ```

10. Enable secret scanning, push protection and private vulnerability reporting (only possible once public on a personal account). gh 2.4.0 sends `-f 'a[b]=v'` as a flat literal key, so the nested `-f` form is a silent no-op; use `--input -`:

    ```bash
    echo '{"security_and_analysis":{"secret_scanning":{"status":"enabled"},"secret_scanning_push_protection":{"status":"enabled"}}}' \
      | gh api -X PATCH repos/kdcllc/kingdavidconsulting.com --input -
    gh api repos/kdcllc/kingdavidconsulting.com --jq .security_and_analysis
    gh api -X PUT repos/kdcllc/kingdavidconsulting.com/private-vulnerability-reporting
    ```

11. Protect `master`: strict required status checks `build` and `secret-scan`, 1 approving review (not enforced for admins), no force pushes, no deletions:

    ```bash
    cat <<'JSON' | gh api -X PUT repos/kdcllc/kingdavidconsulting.com/branches/master/protection --input -
    {
      "required_status_checks": {"strict": true, "contexts": ["build", "secret-scan"]},
      "enforce_admins": false,
      "required_pull_request_reviews": {"required_approving_review_count": 1},
      "restrictions": null,
      "allow_force_pushes": false,
      "allow_deletions": false
    }
    JSON
    ```

    Code-owner review was turned on right after this change merged, with:

    ```bash
    gh api -X PATCH repos/kdcllc/kingdavidconsulting.com/branches/master/protection/required_pull_request_reviews -F require_code_owner_reviews=true
    ```

    Follow-up (done): `.github/CODEOWNERS` covers `.gitleaks.toml`, and branch protection on `master` requires code-owner review (`require_code_owner_reviews`), so a pull request cannot quietly widen the secret-scan allowlist.

12. Collaborators re-clone. Delete local backups when satisfied and keep the archive private. Recreate any repo settings the new repo lacks (for example Actions environments such as `copilot`, other secrets and variables). Add required reviewers or a deployment-branch policy (`master`) to the new repo's `production` environment, which the first Deploy run auto-creates unprotected (Settings, Environments, production).
