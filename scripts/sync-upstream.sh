#!/usr/bin/env bash
# Merge the latest actualbudget/actual master into the current branch.
set -euo pipefail

cd "$(dirname "$0")/.."

if ! git remote get-url upstream >/dev/null 2>&1; then
  git remote add upstream https://github.com/actualbudget/actual.git
fi

git fetch upstream master
git merge upstream/master

echo "Merged upstream/master. Resolve any conflicts, then run yarn install and yarn test."
