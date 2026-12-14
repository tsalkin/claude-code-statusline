#!/usr/bin/env python3
"""Sl-I3, G2 out of sample: dollars -> points by composition, the prices fitted on one real week and
the residual measured on the other (Sl-I1 fitted both weeks at once: 5 numbers on 2 weeks).

Two models of demand (used + returned) at the first sighting of each value:
  one K        demand = usd / K + offset
  composition  demand = x1/K1 + x2/K2 + x3/K3 + offset; x1 non-Fable dollars less cache reads,
               x2 Fable dollars less cache reads, x3 cache reads of every model
The offset of the scored week is a nuisance (where the window's first reading fell): it is shown both
re-estimated on the scored week (its mean residual: prices alone are carried over) and left at zero.
Also the same split inside a week: fitted before its reset key, scored after it.

  python3 -I g2.py OUT_DIR
"""
import bisect
import json
import os
import sys

HOUR = 3_600_000
WEEK = 7 * 24 * HOUR


def first_sightings(points):
    seen = []
    for p in points:
        if not seen or p["demand"] > seen[-1]["demand"]:
            seen.append(p)
    return seen


def solve(A, y):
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


def stats(res):
    return sum(map(abs, res)) / len(res), max(map(abs, res))


def main(out):
    d = json.load(open(os.path.join(out, "data.json")))
    kj = json.load(open(os.path.join(out, "k.json")))
    ts = [r[0] for r in d["resp"]]
    fable = d["models"].index("claude-fable-5-2")
    parts = [[0.0, 0.0, 0.0]]
    for r in d["resp"]:
        x = list(parts[-1])
        x[1 if r[3] == fable else 0] += r[1] - r[4]
        x[2] += r[4]
        parts.append(x)
    P = lambda t: parts[bisect.bisect_right(ts, t)]
    weeks = {}
    for w in d["weeks"]:
        start = w["resetsAt"] - WEEK
        s0 = P(start)
        seen = first_sightings(w["points"])
        name = {"pace:seven_day:prev": "09.12", "pace:seven_day": "16.12"}[w["key"]]
        weeks[name] = {"X": [[a - b for a, b in zip(P(p["t"]), s0)] for p in seen], "y": [p["demand"] for p in seen],
                       "t": [p["t"] for p in seen], "key_t": kj["weeks"][str(w["resetsAt"])]["key_t"]}

    def fit(X, y, comp):
        A = [(r if comp else [sum(r)]) + [1.0] for r in X]
        return solve(A, y)

    def resid(coef, X, y, comp, refit):
        A = [(r if comp else [sum(r)]) for r in X]
        raw = [v - sum(c * a for c, a in zip(coef[:-1], r)) for r, v in zip(A, y)]
        off = sum(raw) / len(raw) if refit else 0.0
        return [e - off for e in raw]

    print("## G2 out of sample: |residual| of demand, points (mean / max)\n")
    print("| подбор → проверка | одна цена K: в подборе | одна цена: проверка, сдвиг свой | одна цена: проверка, сдвиг 0 | "
          "состав (3 цены): в подборе | состав: проверка, сдвиг свой | состав: проверка, сдвиг 0 | цены состава, $ за пункт |")
    print("|---|---|---|---|---|---|---|---|")
    out_rows = {}

    def line(label, Xa, ya, Xb, yb):
        cells = []
        for comp in (False, True):
            c = fit(Xa, ya, comp)
            ins = stats([v - sum(k * a for k, a in zip(c, (r if comp else [sum(r)]) + [1.0])) for r, v in zip(Xa, ya)])
            o1 = stats(resid(c, Xb, yb, comp, True))
            o0 = stats(resid(c, Xb, yb, comp, False))
            cells += [f"{ins[0]:.2f} / {ins[1]:.2f}", f"{o1[0]:.2f} / {o1[1]:.2f}", f"{o0[0]:.2f} / {o0[1]:.2f}"]
            out_rows.setdefault(label, {})["composition" if comp else "one K"] = {"in": ins, "out_refit": o1, "out_zero": o0}
            if comp:
                ks = " / ".join(f"{1 / k:.1f}" if abs(k) > 1e-9 else "∞" for k in c[:3])
            else:
                k1 = 1 / c[0]
        print(f"| {label} | " + " | ".join(cells) + f" | {ks} (одна цена {k1:.1f}) |")

    a, b = weeks["09.12"], weeks["16.12"]
    line("09.12 → 16.12", a["X"], a["y"], b["X"], b["y"])
    line("16.12 → 09.12", b["X"], b["y"], a["X"], a["y"])
    for nm, w in weeks.items():
        kt = w["key_t"]
        pre = [i for i, t in enumerate(w["t"]) if t < kt]
        post = [i for i, t in enumerate(w["t"]) if t >= kt]
        if len(pre) >= 6 and len(post) >= 6:
            sel = lambda ix, v: [v[i] for i in ix]
            line(f"{nm}: до ключа → после", sel(pre, w["X"]), sel(pre, w["y"]), sel(post, w["X"]), sel(post, w["y"]))
    print()
    json.dump(out_rows, open(os.path.join(out, "sl-i3-g2.json"), "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
