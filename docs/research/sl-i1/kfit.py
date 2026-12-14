#!/usr/bin/env python3
"""Sl-I1, step 1b: dollars per point of the weekly window (K) from the real points.

For each real week in the store: the first sighting of each demand value (used + returned) against
the archive's cumulative list-price dollars since the window began. Fit demand = usd / K + b by least
squares; residuals; K before and after the reset key; K by day of the window; K without Fable.
Writes OUT/k.json (K per week and pooled) for the later steps.

  python3 -I kfit.py OUT_DIR
"""
import bisect
import json
import os
import sys
from datetime import datetime, timedelta, timezone

HOUR = 3_600_000
DAY = 24 * HOUR
WEEK = 7 * DAY
TZ = timezone(timedelta(hours=8))


def fmt(ms):
    return datetime.fromtimestamp(ms / 1000, TZ).strftime("%d.%m %a %H:%M")


def first_sightings(points):
    seen = []
    for p in points:
        if not seen or p["demand"] > seen[-1]["demand"]:
            seen.append(p)
    return seen


def fit(xs, ys):
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    a = sxy / sxx
    b = my - a * mx
    res = [y - (a * x + b) for x, y in zip(xs, ys)]
    return a, b, res


def main(out_dir):
    d = json.load(open(os.path.join(out_dir, "data.json")))
    resp = d["resp"]
    ts = [r[0] for r in resp]
    cum = [0.0]
    for r in resp:
        cum.append(cum[-1] + r[1])

    def C(t):  # cumulative dollars up to t
        return cum[bisect.bisect_right(ts, t)]

    out = {"weeks": {}}
    pooled_x, pooled_y = [], []
    for w in d["weeks"]:
        start = w["resetsAt"] - WEEK
        seen = first_sightings(w["points"])
        key_t = next((k["t"] for k in w["keys"] if not k.get("held")), None)
        xs = [C(p["t"]) - C(start) for p in seen]
        ys = [p["demand"] for p in seen]
        a, b, res = fit(xs, ys)
        K = 1 / a
        print(f"\n== week reset {fmt(w['resetsAt'])}: {len(w['points'])} points, {len(seen)} first sightings, "
              f"returned {w['returned']}, last demand {seen[-1]['demand']} at {fmt(seen[-1]['t'])}")
        print(f"  usd since start at last sighting {xs[-1]:.0f}; K = {K:.2f} $/pt, offset {b:+.2f} pt; "
              f"|res| mean {sum(map(abs, res)) / len(res):.2f}, max {max(map(abs, res)):.2f} pt")
        # simple ratio K (no offset), as the mod's kOf measures it: first to last sighting
        k_ratio = (xs[-1] - xs[0]) / (ys[-1] - ys[0])
        print(f"  K as kOf (first to last sighting, no offset): {k_ratio:.2f}")
        # by day of the window
        rows = []
        for i in range(7):
            a0, a1 = start + i * DAY, start + (i + 1) * DAY
            sub = [(x, y) for p, x, y in zip(seen, xs, ys) if a0 <= p["t"] < a1]
            if len(sub) >= 2 and sub[-1][1] - sub[0][1] >= 2:
                rows.append(f"d{i + 1} {(sub[-1][0] - sub[0][0]) / (sub[-1][1] - sub[0][1]):.1f}")
        print("  K by day (from first to last sighting inside the day): " + ", ".join(rows))
        if key_t is None and w["returned"]:
            # The store's prev week has no key journal (DEVLOG.md:113: key 1 on 07.12 between 05:23 and
            # 06:03, the key reading 0 at 06:03:31): the first reading 0 at or after 06:00 that day.
            key_t = next(p["t"] for p in w["points"] if p["used"] == 0 and fmt(p["t"]).startswith("07.12")
                         and fmt(p["t"])[-5:] >= "06:00")
        if key_t is not None:
            for name, sel in (("before key", lambda t: t < key_t), ("after key", lambda t: t >= key_t)):
                sx = [x for p, x in zip(seen, xs) if sel(p["t"])]
                sy = [y for p, y in zip(seen, ys) if sel(p["t"])]
                if len(sx) >= 3:
                    ka, kb, kr = fit(sx, sy)
                    print(f"  {name} ({fmt(key_t)}): K {1 / ka:.2f}, |res| max {max(map(abs, kr)):.2f}")
        out["weeks"][str(w["resetsAt"])] = {"K": K, "b": b, "k_ratio": k_ratio, "key_t": key_t,
                                            "res_mean": sum(map(abs, res)) / len(res), "res_max": max(map(abs, res)),
                                            "usd": xs[-1], "demand_last": ys[-1]}
        pooled_x += xs
        pooled_y += ys
    # pooled K over both weeks (each week's own offset would be fairer; report both)
    Ks = [v["K"] for v in out["weeks"].values()]
    out["K_mean"] = sum(Ks) / len(Ks)
    print(f"\nK per week {['%.2f' % k for k in Ks]}, mean {out['K_mean']:.2f}; pace:k in the store "
          f"{d['pace_k']['k']:.2f} ({d['pace_k']['from']}, at {fmt(d['pace_k']['at'])}); design 27.11: 27.1")
    components(d, ts, out)
    json.dump(out, open(os.path.join(out_dir, "k.json"), "w"), indent=1)


def solve(A, y):
    """Least squares by the normal equations (Gauss-Jordan), no numpy."""
    n = len(A[0])
    M = [[sum(r[i] * r[j] for r in A) for j in range(n)] + [sum(r[i] * v for r, v in zip(A, y))] for i in range(n)]
    for c in range(n):
        p = max(range(c, n), key=lambda i: abs(M[i][c]))
        M[c], M[p] = M[p], M[c]
        for i in range(n):
            if i != c:
                f = M[i][c] / M[c][c]
                M[i] = [a - f * b for a, b in zip(M[i], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]


def components(d, ts, out):
    """Is the weekly point list-price dollars, or do Fable and cache reads weigh differently?
    demand = x1/K1 + x2/K2 + x3/K3 + offset per week; x1 non-Fable dollars less cache reads,
    x2 Fable dollars less cache reads, x3 cache reads of every model."""
    fable = d["models"].index("claude-fable-5-2")
    parts = [[0.0, 0.0, 0.0]]
    for r in d["resp"]:
        x = list(parts[-1])
        x[1 if r[3] == fable else 0] += r[1] - r[4]
        x[2] += r[4]
        parts.append(x)
    P = lambda t: parts[bisect.bisect_right(ts, t)]
    A, y, tags = [], [], []
    weeks = d["weeks"]
    for wi, w in enumerate(weeks):
        start = w["resetsAt"] - WEEK
        s0 = P(start)
        for p in first_sightings(w["points"]):
            x = [a - b for a, b in zip(P(p["t"]), s0)]
            A.append(x + [1.0 if wi == j else 0.0 for j in range(len(weeks))])
            y.append(p["demand"])
            tags.append(wi)
    print("\n== components (both real weeks, one offset per week)")
    for name, cols in (("one K (list price)", None), ("non-Fable / Fable / cache reads", [0, 1, 2])):
        if cols is None:
            A2 = [[r[0] + r[1] + r[2]] + r[3:] for r in A]
        else:
            A2 = A
        coef = solve(A2, y)
        res = [v - sum(c * a for c, a in zip(coef, r)) for r, v in zip(A2, y)]
        ks = ", ".join(f"{1 / c:.1f}" if abs(c) > 1e-9 else "inf" for c in coef[: (1 if cols is None else 3)])
        per = [sum(abs(e) for e, t in zip(res, tags) if t == wi) / tags.count(wi) for wi in range(len(weeks))]
        print(f"  {name}: $ per point {ks}; |res| mean {sum(map(abs, res)) / len(res):.2f} "
              f"(weeks {', '.join(f'{x:.2f}' for x in per)}), max {max(map(abs, res)):.2f}")
        out.setdefault("components", {})[name] = {"usd_per_pt": ks, "res_mean": sum(map(abs, res)) / len(res)}
    # shares before and after each key
    for wi, w in enumerate(weeks):
        kt = out["weeks"][str(w["resetsAt"])]["key_t"]
        if kt is None:
            continue
        start = w["resetsAt"] - WEEK
        end = w["points"][-1]["t"]
        a, k, e = P(start), P(kt), P(end)
        pre = [x - y0 for x, y0 in zip(k, a)]
        post = [x - y0 for x, y0 in zip(e, k)]
        sh = lambda v: f"Fable {100 * v[1] / sum(v):.0f} %, cache reads {100 * v[2] / sum(v):.0f} %"
        print(f"  week reset {fmt(w['resetsAt'])}: before the key {sh(pre)}; after {sh(post)}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
