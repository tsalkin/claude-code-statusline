#!/bin/bash
# test-one.sh — one test file of a mod, for the red–green step and the reverse
# step, without the whole set (`claude plugin test` runs every *.test.ts and has
# no filter).
#
#   scripts/test-one.sh <mod dir> <file.test.ts> [version]
#   scripts/test-one.sh experiments/statusline-band store-refused.test.ts
#
# The mod is copied to a throwaway folder with that one test file, then
# `claude plugin test` and `claude plugin validate --strict` run there on the
# newest installed binary (or the one named). validate type-checks the test
# file too: a mock of an engine event spelled from memory (CANI 06.12: the
# store mocks read `e.options.isVersioned`, the event has `e.isVersioned`, so
# the versioned path was never driven) is red here, not first at the gate.
#
# Exit: 0 both green; 1 a test or validate red; 2 refused (no mod, no file,
# no binary).
#
# ⚙ Мак — the macOS binary, as version-gate.sh; one file is seconds, but not
# during a meeting or a recording all the same (`~/.claude/shared/bin/meeting-busy.sh`
# answers; the open Zoom app is no meeting), under `nice -n 20` (fleet rule 1937).
#
# SPDX-License-Identifier: MIT

set -u
mod="${1:-}" file="${2:-}"
[ -n "$mod" ] && [ -n "$file" ] || { echo "usage: scripts/test-one.sh <mod dir> <file.test.ts> [version]" >&2; exit 2; }
[ -d "$mod/.claude-plugin" ] || { echo "test-one: $mod is not a mod folder" >&2; exit 2; }
[ -f "$mod/hooks/$file" ] || { echo "test-one: no $mod/hooks/$file" >&2; exit 2; }

versions="$HOME/.local/share/claude/versions"
v="${3:-$("$(dirname "$0")/cc-versions.sh" | tail -1)}"
bin="$versions/$v"
[ -x "$bin" ] || { echo "test-one: no binary $bin" >&2; exit 2; }

tmp=$(mktemp -d "${TMPDIR:-/tmp}/test-one.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
cp -R "$mod/." "$tmp/"
find "$tmp" \( -name '*.test.ts' -o -name '*.test.tsx' \) ! -name "$file" -delete

red=0
echo "== $file: plugin test on $v"
(cd "$tmp" && nice -n 20 "$bin" plugin test) || red=1
echo "== $file: validate --strict on $v"
out=$(cd "$tmp" && nice -n 20 "$bin" plugin validate --strict . 2>&1) || { red=1; printf '%s\n' "$out" | grep -E 'TS[0-9]+|✘|warning' >&2; }
# One file green says nothing of the others: a hook they share went red at the gate (24.12).
[ "$red" = 0 ] && echo "test-one: green — this file only; before the gate the whole mod, ~20 s: (cd $mod && nice -n 20 $bin plugin test)" || echo "test-one: RED"
exit "$red"
