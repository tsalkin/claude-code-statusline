#!/usr/bin/env python3
"""The three weights of the weekly limit against every closed week in the store, through the half-count offer.

`kfit.py` fits two weeks and knows no offer. Here a dollar spent inside the offer (22.12 03:00 - 04.01 08:00
GMT+8, `hooks/offers.ts`) counts by half, so the points stay as read and no point is doubled.
Prints: the weights in use (scripts/limit-weights.py) checked on each week, the weights fitted on all weeks
and on each pair with the third left out, and dollars per point before and inside the offer, 5.6 apart.

  python3 -I docs/research/sl-i1/weights.py          reads the live store and the spend archive, writes nothing
"""
import bisect
import glob
import importlib.util
import json
import os
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
TZ = timezone(timedelta(hours=8))
WEEK = 7 * 24 * 3_600_000


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


prep = load("prep", os.path.join(HERE, "prep.py"))
kfit = load("kfit", os.path.join(HERE, "kfit.py"))
lw = load("lw", os.path.join(HERE, "../../../scripts/limit-weights.py"))
USED = (lw.K_NON_FABLE, lw.K_FABLE, lw.K_CACHE_READ)
ms = lambda *a: int(datetime(*a, tzinfo=TZ).timestamp() * 1000)
OFFER = (ms(2026, 12, 22, 3), ms(2027, 1, 4, 8))
fmt = lambda t: datetime.fromtimestamp(t / 1000, TZ).strftime("%d.%m %H:%M")


def main():
    cfg = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    store, = glob.glob(os.path.join(cfg, "plugins/store/pace-band_inline-*.json"))
    weeks = json.load(open(store))["pace:seven_day:weeks"]
    begin = min(w["resetsAt"] for w in weeks) - WEEK
    rows, unpriced = [], {}
    for fn in glob.glob(os.path.join(cfg, "pace-band/spend/*.jsonl")):
        for line in open(fn):
            r = json.loads(line)
            t = prep.ts_ms(r["ts"])
            if t < begin:
                continue
            usd, read = prep.cost(r)
            if usd is None:
                unpriced[r["model"]] = unpriced.get(r["model"], 0) + 1
                continue
            rows.append((t, usd, read, "fable" in r["model"], r["model"].endswith("5-6")))
    if unpriced:
        raise SystemExit(f"no price for {unpriced}: add the model to PRICES in prep.py")
    rows.sort()
    ts = [r[0] for r in rows]
    cum, raw = [(0.0, 0.0, 0.0)], [(0.0, 0.0)]
    for t, usd, read, fable, new in rows:
        k = 0.5 if OFFER[0] <= t < OFFER[1] else 1.0
        a, b, c = cum[-1]
        cum.append((a + (0 if fable else (usd - read) * k), b + ((usd - read) * k if fable else 0), c + read * k))
        raw.append((raw[-1][0] + usd, raw[-1][1] + (usd if new else 0)))
    at = lambda s, t: s[bisect.bisect_right(ts, t)]

    data = []
    for w in sorted(weeks, key=lambda w: w["resetsAt"]):
        s0 = at(cum, w["resetsAt"] - WEEK)
        seen = kfit.first_sightings([{"t": p["t"], "demand": p["used"] + (w.get("returned") or 0)} for p in w["points"]])
        data.append((w["resetsAt"], [([x - y for x, y in zip(at(cum, p["t"]), s0)], p["demand"], p["t"]) for p in seen]))

    def misses(ks, pts):  # one free offset, as in kfit
        e = [d - sum(x / k for x, k in zip(xs, ks)) for xs, d, _ in pts]
        m = sum(e) / len(e)
        r = [abs(v - m) for v in e]
        return f"offset {m:+.2f}, |miss| mean {sum(r) / len(r):.2f}, worst {max(r):.2f}"

    def fitted(sel):
        A = [xs + [float(i == j) for j in range(len(sel))] for i, (_, pts) in enumerate(sel) for xs, _, _ in pts]
        return [1 / c for c in kfit.solve(A, [d for _, pts in sel for _, d, _ in pts])[:3]]

    show = lambda ks: " / ".join(f"{k:.1f}" for k in ks)
    print(f"weights in use, non-Fable / Fable / cache read: {show(USED)}")
    for reset, pts in data:
        x = pts[-1][0]
        print(f"  week reset {fmt(reset)}: {len(pts)} sightings, last {pts[-1][1]} at {fmt(pts[-1][2])}; "
              f"dollars counted {x[0]:.0f} / {x[1]:.0f} / {x[2]:.0f}; {misses(USED, pts)}")
    ks = fitted(data)
    print(f"fitted on all {len(data)}: {show(ks)}; " + "; ".join(f"{fmt(r)[:5]} {misses(ks, p)}" for r, p in data))
    for i, (reset, pts) in enumerate(data):
        ks = fitted(data[:i] + data[i + 1:])
        print(f"fitted without {fmt(reset)[:5]}: {show(ks)}; on the week left out {misses(ks, pts)}")
    for reset, pts in data:
        for name, sel in (("before the offer", [p for p in pts if p[2] < OFFER[0]]), ("inside it", [p for p in pts if p[2] >= OFFER[0]])):
            if len(sel) > 2 and reset > OFFER[0]:
                (a, a6), (b, b6) = at(raw, sel[0][2]), at(raw, sel[-1][2])
                d = sel[-1][1] - sel[0][1]
                print(f"week {fmt(reset)[:5]}, {name}: {(b - a) / d:.1f} list dollars a point over {d} points, "
                      f"5.6 models {100 * (b6 - a6) / (b - a):.0f} % of the dollars; {misses(USED, sel)}")


if __name__ == "__main__":
    main()
