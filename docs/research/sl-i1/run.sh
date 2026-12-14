#!/bin/bash
# Sl-I1: the whole chain, under nice (the Mac is loaded). Data go to OUT (default: a temp folder);
# the numbers repeat: the archive is read up to CUTOFF (prep.py), the store's weeks from
# points-snapshot.json beside this script.
#   bash docs/research/sl-i1/run.sh [OUT]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$(mktemp -d)}"
if pgrep -x CptHost >/dev/null; then echo "a meeting is on (CptHost): run later" >&2; exit 1; fi
N="nice -n 20"
cd "$HERE"
$N python3 -I prep.py "$OUT"
$N python3 -I kfit.py "$OUT"
$N bun run replay.ts "$OUT" 27.1 replay.json
$N python3 -I analyze.py "$OUT" replay.json
$N python3 -I hypotheses.py "$OUT" replay.json
# sensitivity of the synthetic weeks (25.11, 02.12) to K: the two real weeks' K
for k in 23.9 28.7; do
  $N bun run replay.ts "$OUT" "$k" "replay-k$k.json" >/dev/null
  echo "### K_SYN $k"
  $N python3 -I analyze.py "$OUT" "replay-k$k.json" | grep -E '^\| (25\.11|02\.12|09\.12|\*\*новые)|^- новые|facts:' | head -8
  $N python3 -I hypotheses.py "$OUT" "replay-k$k.json" | grep -E '^\| (r72|H1|H2)'
done
echo "OUT=$OUT"
