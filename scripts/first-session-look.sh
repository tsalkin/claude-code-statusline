#!/bin/bash
# first-session-look.sh — pace-band as someone who has just installed it sees it:
# a live session of Claude Code with an EMPTY store of the mod.
#
#   scripts/first-session-look.sh [out dir] [columns] [command] [version]
#   scripts/first-session-look.sh "$SCRATCH/look" 80 "/pace line"
#
# Run from the working copy whose mod is looked at (a branch's worktree, say).
# Why: the tests start the session first and measure after; the engine does not
# keep that order, and the hint for a newcomer was green in the tests and absent
# in five live starts of eight (CANI 24.12, DEVLOG BL-42). An order the mock
# picks proves nothing about the order the engine picks.
#
# The store goes by the mod's name, so a copy under another name starts empty;
# the owner's own store is never opened. The copy's store file is printed (its
# keys) and removed at the end. No prompt goes to the model: free. ~45 s; run
# several at once, each with its own out dir (a race shows in one start of two).
#
# SPDX-License-Identifier: MIT
set -u
root=$(git rev-parse --show-toplevel) || exit 2
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$(mktemp -d "${TMPDIR:-/tmp}/first-look.XXXXXX")}
cols=${2:-80}; command=${3:-/pace line}
v=${4:-$("$here/cc-versions.sh" | tail -1)}
bin=$HOME/.local/share/claude/versions/$v
[ -x "$bin" ] || { echo "first-session-look: no binary $bin" >&2; exit 2; }

name=pace-probe-$$
mkdir -p "$out" && out=$(cd "$out" && pwd) || exit 2
rm -rf "$out/mod" && cp -R "$root/experiments/statusline-band" "$out/mod" || exit 2
sed -i '' "s/\"name\": \"pace-band\"/\"name\": \"$name\"/" "$out/mod/.claude-plugin/plugin.json"
sed -i '' "s/plugin: 'pace-band'/plugin: '$name'/" "$out/mod/hooks/register.tsx"
grep -q "\"$name\"" "$out/mod/.claude-plugin/plugin.json" && grep -q "plugin: '$name'" "$out/mod/hooks/register.tsx" ||
    { echo "first-session-look: the copy kept the mod's own name: stopped before the start" >&2; exit 2; }

cd "$root" || exit 2
nice -n 10 uv run --with pyte python3 -I "$here/command-look.py" "$root" "$out/mod" "$bin" "$out" "$command" 40 "$cols" >"$out/look.log" 2>&1
code=$?
echo "== $v, $cols columns: at the start"; tail -3 "$out/1-start.txt"
echo "== after $command"; tail -12 "$out/2-command.txt"
shopt -s nullglob
for f in "$HOME/.claude/plugins/store/${name}_inline-"*.json; do
    echo "== the store's keys: $(python3 -I -c 'import json,sys; print(*sorted(json.load(open(sys.argv[1]))))' "$f")"
    rm -f "$f"
done
rmdir "$HOME/.claude/plugins/data/$name-inline" 2>/dev/null
echo "== screens: $out"
exit $code
