#!/usr/bin/env bash
# Run CI on GitHub Actions from an ephemeral snapshot of the working tree
# (including uncommitted and untracked non-ignored files), stream status and
# failure logs to agy, and self-delete the remote branch and CI run on exit.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

WORKFLOW="${BREVOX_CI_WORKFLOW:-ci.yml}"
BRANCH="ci/verify-$(date +%s)-$$"
TMP_IDX="$(mktemp /tmp/brevox-ci-idx.XXXXXX)"
RUN_ID=""
BRANCH_PUSHED=0
STATUS=0

cleanup() {
  rm -f "$TMP_IDX"
  if [[ "$BRANCH_PUSHED" -eq 1 ]]; then
    git push origin --delete "$BRANCH" >/dev/null 2>&1 || true
  fi
  if [[ -n "$RUN_ID" ]]; then
    # Delete the completed run (logs + artifacts) after agy captured output.
    if ! gh run delete "$RUN_ID" >/dev/null 2>&1; then
      gh run cancel "$RUN_ID" >/dev/null 2>&1 || true
      sleep 2
      gh run delete "$RUN_ID" >/dev/null 2>&1 || true
    fi
  fi
}
trap cleanup EXIT

# Snapshot working tree without touching .git/index or current branch.
cp "$(git rev-parse --git-dir)/index" "$TMP_IDX"
GIT_INDEX_FILE="$TMP_IDX" git add -A
TREE="$(GIT_INDEX_FILE="$TMP_IDX" git write-tree)"
COMMIT="$(git commit-tree "$TREE" -p HEAD -m "ci: ephemeral verification ($BRANCH)")"

git push -q origin "$COMMIT:refs/heads/$BRANCH"
BRANCH_PUSHED=1
echo "Pushed ephemeral snapshot $COMMIT -> $BRANCH"

# Wait for GitHub Actions to register the workflow run for this SHA.
for _ in $(seq 1 30); do
  RUN_ID="$(gh run list --branch "$BRANCH" --workflow "$WORKFLOW" --limit 5 \
    --json databaseId,headSha --jq ".[] | select(.headSha==\"$COMMIT\") | .databaseId" | head -n1 || true)"
  [[ -n "$RUN_ID" ]] && break
  sleep 2
done

if [[ -z "$RUN_ID" ]]; then
  echo "ERROR: timed out waiting for $WORKFLOW run on $BRANCH ($COMMIT)" >&2
  exit 1
fi

echo "Watching GitHub Actions run $RUN_ID..."
if ! gh run watch "$RUN_ID" --compact --exit-status -i 10; then
  STATUS=1
  echo "=== FAILED RUN LOGS ($RUN_ID) ==="
  gh run view "$RUN_ID" --log-failed || gh run view "$RUN_ID"
else
  echo "=== PASSED RUN SUMMARY ($RUN_ID) ==="
  gh run view "$RUN_ID"
fi

exit "$STATUS"
