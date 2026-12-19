# Ways of working

- Never work directly on `main`. Before making changes, create or switch to a feature branch named `feature/<task-id>` (for example, `feature/S01T02`).
- Never push changes until the user has reviewed the changes and explicitly authorized the push.
- Never create a pull request until the user has reviewed the proposed pull request and explicitly authorized its creation.
- Never merge a pull request until the user has reviewed the pull request and explicitly authorized the merge.

Approval for one action does not authorize any other action.

## After each task is merged

1. Confirm the PR has been merged and check the working tree with `git status --short`. If local changes remain, preserve them and resolve them with the user before switching branches.
2. Run `git switch main` followed by `git pull --ff-only origin main`. Stop if either command fails.
3. Verify that the working tree is clean and that `main` and `origin/main` point to the same commit. Resolve any discrepancy before starting another task.
4. Stay on `main` until the next task begins. Create its `feature/<task-id>` branch from the updated `main` before editing files.
