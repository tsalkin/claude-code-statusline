#!/bin/bash
# worktree-new.sh — a git worktree for a change to the line or a mod, ready for the gate.
#
#   scripts/worktree-new.sh <dir> <branch>
#   scripts/worktree-new.sh "$SCRATCH/wt-bl6" bl-6-shell-mode
#
# Makes the worktree from `main` on a new branch, then copies every mod's
# `.claude-plugin/types` folder from this working copy: git ignores them, and
# without them `scripts/version-gate.sh` is red in a fresh worktree. The list of
# mods is found, not typed: CANI 12.12, the list from memory left out
# report-check and the gate went red. Exits 1 if any types folder is missing in
# the worktree afterwards.
#
# Where: outside the repository (the scratchpad). A worktree in `.claude/worktrees`
# shows in `git status` of main (04.12). Remove it with `git worktree remove <dir>`
# once main is fast-forwarded.
#
# SPDX-License-Identifier: MIT
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 <dir> <branch>" >&2; exit 2; }
dir=$1 branch=$2
repo=$(cd "$(dirname "$0")/.." && pwd)
case "$(cd "$(dirname "$dir")" 2>/dev/null && pwd)/" in
  "$repo"/*) echo "worktree-new: $dir is inside the repository; use the scratchpad" >&2; exit 2 ;;
esac
git -C "$repo" worktree add -q -b "$branch" "$dir" main
missing=0
while IFS= read -r t; do
  rel=${t#"$repo"/}
  mkdir -p "$dir/$(dirname "$rel")"
  cp -R "$t" "$dir/$rel"
done < <(find "$repo/experiments" -type d -path '*/.claude-plugin/types' -not -path '*/node_modules/*')
while IFS= read -r t; do
  rel=${t#"$repo"/}
  if [ -d "$dir/$rel" ]; then echo "types    $rel"; else echo "MISSING  $rel" >&2; missing=1; fi
done < <(find "$repo/experiments" -type d -path '*/.claude-plugin/types' -not -path '*/node_modules/*')
[ "$missing" = 0 ] || { echo "worktree-new: types missing in $dir" >&2; exit 1; }
echo "worktree-new: $dir on $branch, ready for scripts/version-gate.sh"
