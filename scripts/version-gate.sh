#!/bin/bash
# The whole check for a new Claude Code version, in one run.
#
# Each version check used to rebuild these steps from DEVLOG, and a step
# rebuilt from memory goes wrong: plain `npx tsc` fails here ("This is not the
# tsc command you are looking for", no package.json), the working form is
# `npx -p typescript tsc`. This runs every step the same way each time.
#
#   scripts/version-gate.sh                 newest and oldest installed versions
#   scripts/version-gate.sh 2.1.330 2.1.326 these two versions
#
# Steps: the line's golden tests (tests/run.sh, which also runs check-engine),
# `claude plugin test` of each mod on the new and the old binary, `tsc` of each
# mod on the types the last loader wrote, `claude plugin validate --strict` of
# each mod folder. They run as three parts at the same time (22.12: 21 s); each
# part stops at its first red step, and the gate exits 1 naming every one.
#
# Run the mod API diff next to it: scripts/mod-api-diff.py <old> <new>.
#
# ⚙ Мак — the gate must pass on the macOS Claude Code binaries the mod runs on
# in every session of the owner; the node has none. Not during a Zoom meeting
# or an OBS recording: the fleet's guard `~/.claude/shared/bin/meeting-busy.sh`
# (CptHost, obs-ffmpeg-mux; the open Zoom app is no meeting) refuses the run,
# exit 2; `MEETING_BUSY_OFF=1` by the owner's word. Run under `nice -n 20`
# (fleet rule 1937, library/compute-on-surface.md).
#
# SPDX-License-Identifier: MIT

set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
versions="$HOME/.local/share/claude/versions"
sorted=$("$ROOT/scripts/cc-versions.sh")
new=${1:-$(echo "$sorted" | tail -1)}
old=${2:-$(echo "$sorted" | head -1)}
mods="statusline-band report-check"

for v in "$new" "$old"; do
    [ -x "$versions/$v" ] || { echo "version-gate: no binary $versions/$v" >&2; exit 2; }
done

guard="$HOME/.claude/shared/bin/meeting-busy.sh"
if [ -x "$guard" ] && why=$("$guard" 2>/dev/null); then
    echo "version-gate: refused — ${why:-a meeting or a recording} (wait: $guard --zhdat <min>)" >&2
    exit 2
fi

step() { echo; echo "== $*"; }
fail() { echo "version-gate: RED — $*"; exit 1; }

floor_of() {
    python3 -I -c 'import json,re,sys
e=json.load(open(sys.argv[1])).get("engines",{}).get("claude-code","")
m=re.match(r">=\s*([0-9.]+)",e); print(m.group(1) if m else "")' "$1/.claude-plugin/plugin.json" 2>/dev/null
}
# 0 when version $1 >= version $2.
ver_ge() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -t. -k1,1n -k2,2n -k3,3n | head -1)" = "$2" ]; }


# Three parts that do not depend on each other run at the same time, each in a
# subshell with its own log; the logs are printed in order at the end. The old
# binary gets its own copy of a mod: either binary rewrites the mod's types on
# load, and tsc of the new one must not read them half-written.
tmp=$(mktemp -d "${TMPDIR:-/tmp}/version-gate.XXXXXX") || exit 2
trap 'rm -rf "$tmp"' EXIT

part_line() {
    step "line: tests/run.sh"
    bash "$ROOT/tests/run.sh" | tail -2
    [ "${PIPESTATUS[0]}" -eq 0 ] || fail "tests/run.sh"
}

# plugin_test <mod> <dir> <version>
plugin_test() {
    floor=$(floor_of "$2")
    # A local folder loads whatever its engines range says, so an engine
    # below the range fails the tests by design: test the floor instead.
    if [ -n "$floor" ] && ! ver_ge "$3" "$floor"; then
        echo; echo "== $1: $3 is below its engines range >=$floor, tested on $new only"
        return
    fi
    step "$1: plugin test on $3"
    out=$(cd "$2" && "$versions/$3" plugin test 2>&1)
    code=$?
    # The red ones by name and reason: the tail alone sent the reader to run it again (24.12).
    [ $code -eq 0 ] || echo "$out" | grep -A6 '^(fail)' | cut -c1-240 | head -60
    echo "$out" | tail -3
    [ $code -eq 0 ] || fail "$1 plugin test on $3"
}

part_new() {
    for m in $mods; do
        dir="$ROOT/experiments/$m"
        plugin_test "$m" "$dir" "$new"
        step "$m: validate --strict on $new"
        "$versions/$new" plugin validate --strict "$dir" 2>&1 | tail -1
        [ "${PIPESTATUS[0]}" -eq 0 ] || fail "$m validate --strict"
        # The types are ignored by git: a fresh worktree has none, and tsc without
        # them is red and leaves .js files in hooks/. Stop before that, with the fix.
        if ! ls "$dir"/.claude-plugin/types/claude-code/* >/dev/null 2>&1; then
            fail "$m has no mod types in $dir/.claude-plugin/types (ignored by git; in a fresh worktree copy them from the main working copy)"
        fi
        step "$m: tsc on $(grep -h -m1 -o 'Written by Claude Code [0-9.]*' "$dir"/.claude-plugin/types/*/* 2>/dev/null | head -1)"
        (cd "$dir" && npx -y -p typescript tsc -p .) || fail "$m tsc"
        echo "tsc clean"
    done
}

part_old() {
    for m in $mods; do
        cp -R "$ROOT/experiments/$m" "$tmp/$m" || fail "$m: no copy for $old"
        plugin_test "$m" "$tmp/$m" "$old"
    done
}

parts="line new old"
for p in $parts; do
    ( "part_$p" ) >"$tmp/$p.log" 2>&1 &
    eval "pid_$p=$!"
done
red=""
for p in $parts; do
    eval "wait \$pid_$p" || red="$red $p"
    cat "$tmp/$p.log"
done
if [ -n "$red" ]; then
    echo >&2
    grep -h '^version-gate: RED' "$tmp"/*.log >&2 || echo "version-gate: RED — part$red ended without a word" >&2
    exit 1
fi

# How much there is to read: on 22.12 the 160 notes of 2.1.354 were read for the
# new models only, and the one that broke the line's effort check was missed.
notes=$(awk -v v="## $new" '$0 == v {on = 1; next} /^## /{on = 0} on && /^- /{n++} END {print n + 0}' "$HOME/.claude/cache/changelog.md" 2>/dev/null)
echo
echo "notes of $new: ${notes:-0} — read every one; DEVLOG names what each group means for the line and the mods"
echo "version-gate: green on $new (old: $old)"
