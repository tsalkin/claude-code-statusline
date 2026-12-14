#!/usr/bin/env python3
"""Sl-I1, step 5: candidate improvements, scored on the same hours as the code's forecast.

All in points of demand (used + returned), error = forecast - fact at the reset (to now for the
current week). Each candidate uses only what was known at the hour (past weeks are finished ones).

  r72      the code (usualRate, 72 h): the baseline
  H1 prof  r72 re-weighted by the window-day profile of past weeks: the next hours are expected at
           their day's share, not at the last 72 hours' average (d2-d3 light, d4-d7 heavy)
  H2 last  last week's shape at this week's level: D(h) * Dprev(T - 7d) / Dprev(h - 7d)
           (r72 where last week had under 5 points at that hour)
  H2b mix  the mean of r72 and H2
  H3       the range: half-width by window day from the other finished weeks (leave one week out),
           at the 80th percentile of |error|; and an asymmetric one from their 10th/90th signed errors

  python3 -I hypotheses.py OUT_DIR [replay.json]
"""
import json
import os
import statistics as st
import sys

HOUR = 3_600_000
DAY = 24 * HOUR
WEEK = 7 * DAY
FIN = ["25.11", "02.12", "09.12"]
CUR = "16.12 (to now)"


def mae(xs):
    return sum(map(abs, xs)) / len(xs) if xs else float("nan")


def q(xs, p):
    xs = sorted(xs)
    if not xs:
        return float("nan")
    i = p * (len(xs) - 1)
    lo = int(i)
    return xs[lo] + (xs[min(lo + 1, len(xs) - 1)] - xs[lo]) * (i - lo)


def main(out, name):
    rp = json.load(open(os.path.join(out, name)))
    rows = rp["rows"]
    by = {}
    for r in rows:
        by.setdefault(r["week"], {})[r["h"]] = r
    meta = {p["name"]: p for p in rp["plans"]}

    def D(week, t):
        """Demand of a week's window at t (hour grid): 0 at its start, the last known after."""
        m = by[week]
        start = meta[week]["resetsAt"] - WEEK
        if t <= start:
            return 0.0
        hs = [h for h in m if h <= t]
        return m[max(hs)]["D"] if hs else 0.0

    def shares(week):
        start = meta[week]["resetsAt"] - WEEK
        T = meta[week]["target"]
        ends = [D(week, start + d * DAY) if d < 7 else T for d in range(0, 8)]
        return [(ends[d + 1] - ends[d]) / T for d in range(7)]

    prev_of = {"02.12": "25.11", "09.12": "02.12", CUR: "09.12"}
    past_of = {"02.12": ["25.11"], "09.12": ["25.11", "02.12"], CUR: FIN}
    res = {}
    for week in ["02.12", "09.12", CUR]:
        start = meta[week]["resetsAt"] - WEEK
        prof = [st.mean(s) for s in zip(*[shares(w) for w in past_of[week]])]

        def wt(t):  # profile weight of the hour starting at t, in its own window
            k = int(((t - start) % WEEK) // DAY)
            return prof[k] / 24

        pw = prev_of[week]
        for h, r in sorted(by[week].items()):
            if r["usual"] is None or r["usualFrom"] != "usual":
                continue
            T = r["targetAt"]
            L = (T - h) / HOUR
            fact = r["target"]
            e72 = r["D"] + r["usual"] * L - fact
            fut = sum(wt(t) for t in range(h, int(T), HOUR))
            past = sum(wt(t) for t in range(h - 72 * HOUR, h, HOUR))
            h1 = r["D"] + r["usual"] * 72 * fut / past - fact if past > 0 else e72
            a, b = D(pw, h - WEEK), D(pw, T - WEEK)
            h2 = (r["D"] * b / a - fact) if a >= 5 else e72
            res.setdefault(week, []).append({"day": min(7, int(r["elapsedH"] // 24) + 1), "r72": e72, "H1 prof": h1,
                                             "H2 last": h2, "H2b mix": (e72 + h2) / 2, "spread": r["spread"]})

    cands = ["r72", "H1 prof", "H2 last", "H2b mix"]
    print("## Candidates, mean |error| d1–d6 (points of demand)\n")
    print("| способ | 02.12 | 09.12 | новые вместе | смещение (новые) | текущая неделя (на «сейчас») |")
    print("|---|---|---|---|---|---|")
    for c in cands:
        e = {w: [x[c] for x in res[w] if x["day"] <= 6] for w in res}
        new = e["02.12"] + e["09.12"]
        print(f"| {c} | {mae(e['02.12']):.1f} | {mae(e['09.12']):.1f} | {mae(new):.1f} | {st.mean(new):+.1f} | {mae(e[CUR]):.1f} |")
    print()

    # H3: the range, leave one finished week out (all three finished weeks, the code's own errors)
    errs = {}
    for r in rows:
        if r["week"] in FIN and r["usualFrom"] == "usual":
            d = min(7, int(r["elapsedH"] // 24) + 1)
            errs.setdefault(r["week"], []).append((d, r["D"] + r["usual"] * (r["targetAt"] - r["h"]) / HOUR - r["target"], r["spread"]))
    print("## H3: the range at the reset, leave one week out (code 72 h)\n")
    print("| проверяемая неделя | сейчас ±11/8/6: покрыто | ±по 80-му процентилю: покрыто, ср. ширина | асимм. 10–90 %: покрыто, ср. ширина |")
    print("|---|---|---|---|")
    for w in FIN:
        others = [x for o in FIN if o != w for x in errs[o]]
        cov0 = cov1 = cov2 = 0
        w1 = w2 = 0.0
        n = 0
        for d, e, s in errs[w]:
            if s is None:
                continue
            n += 1
            od = [x[1] for x in others if x[0] == d]
            half = q([abs(x) for x in od], 0.8)
            lo, hi = q(od, 0.1), q(od, 0.9)
            cov0 += abs(e) <= s
            cov1 += abs(e) <= half
            # forecast P, fact F = P - e; the range [P - hi, P - lo] holds F when lo <= e <= hi
            cov2 += lo <= e <= hi
            w1 += 2 * half
            w2 += hi - lo
        print(f"| {w} | {100 * cov0 / n:.0f} % | {100 * cov1 / n:.0f} %, {w1 / n:.0f} п. | {100 * cov2 / n:.0f} %, {w2 / n:.0f} п. |")
    print()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".", sys.argv[2] if len(sys.argv) > 2 else "replay.json")
