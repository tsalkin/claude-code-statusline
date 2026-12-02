#!/bin/bash
# reverse-check.sh — the reverse step of a check: break the code on purpose,
# run the tests, see them go red, put the code back.
#
#   scripts/reverse-check.sh <mutation.py> <test command...>
#
# <mutation.py> edits files of the working copy (run with python3 from the
# repository root). The tests run as given, from the root. Then every tracked
# file goes back to HEAD and what the mutation or the tests left untracked is
# removed (ignored files are not touched).
#
# Why the clean tree first. CANI 01.12: a reverse step restored a file with
# `git checkout --`, and with it the session's own uncommitted edits to that
# file went too. On a clean tree the restore can only take back the mutation.
# Commit (a WIP commit on the branch is enough) before the reverse step.
#
# A test command piped into a filter (`… | grep …`) exits with the filter's
# status: run it as `bash -o pipefail -c '…'`, or red tests read as "NOT
# caught" (02.12).
#
# Exit: 0 the mutation was caught (some test failed); 1 nothing failed (the
# tests do not see this break: they or the mutation are wrong); 2 refused
# (tree not clean, no mutation file); 3 the restore did not leave a clean tree.
#
# SPDX-License-Identifier: MIT

set -u
root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "reverse-check: not in a git working copy" >&2; exit 2; }
[ $# -ge 2 ] || { echo "usage: scripts/reverse-check.sh <mutation.py> <test command...>" >&2; exit 2; }
mutation=$1; shift
[ -f "$mutation" ] || { echo "reverse-check: no mutation file $mutation" >&2; exit 2; }
mutation=$(cd "$(dirname "$mutation")" && pwd)/$(basename "$mutation")
cd "$root" || exit 2

dirty=$(git status --porcelain)
if [ -n "$dirty" ]; then
    echo "reverse-check: the tree has uncommitted changes; the restore would take them too. Commit first:" >&2
    echo "$dirty" | head -10 >&2
    exit 2
fi

log=$(mktemp -t reverse-check)
echo "== mutation: $mutation"
if ! python3 "$mutation"; then
    echo "reverse-check: the mutation script failed; restoring" >&2
    git checkout -q -- . && git clean -q -fd
    exit 2
fi
git --no-pager diff --stat
echo "== tests: $*"
"$@" > "$log" 2>&1
code=$?
grep -E '^\(fail\)|[0-9]+ (pass|fail)$|[0-9]+/[0-9]+ passed' "$log" | head -40

echo "== restore"
git checkout -q -- . && git clean -q -fd
if [ -n "$(git status --porcelain)" ]; then
    echo "reverse-check: the tree is not clean after the restore:" >&2
    git status --porcelain >&2
    exit 3
fi
echo "tree clean at $(git rev-parse --short HEAD)"
rm -f "$log"

if [ $code -ne 0 ]; then
    echo "reverse-check: caught — the tests went red under the mutation (exit $code)"
    exit 0
fi
echo "reverse-check: NOT caught — every test stayed green under the mutation"
exit 1
