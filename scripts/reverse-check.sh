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
# ⚙ Мак — each mutation reruns the tests on the macOS Claude Code binary, as
# version-gate.sh does. Not during a meeting or a recording (`~/.claude/shared/bin/meeting-busy.sh`
# answers; the open Zoom app is no meeting), under `nice -n 20` (fleet rule 1937).
#
# A test command piped into a filter (`… | grep …`) exits with the filter's
# status (02.12: "NOT caught" over 4 red tests). So red lines in the output
# ((fail), "N fail", "x/y passed" with x≠y) count as caught too, and the
# verdict says the exit did not match; `bash -o pipefail -c '…'` avoids it.
#
# Exit: 0 the mutation was caught (some test failed); 1 nothing failed (the
# tests do not see this break: they or the mutation are wrong); 2 refused
# (tree not clean, no mutation file, the test command did not run); 3 the restore did not leave a clean tree.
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
# The names of the red cases: `(fail)` of plugin test, `FAIL` of tests/run.sh.
grep -E '^\(fail\)|^FAIL |[0-9]+ (pass|fail)$|[0-9]+/[0-9]+ passed' "$log" | head -40
# Red in the output counts even when the command exits 0: a test command piped into a
# filter exits with the filter's status (02.12: `… | grep` gave "NOT caught" over 4 red).
red=$(awk '/^\(fail\)/ || /^ *[1-9][0-9]* fail$/ {n++}
           match($0, /[0-9]+\/[0-9]+ passed/) {split(substr($0, RSTART, RLENGTH), a, /[\/ ]/); if (a[1] != a[2]) n++}
           END {print n + 0}' "$log")

# A command that failed and names no red case may have died of something else (a
# missing file, a refusal): its last lines, so the verdict can be read (CANI 24.12).
if [ $code -ne 0 ] && ! grep -qE '^\(fail\)|^FAIL ' "$log"; then
    echo "-- no red case named; the last lines of the output:"
    tail -5 "$log"
fi

echo "== restore"
git checkout -q -- . && git clean -q -fd
if [ -n "$(git status --porcelain)" ]; then
    echo "reverse-check: the tree is not clean after the restore:" >&2
    git status --porcelain >&2
    exit 3
fi
echo "tree clean at $(git rev-parse --short HEAD)"
rm -f "$log"

if [ $code -eq 126 ] || [ $code -eq 127 ]; then
    echo "reverse-check: the test command did not run (exit $code): nothing is proved" >&2
    exit 2
fi
if [ $code -ne 0 ]; then
    echo "reverse-check: caught — the tests went red under the mutation (exit $code)"
    exit 0
fi
if [ "$red" -gt 0 ]; then
    echo "reverse-check: caught — $red red line(s) in the output, though the command exited 0:"
    echo "  its exit is not the tests' (a filter in a pipe?); run it as bash -o pipefail -c '…'"
    exit 0
fi
echo "reverse-check: NOT caught — every test stayed green under the mutation"
exit 1
