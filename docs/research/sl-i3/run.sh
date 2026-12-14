#!/bin/bash
# Sl-I3: one command, under nice (the Mac is loaded). First the Sl-I1 chain (data.json, k.json,
# replay*.json: the archive up to its CUTOFF and the frozen points, so the numbers repeat), then the
# ways to forecast and the ranges on the same hours, then G2 out of sample, then the sensitivity of
# the synthetic weeks (25.11, 02.12) to their dollars a point.
#   bash docs/research/sl-i3/run.sh [OUT]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$(mktemp -d)}"
mkdir -p "$OUT"
if pgrep -x CptHost >/dev/null; then echo "a meeting is on (CptHost): run later" >&2; exit 1; fi
N="nice -n 20"
bash "$HERE/../sl-i1/run.sh" "$OUT" > "$OUT/sl-i1.log"
cd "$HERE"
$N python3 -I methods.py "$OUT" replay.json
$N python3 -I g2.py "$OUT"
for k in 23.9 28.7; do
  echo "### K_SYN $k: the synthetic weeks at another price of a point (section 1, the rolling ranges, the signal)"
  $N python3 -I methods.py "$OUT" "replay-k$k.json" > "$OUT/methods-k$k.md"
  sed -n '/^## 1\./,/^by window day/p' "$OUT/methods-k$k.md" | grep -E '^\|'
  grep -E '^\| (по скользящим началам, 10–90 %|то же, 5–95 %|код: 72 ч|Г1) \|' "$OUT/methods-k$k.md"
  echo
done
echo "OUT=$OUT"
