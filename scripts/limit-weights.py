#!/usr/bin/env python3
"""Weights of the weekly subscription limit: one model response → points of the week (1 point = 1 %).

For the hub's `~/.claude/shared/bin/subscription-usage.py` (hub letter 17.12 `vesa-limita-v-pribor`; the
hub embeds a copy, this file is the source of the numbers). The limit does not weigh an API dollar the
same everywhere: a cache-read dollar weighs far less, a Fable dollar more. Three prices, in API dollars
per point of the week:

    non-Fable   14.1   (13.6–18.1 across the checks)
    Fable        7.6   ( 8.0–8.5 week by week; 7.6 is the fit on both weeks together)
    cache read 271.7   (56–738: "almost free", the data cannot pin it closer)

Fitted (Sl-I1, `docs/research/2026-12-14_sl-i1_forecast-accuracy.md`, section 1, `kfit.py`) on the
owner's weekly gauge, weeks reset 09.12 and 16.12, gauge points up to 15.12 00:54 GMT+8, against
151 094 priced responses; API prices of 03.11 (Opus 5.5 4/20, cache read 0.20, cache write 1 h 8).
Residual: one price for all — 4.2 points mean, 9.3 worst; these three — 0.5 and 2.0; on a week the fit
did not see — 1.0–1.4 (Sl-I3, `docs/research/2026-12-15_week-forecast-method_SYNTHESIS.md`, section 5).
Checked 23.12 on the week reset that day (`docs/research/sl-i1/weights.py`): kept, 0.7 points mean with the
week's own offset, 2.1 without it; at the week's end 100.4 foretold, 95 read. Good until the check on the week
reset 30.12, or until Anthropic changes prices or limits. Inside the offer of 22.12 03:00 - 04.01 08:00 GMT+8
use counts by half: halve the points.

    scripts/limit-weights.py --self-test   three real responses, and one price for all gives other numbers

SPDX-License-Identifier: MIT
"""
import sys

K_NON_FABLE = 14.1
K_FABLE = 7.6
K_CACHE_READ = 271.7


def limit_points(fam, inp, out, cr, cw, prices):
    """Points of the week for one response.

    fam: model family ("opus", "sonnet", "haiku", "fable"); inp, out, cr, cw: input, output, cache-read
    and cache-write tokens from `message.usage`; prices: ($ per million) input, output, cache read,
    cache write — the tuple `PRICES[fam]` of subscription-usage.py.
    """
    pi, po, pr, pw = prices
    rest = (inp * pi + out * po + cw * pw) / 1e6
    return rest / (K_FABLE if fam == "fable" else K_NON_FABLE) + cr * pr / 1e6 / K_CACHE_READ


# Real responses from the transcripts (numbers only), with points worked out by hand.
CASES = [
    # Opus 5.5, main session, long context read from the cache (01.12)
    ("opus", 2, 527, 577_490, 2_450, (4.0, 20.0, 0.20, 8.0), 0.0025633),
    # Fable 5.2 executor (03.12)
    ("fable", 2, 4_564, 112_622, 24_650, (8.0, 40.0, 0.20, 16.0), 0.0760009),
    # Opus 5.5, the whole context written to the cache again after a pause (01.12)
    ("opus", 2, 346, 26_207, 540_799, (4.0, 20.0, 0.20, 8.0), 0.3073468),
]
ONE_PRICE = 28.75  # $ per point: the hub's calibration of 17.12, $2 875 = 100 %


def self_test():
    for fam, inp, out, cr, cw, prices, want in CASES:
        got = limit_points(fam, inp, out, cr, cw, prices)
        if abs(got - want) > 1e-6:
            print(f"self-test: {fam} {out}/{cr}/{cw}: {got:.7f}, want {want:.7f}", file=sys.stderr)
            return 1
        pi, po, pr, pw = prices
        one = (inp * pi + out * po + cr * pr + cw * pw) / 1e6 / ONE_PRICE
        if abs(one - want) / want < 0.3:
            print(f"self-test: {fam}: one price gives {one:.7f}, too close to {want:.7f}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    if "--self-test" in sys.argv[1:]:
        sys.exit(self_test())
    print(__doc__)
