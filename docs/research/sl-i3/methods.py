#!/usr/bin/env python3
"""Sl-I3: ways to forecast the week's spend and to build an honest range, scored on the Sl-I1 hourly
replay (the same weeks, the same hours, the same measure: points of demand = used + returned).

Reads OUT/data.json and OUT/<replay.json> written by docs/research/sl-i1/run.sh; prints markdown
tables; writes OUT/sl-i3<suffix>.json. Nothing here is fitted on a week it is scored on, unless the
column says "подбор" (in-sample).

Point forecasts (P = demand at the reset; for the current week, at "now", as Sl-I1 did):
  r72        the code: D + rate over the last 72 h x hours left                      (no parameters)
  span X     the same with 24 / 48 / 120 h or the window's own average               (X is a parameter)
  G1 mix w   (1-w) r72 + w x last week's shape D x Dprev(T-7d)/Dprev(h-7d); Sl-I1's G1 is w = 0.5
  pickup m   D + last week's remaining increment x (D + m)/(Dprev(h-7d) + m): m = 0 is the
             multiplicative pickup (G1'), m = inf the additive pickup of revenue management
  pace-how   the horizon blend of claudetuner (pace to date, last 24 h, gap to the prior weeks'
             finals), its published coefficients as they are -- nothing fitted on these weeks
  shrink     claude-code-usage-quota-mod: the window's own rate shrunk to the median final of up to 8
             past windows, weight elapsed/(elapsed + 0.25 window) (hooks/register.tsx:99 at 5444bb3,
             MIT, Copyright (c) 2026 Anant Raghunath) -- its constants as they are
  day-factor r72 x the median ratio (fact increment / r72 increment) of the same window day in
             the training weeks
  rolling    r72 x the median of the same ratio over every earlier hour of the dollar archive
             taken as a forecast origin with the same horizon (strictly the past: prequential)

Ranges (target 80 %: the 10th-90th percentile), around a point forecast:
  code       +-11 / 8 / 6 by window day (spreadOf)
  abs-day    +- the 80th percentile of |error| of the same window day in the training weeks (Sl-I1 G3)
  asym-day   the 10th..90th percentile of the signed error of the same window day (Sl-I1 G3)
  ratio-day  D + increment x [q10, q90] of the ratio fact/forecast increment, same window day
  var-L      claumon's form: error variance = a L + b L^2 fitted on the training weeks, +-1.2816 sd,
             the lower edge not below D
  rolling    D + r72 increment x [q10, q90] of the rolling-origin ratio (strictly the past)

The coefficient tables P7_FLAT / P7_FLAT_WARN are the numbers of claudetuner, ui/diurnal.js
(P7_COEF_FLAT, P7_COEF_FLAT_WARN) at commit c0c6d16, MIT License, Copyright (c) 2025-2026
Claude Tuner Contributors. Used here without its activity curve and without its saturation at the
cap (demand has no cap), which is a departure from the validated model.

  python3 -I methods.py OUT_DIR [replay.json]
"""
import bisect
import json
import os
import statistics as st
import sys
from datetime import datetime, timedelta, timezone

HOUR = 3_600_000
DAY = 24 * HOUR
WEEK = 7 * DAY
TZ = timezone(timedelta(hours=8))
FIN = ["25.11", "02.12", "09.12"]
NEW = ["02.12", "09.12"]
CUR = "16.12 (to now)"
WEEKS = FIN + [CUR]
ORDER = ["04.11", "11.11", "18.11", "25.11", "02.12", "09.12", CUR]
PREV = {"25.11": "18.11", "02.12": "25.11", "09.12": "02.12", CUR: "09.12"}
# Finals of the weeks before the archive, by reset date (docs/PACE-SPEED-DESIGN.md:11, 27.11:
# "Weeks grow: 26 -> 22 -> 44 -> 66%", windows starting 28.10, 04.11, 11.11, 18.11).
DOC_FINALS = {"04.11": 26.0, "11.11": 22.0, "18.11": 44.0}
ARCH0 = int(datetime(2026, 11, 13, 23, 0, tzinfo=TZ).timestamp() * 1000)  # the archive's first hour
Z80 = 1.2816

# [hoursToReset, a(pace), b(recent 24 h), c(prior gap), d(has prior), e(intercept)]
P7_FLAT = [
    [6, 0.159, 0.542, 0.0074, -0.05, 0.0193], [12, 0.194, 0.553, 0.0217, -0.128, -0.0242],
    [24, 0.319, 0.582, 0.0883, -0.333, 0.0853], [48, 0.614, 0.39, 0.134, -0.615, 0.14],
    [72, 0.766, 0.235, 0.259, -2.01, 0.83], [96, 0.852, 0.112, 0.328, -4.07, 2.67],
    [120, 0.63, 0.229, 0.412, -7.59, 6.13], [144, 0.216, 0.216, 0.703, -21.2, 22.0],
    [152, 0.124, 0.124, 0.82, -22.1, 23.7], [160, 0.0535, 0.0535, 0.916, -37.9, 40.5],
    [166, 0.024, 0.024, 0.959, -41.1, 44.5],
]
P7_FLAT_WARN = [  # tau = 0.65: claudetuner's "likely to hit the limit" tier
    [6, 0.332, 0.899, 0.0258, -0.113, 0.0734], [12, 0.532, 0.725, 0.0678, -0.245, 0.0341],
    [24, 0.485, 0.746, 0.148, -0.494, 0.32], [48, 0.787, 0.394, 0.282, -1.31, 0.946],
    [72, 0.873, 0.275, 0.336, -3.86, 3.32], [96, 0.912, 0.106, 0.45, -7.84, 7.61],
    [120, 0.641, 0.188, 0.57, -14.3, 15.1], [144, 0.219, 0.219, 0.747, -28.4, 32.9],
    [152, 0.138, 0.138, 0.818, -33.0, 41.1], [160, 0.0647, 0.0647, 0.896, -36.4, 46.1],
    [166, 0.0625, 0.0625, 0.917, -37.9, 48.9],
]


def mae(xs):
    return sum(map(abs, xs)) / len(xs) if xs else float("nan")


def mean(xs):
    return sum(xs) / len(xs) if xs else float("nan")


def q(xs, p):
    xs = sorted(xs)
    if not xs:
        return float("nan")
    i = p * (len(xs) - 1)
    lo = int(i)
    return xs[lo] + (xs[min(lo + 1, len(xs) - 1)] - xs[lo]) * (i - lo)


def coef_at(h, table):
    if h <= table[0][0]:
        return table[0]
    for i in range(1, len(table)):
        if h <= table[i][0]:
            f = (h - table[i - 1][0]) / (table[i][0] - table[i - 1][0])
            return [a + f * (b - a) for a, b in zip(table[i - 1], table[i])]
    return table[-1]


class Ctx:
    def __init__(self, out, name):
        rp = json.load(open(os.path.join(out, name)))
        d = json.load(open(os.path.join(out, "data.json")))
        self.K = rp["K_SYN"]
        # the documented finals are transcript dollars at $27.1 a point: at another K_SYN they scale
        # with the synthetic weeks, or week 25.11 would be measured against a week on another scale
        self.doc = {k: v * 27.1 / self.K for k, v in DOC_FINALS.items()}
        self.meta = {p["name"]: p for p in rp["plans"]}
        self.by = {}
        for r in rp["rows"]:
            self.by.setdefault(r["week"], {})[r["h"]] = r
        self.hs = {w: sorted(m) for w, m in self.by.items()}
        self.ts = [r[0] for r in d["resp"]]
        self.cum = [0.0]
        for r in d["resp"]:
            self.cum.append(self.cum[-1] + r[1])
        # week 18.11 (the one before 25.11): the archive starts 13.11 23:00, 2.5 days into it. Its
        # documented final (44) less what the archive holds is spread evenly over the missing days.
        self.r18 = self.meta["25.11"]["resetsAt"] - WEEK
        s18 = self.r18 - WEEK
        part = (self.C(self.r18) - self.C(s18)) / self.K
        self.miss18 = max(0.0, self.doc["18.11"] - part)
        self.part18 = part
        # dense hourly dollars from ARCH0, prefix sums
        last = max(int(k) for k in d["hours"])
        n = (last - ARCH0) // HOUR + 1
        usd = [0.0] * n
        for k, v in d["hours"].items():
            i = (int(k) - ARCH0) // HOUR
            if 0 <= i < n:
                usd[i] = v[0]
        self.S = [0.0]
        for v in usd:
            self.S.append(self.S[-1] + v)
        self.feat = {w: [self.features(r) for _, r in sorted(self.by[w].items()) if r["usualFrom"] == "usual"]
                     for w in WEEKS}

    def C(self, t):
        return self.cum[bisect.bisect_right(self.ts, t)]

    def D(self, week, t):
        """Demand of a week's window at t as the mod could have read it (hour grid, the gauge's cap)."""
        if week == "18.11":
            s = self.r18 - WEEK
            if t <= s:
                return 0.0
            t = min(t, self.r18)
            return self.miss18 * min(1.0, (t - s) / (ARCH0 - s)) + (self.C(t) - self.C(s)) / self.K
        start = self.meta[week]["resetsAt"] - WEEK
        if t <= start:
            return 0.0
        hs = self.hs[week]
        i = bisect.bisect_right(hs, t)
        return self.by[week][hs[i - 1]]["D"] if i else 0.0

    def prior2(self, week, T):
        """The median of the two weeks before, at the phase of T (their finals when T is the reset)."""
        i = ORDER.index(week)
        vals = []
        for k, pw in ((1, ORDER[i - 1]), (2, ORDER[i - 2])):
            vals.append(self.doc[pw] if pw in self.doc and pw != "18.11" else self.D(pw, T - k * WEEK))
        return st.median(vals), vals

    def typical(self, week):
        """The median final of up to 8 windows before, as the mod would have kept them (the gauge's cap)."""
        i = ORDER.index(week)
        vals = [self.doc[pw] if pw in self.doc else self.D(pw, self.meta[pw]["resetsAt"]) for pw in ORDER[max(0, i - 8):i]]
        return st.median(vals)

    def features(self, r):
        week, h, T, D = r["week"], r["h"], r["targetAt"], r["D"]
        L = (T - h) / HOUR
        E = r["elapsedH"]
        pw = PREV[week]
        t0 = max(h - 24 * HOUR, r["start"])
        span = (h - t0) / HOUR
        prior, _ = self.prior2(week, T)
        return {
            "week": week, "h": h, "T": T, "L": L, "E": E, "D": D, "fact": r["target"],
            "day": min(7, int(E // 24) + 1), "leftReset": r["leftH"], "returned": r["returned"],
            "r72": r["usual"], "r24": r["r24"], "r48": r["r48"],
            "r120": r["r120"] if r["r120"] is not None else r["usual"],
            "win": D / E, "spread": r["spread"],
            "a": self.D(pw, h - WEEK), "b": self.D(pw, T - WEEK),
            "typ": self.typical(week), "pace6": D / max(E, 6.0), "rec6": (D - self.D(week, t0)) / max(span, 6.0), "prior": prior,
        }

    # rolling origins over the dollar archive: fact / (72-h rate x L) for every origin t with t + L <= h
    def rho(self, h, L, since=None):
        Li = max(1, int(round(L)))
        jmax = (h - ARCH0) // HOUR - Li
        jmin = 72 if since is None else max(72, -(-(since - ARCH0) // HOUR) + 72)
        out = []
        for j in range(jmin, jmax + 1):
            past = self.S[j] - self.S[j - 72]
            if past > 0:
                out.append((self.S[j + Li] - self.S[j]) / (past / 72 * Li))
        return out


# ---- point forecasts -------------------------------------------------------------------------
def p_r72(f):
    return f["D"] + f["r72"] * f["L"]


def p_span(x):
    return lambda f: f["D"] + f[x] * f["L"]


def p_mult(f):
    return f["D"] * f["b"] / f["a"] if f["a"] >= 5 else p_r72(f)


def p_mix(w):
    return lambda f: (1 - w) * p_r72(f) + w * p_mult(f)


def p_pick(m):
    def f_(f):
        rem = max(0.0, f["b"] - f["a"])
        if m is None:
            return f["D"] + rem
        if f["a"] + m <= 0:
            return p_r72(f)
        return f["D"] + rem * (f["D"] + m) / (f["a"] + m)
    return f_


def p_pacehow(table):
    def f_(f):
        w = coef_at(f["L"], table)
        gap = max(0.0, f["prior"] - f["D"])
        inc = w[1] * f["pace6"] * f["L"] + w[2] * f["rec6"] * f["L"] + w[3] * gap + w[4] + w[5]
        return f["D"] + max(0.0, inc)
    return f_


def p_shrink(f):
    w = f["E"] / (f["E"] + 0.25 * 168)
    return f["D"] + (w * f["win"] + (1 - w) * f["typ"] / 168) * f["L"]


def day_factors(train, base):
    by = {}
    for f in train:
        inc = base(f) - f["D"]
        if inc > 0.5:
            by.setdefault(f["day"], []).append((f["fact"] - f["D"]) / inc)
    return by


def p_dayfactor(train, base=p_r72):
    by = day_factors(train, base)
    return lambda f: f["D"] + (base(f) - f["D"]) * (st.median(by[f["day"]]) if by.get(f["day"]) else 1.0)


def p_rolling(ctx, minimum=24):
    def f_(f):
        rs = ctx.rho(f["h"], f["L"])
        return f["D"] + f["r72"] * f["L"] * (st.median(rs) if len(rs) >= minimum else 1.0)
    return f_


# ---- ranges: each returns (lo, hi) or None ---------------------------------------------------
def r_code(base):
    return lambda f: None if f["spread"] is None else (base(f) - f["spread"], base(f) + f["spread"])


def r_absday(train, base):
    by = {}
    for f in train:
        by.setdefault(f["day"], []).append(abs(base(f) - f["fact"]))
    half = {d: q(v, 0.8) for d, v in by.items()}
    return lambda f: (base(f) - half[f["day"]], base(f) + half[f["day"]]) if f["day"] in half else None


def r_asymday(train, base):
    by = {}
    for f in train:
        by.setdefault(f["day"], []).append(base(f) - f["fact"])
    qs = {d: (q(v, 0.1), q(v, 0.9)) for d, v in by.items()}
    # the fact F = P - e lies in [P - e90, P - e10]
    return lambda f: (base(f) - qs[f["day"]][1], base(f) - qs[f["day"]][0]) if f["day"] in qs else None


def r_ratioday(train, base):
    by = day_factors(train, base)
    qs = {d: (q(v, 0.1), q(v, 0.9)) for d, v in by.items()}

    def f_(f):
        inc = base(f) - f["D"]
        if f["day"] not in qs:
            return None
        lo, hi = qs[f["day"]]
        return (f["D"] + max(inc, 0.0) * lo, f["D"] + max(inc, 0.0) * hi)
    return f_


def r_varL(train, base):
    # claumon calibration.go fitNoiseRegression: e^2 = a L + b L^2, weights 1/L^2
    n = sx = sxx = szx = sz = 0.0
    for f in train:
        x, z = f["L"], (base(f) - f["fact"]) ** 2
        if x <= 0:
            continue
        n += 1
        sx += x
        sxx += x * x
        szx += z / x
        sz += z
    det = n * sxx - sx * sx
    a = (szx * sxx - sz * sx) / det if det else 0.0
    b = (n * sz - sx * szx) / det if det else 0.0
    a, b = max(a, 0.0), max(b, 0.0)

    def f_(f):
        half = Z80 * (a * f["L"] + b * f["L"] ** 2) ** 0.5
        return (max(f["D"], base(f) - half), base(f) + half)
    f_.ab = (a, b)
    return f_


def r_rolling(ctx, minimum=24, lo=0.1, hi=0.9, since=None):
    """since(f): the earliest moment the readings reach back to (None: the whole archive)."""
    def f_(f):
        rs = ctx.rho(f["h"], f["L"], since(f) if since else None)
        if len(rs) < minimum:
            return None
        inc = f["r72"] * f["L"]
        return (f["D"] + inc * q(rs, lo), f["D"] + inc * q(rs, hi))
    return f_


def score_range(rng, feats, days=range(1, 8)):
    """Coverage, mean width and the interval (Winkler) score at 80 %: width + 10 x the miss."""
    n = cov = 0
    width = score = 0.0
    skipped = 0
    for f in feats:
        if f["day"] not in days:
            continue
        r = rng(f)
        if r is None:
            skipped += 1
            continue
        lo, hi = r
        y = f["fact"]
        n += 1
        cov += lo <= y <= hi
        width += hi - lo
        score += (hi - lo) + 10 * max(0.0, lo - y) + 10 * max(0.0, y - hi)
    if n == 0:
        return None
    return {"cov": 100 * cov / n, "width": width / n, "score": score / n, "n": n, "skipped": skipped}


def fmt_r(s):
    return "—" if s is None else f"{s['cov']:.0f} % · {s['width']:.0f} · {s['score']:.0f}"


def errs(p, feats, days=range(1, 7)):
    return [p(f) - f["fact"] for f in feats if f["day"] in days]


def main(out, name):
    ctx = Ctx(out, name)
    F = ctx.feat
    res = {"K_SYN": ctx.K, "point": {}, "tuned": {}, "range": {}, "alarm": {}}
    print(f"# Sl-I3 methods, K_SYN {ctx.K} ({name})\n")
    print(f"week 18.11 (prev of 25.11): the archive holds {ctx.part18:.1f} pt of the documented {ctx.doc['18.11']:.1f}; "
          f"{ctx.miss18:.1f} pt spread over the days before the archive")
    for w in WEEKS:
        _, vals = ctx.prior2(w, ctx.meta[w]["targetAt"])
        print(f"week {w}: fact {ctx.meta[w]['target']:.1f}; prior weeks at the target's phase "
              f"{', '.join(f'{v:.1f}' for v in vals)} (median {st.median(vals):.1f}); hours {len(F[w])}")
    print()

    # ---- 1. parameter-free point forecasts ------------------------------------------------------
    free = [
        ("r72 (код)", p_r72), ("Г1: смесь 72 ч с формой прошлой недели, w = 0,5", p_mix(0.5)),
        ("Г1′: одна форма прошлой недели (умножающий подхват)", p_mult),
        ("складывающий подхват: остаток прошлой недели", p_pick(None)),
        ("смесь по горизонту (коэффициенты claudetuner)", p_pacehow(P7_FLAT)),
        ("то же, квантиль 0,65 (его порог сигнала)", p_pacehow(P7_FLAT_WARN)),
        ("усадка темпа окна к медиане прошлых недель (мод-аналог)", p_shrink),
        ("поправка по скользящим началам (только прошлое)", p_rolling(ctx)),
    ]
    print("## 1. Point forecasts with nothing fitted on these weeks: mean |error| d1–d6, points\n")
    print("| способ | 25.11 (контроль) | 02.12 | 09.12 | новые вместе | смещение (новые) | d1–d3 / d4–d6 (новые) | 16.12 на «сейчас» |")
    print("|---|---|---|---|---|---|---|---|")
    for nm, p in free:
        e = {w: errs(p, F[w]) for w in WEEKS}
        new = e["02.12"] + e["09.12"]
        early = [x for w in NEW for x in errs(p, F[w], range(1, 4))]
        late = [x for w in NEW for x in errs(p, F[w], range(4, 7))]
        res["point"][nm] = {w: mae(e[w]) for w in WEEKS} | {"new": mae(new), "bias": mean(new)}
        print(f"| {nm} | {mae(e['25.11']):.1f} | {mae(e['02.12']):.1f} | {mae(e['09.12']):.1f} | **{mae(new):.1f}** | "
              f"{mean(new):+.1f} | {mae(early):.1f} / {mae(late):.1f} | {mae(e[CUR]):.1f} |")
    print()
    print("by window day, new weeks (02.12 + 09.12), mean |error|:\n")
    print("| способ | d1 | d2 | d3 | d4 | d5 | d6 | d7 |")
    print("|---|---|---|---|---|---|---|---|")
    for nm, p in free:
        cells = [mae([x for w in NEW for x in errs(p, F[w], [d])]) for d in range(1, 8)]
        print(f"| {nm} | " + " | ".join(f"{c:.1f}" for c in cells) + " |")
    print()

    # ---- 2. families with a parameter: fitted on one new week, checked on the other ----------------
    fams = {
        "скорость за X ч": [("24 ч", p_span("r24")), ("48 ч", p_span("r48")), ("72 ч", p_r72), ("120 ч", p_span("r120")),
                            ("средняя окна", p_span("win"))],
        "смесь Г1, вес формы w": [(f"w = {w}", p_mix(w)) for w in (0.0, 0.25, 0.5, 0.75, 1.0)],
        "подхват, m": [("m = 0", p_pick(0.0)), ("m = 5", p_pick(5.0)), ("m = 10", p_pick(10.0)), ("m = 20", p_pick(20.0)),
                       ("m = 50", p_pick(50.0)), ("m = ∞", p_pick(None))],
    }
    print("## 2. Families: the parameter chosen on one new week, checked on the other (mean |error| d1–d6)\n")
    print("| семейство | подбор на 02.12 → лучший | там же (подбор) | на 09.12 (проверка) | подбор на 09.12 → лучший | там же (подбор) | "
          "на 02.12 (проверка) | **проверка вместе** | r72 там же | 25.11 / 16.12 теми же параметрами |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    base_new = mae(errs(p_r72, F["02.12"]) + errs(p_r72, F["09.12"]))
    for fam, opts in fams.items():
        best = {}
        for tr in NEW:
            best[tr] = min(opts, key=lambda o: mae(errs(o[1], F[tr])))
        (na, pa), (nb, pb) = best["02.12"], best["09.12"]
        oos = errs(pa, F["09.12"]) + errs(pb, F["02.12"])
        res["tuned"][fam] = {"02.12->09.12": [na, mae(errs(pa, F["02.12"])), mae(errs(pa, F["09.12"]))],
                             "09.12->02.12": [nb, mae(errs(pb, F["09.12"])), mae(errs(pb, F["02.12"]))], "oos": mae(oos)}
        print(f"| {fam} | {na} | {mae(errs(pa, F['02.12'])):.1f} | {mae(errs(pa, F['09.12'])):.1f} | {nb} | "
              f"{mae(errs(pb, F['09.12'])):.1f} | {mae(errs(pb, F['02.12'])):.1f} | **{mae(oos):.1f}** | {base_new:.1f} | "
              f"{na}: {mae(errs(pa, F['25.11'])):.1f} / {mae(errs(pa, F[CUR])):.1f}; {nb}: {mae(errs(pb, F['25.11'])):.1f} / {mae(errs(pb, F[CUR])):.1f} |")
    # the day factor: 7 numbers from the training week
    pa, pb = p_dayfactor(F["02.12"]), p_dayfactor(F["09.12"])
    oos = errs(pa, F["09.12"]) + errs(pb, F["02.12"])
    res["tuned"]["day factor"] = {"oos": mae(oos)}
    print(f"| поправка 72 ч по дню окна (7 чисел) | — | {mae(errs(pa, F['02.12'])):.1f} | {mae(errs(pa, F['09.12'])):.1f} | — | "
          f"{mae(errs(pb, F['09.12'])):.1f} | {mae(errs(pb, F['02.12'])):.1f} | **{mae(oos):.1f}** | {base_new:.1f} | "
          f"с 02.12: {mae(errs(pa, F['25.11'])):.1f} / {mae(errs(pa, F[CUR])):.1f}; с 09.12: {mae(errs(pb, F['25.11'])):.1f} / {mae(errs(pb, F[CUR])):.1f} |")
    print()
    print("every option of every family, mean |error| d1–d6:\n")
    print("| вариант | 25.11 | 02.12 | 09.12 | 16.12 на «сейчас» |")
    print("|---|---|---|---|---|")
    for fam, opts in fams.items():
        for nm, p in opts:
            print(f"| {fam}: {nm} | " + " | ".join(f"{mae(errs(p, F[w])):.1f}" for w in WEEKS) + " |")
    print()
    # strictly the past: the factor from all the finished weeks before the scored one
    print("the day factor from the weeks before only (as the mod would learn it):\n")
    print("| проверяемая неделя | учится на | r72 | с поправкой |")
    print("|---|---|---|---|")
    for w, tr in (("02.12", ["25.11"]), ("09.12", ["25.11", "02.12"]), (CUR, FIN)):
        p = p_dayfactor([f for t in tr for f in F[t]])
        print(f"| {w} | {', '.join(tr)} | {mae(errs(p_r72, F[w])):.1f} | {mae(errs(p, F[w])):.1f} |")
    print()

    # ---- 3. ranges ---------------------------------------------------------------------------------
    print("## 3. Ranges, target 80 %: covered · mean width, pt · interval score (lower is better), all days of the week\n")
    bases = [("r72 (код)", p_r72), ("Г1 (w = 0,5)", p_mix(0.5)), ("смесь по горизонту", p_pacehow(P7_FLAT))]
    protos = [("02.12 → 09.12", ["02.12"], "09.12"), ("09.12 → 02.12", ["09.12"], "02.12"),
              ("25.11 + 09.12 → 02.12", ["25.11", "09.12"], "02.12"), ("25.11 + 02.12 → 09.12", ["25.11", "02.12"], "09.12"),
              ("02.12 + 09.12 → 25.11", ["02.12", "09.12"], "25.11"), ("три закрытые → 16.12 на «сейчас»", FIN, CUR)]
    makers = [("±11/8/6 (код)", lambda tr, b: r_code(b)), ("± 80-й процентиль |ошибки| по дню", r_absday),
              ("несимметричный 10–90 % ошибки по дню", r_asymday), ("относительный 10–90 % по дню", r_ratioday),
              ("разброс a·L + b·L² (как у claumon)", r_varL)]
    for bn, base in bases:
        print(f"around {bn}:\n")
        print("| диапазон | подбор: три закрытые на самих себе | " + " | ".join(p[0] for p in protos) + " | проверка: среднее покрытие / оценка |")
        print("|---|" + "---|" * (len(protos) + 2))
        fin_all = [f for t in FIN for f in F[t]]
        for mn, mk in makers:
            cells, covs, scs = [], [], []
            ins = score_range(mk(fin_all, base), fin_all)
            res["range"][f"{bn} | {mn} | in-sample"] = ins
            cells.append(fmt_r(ins))
            for pn, tr, te in protos:
                s = score_range(mk([f for t in tr for f in F[t]], base), F[te])
                cells.append(fmt_r(s))
                if s:
                    covs.append(s["cov"])
                    scs.append(s["score"])
                res["range"][f"{bn} | {mn} | {pn}"] = s
            print(f"| {mn} | " + " | ".join(cells) + f" | {mean(covs):.0f} % / {mean(scs):.0f} |")
        print()
    a_, b_ = r_varL([f for t in FIN for f in F[t]], p_mix(0.5)).ab
    print(f"the a L + b L^2 spread around G1 from the three finished weeks: a = {a_:.3f}, b = {b_:.5f}; +-1.2816 sd at "
          + ", ".join(f"{L} h left: {Z80 * (a_ * L + b_ * L * L) ** 0.5:.0f} pt" for L in (144, 96, 48, 24, 12)) + "\n")
    print("rolling origins (strictly the past), around the r72 increment:\n")
    print("| диапазон | 02.12 | 09.12 | 16.12 на «сейчас» | часов без диапазона (мало истории) |")
    print("|---|---|---|---|---|")
    two_weeks = lambda f: f["h"] - f["E"] * HOUR - WEEK  # what the store holds today: this window and the one before
    variants = [("по скользящим началам, 10–90 %", r_rolling(ctx)), ("то же, 5–95 %", r_rolling(ctx, lo=0.05, hi=0.95)),
                ("то же, 0–100 % (все прошлые отношения)", r_rolling(ctx, lo=0.0, hi=1.0)),
                ("10–90 %, история только двух окон (как хранит мод сегодня)", r_rolling(ctx, since=two_weeks))]
    for vn, rr in variants:
        cells = [score_range(rr, F[w]) for w in ("02.12", "09.12", CUR)]
        res["range"][vn] = cells
        print(f"| {vn} | " + " | ".join(fmt_r(s) for s in cells) + " | "
              + ", ".join(str(s["skipped"]) if s else f"все {len(F[w])}" for s, w in zip(cells, ("02.12", "09.12", CUR))) + " |")
    print()
    rr = r_rolling(ctx)
    print("rolling 10–90 % by window day (02.12 + 09.12 + 16.12 to now): covered, mean width, where the fact fell\n")
    print("| день окна | покрыто | средняя ширина | факт ниже / выше диапазона | Г1 внутри диапазона |")
    print("|---|---|---|---|---|")
    for dd in range(1, 8):
        n = c = below = above = g_in = 0
        wd = 0.0
        for w in ("02.12", "09.12", CUR):
            for f in F[w]:
                if f["day"] != dd:
                    continue
                r = rr(f)
                if r is None:
                    continue
                n += 1
                c += r[0] <= f["fact"] <= r[1]
                below += f["fact"] < r[0]
                above += f["fact"] > r[1]
                g_in += r[0] <= p_mix(0.5)(f) <= r[1]
                wd += r[1] - r[0]
        if n:
            print(f"| d{dd} | {100 * c / n:.0f} % | {wd / n:.0f} | {100 * below / n:.0f} % / {100 * above / n:.0f} % | {100 * g_in / n:.0f} % |")
    print()
    print("relative by day around r72, by window day (each finished week from the other two): why a table by day does not carry over\n")
    print("| день окна | покрыто | средняя ширина | q10…q90 множителя прироста (все три закрытые недели) |")
    print("|---|---|---|---|")
    allq = day_factors([f for t in FIN for f in F[t]], p_r72)
    for d in range(1, 8):
        n = c = 0
        wd = 0.0
        for te in FIN:
            rng = r_ratioday([f for t in FIN if t != te for f in F[t]], p_r72)
            s = score_range(rng, F[te], [d])
            if s:
                n += s["n"]
                c += s["cov"] * s["n"] / 100
                wd += s["width"] * s["n"]
        v = allq.get(d, [])
        print(f"| d{d} | {100 * c / n:.0f} % | {wd / n:.0f} | ×{q(v, 0.1):.2f} … ×{q(v, 0.5):.2f} … ×{q(v, 0.9):.2f} |")
    print()

    # ---- 4. the "runs out before the reset" signal ------------------------------------------------
    print("## 4. «Не хватит до сброса»: hours with the signal on, by segment (a week, or its part before / after a reset key)\n")
    segs = []
    for w in WEEKS:
        for after in (False, True):
            fs = [f for f in F[w] if (f["returned"] > 0) == after]
            if not fs:
                continue
            lim = 100 + fs[0]["returned"]
            last = after or not any(f["returned"] > 0 for f in F[w])
            top = max(f["D"] for f in fs)
            if last and w != CUR:
                top = max(top, ctx.meta[w]["target"])
            if last and w == CUR:
                continue  # the current week after its key: the end is not known yet
            truth = top >= lim - 1 or not last
            exh = next((f["h"] for f in fs if f["D"] >= lim - 1), None)
            if exh is None and not last:
                exh = next(f["h"] for f in F[w] if f["returned"] > 0)
            live = [f for f in fs if exh is None or f["h"] < exh]
            segs.append((f"{w}{' после ключа' if after else (' до ключа' if not last else '')}", lim, truth, exh, live))

    def lohi(base, w):
        tr = [f for t in FIN if t != w for f in F[t]]
        return r_ratioday(tr, base)

    rules = [
        ("код: 72 ч", lambda f, w: p_r72(f) >= 100 + f["returned"]),
        ("два окна: 72 ч и 24 ч (SRE)", lambda f, w: p_r72(f) >= 100 + f["returned"] and f["D"] + f["r24"] * f["L"] >= 100 + f["returned"]),
        ("Г1", lambda f, w: p_mix(0.5)(f) >= 100 + f["returned"]),
        ("Г1, удержание 10 п.", lambda f, w: p_mix(0.5)(f) >= 100 + f["returned"]),
        ("смесь по горизонту, медиана", lambda f, w: p_pacehow(P7_FLAT)(f) >= 100 + f["returned"]),
        ("смесь по горизонту, квантиль 0,65", lambda f, w: p_pacehow(P7_FLAT_WARN)(f) >= 100 + f["returned"]),
        ("нижний край диапазона (72 ч, относительный)", lambda f, w: (lohi(p_r72, w)(f) or (0, 0))[0] >= 100 + f["returned"]),
        ("верхний край диапазона (72 ч, относительный)", lambda f, w: (lohi(p_r72, w)(f) or (0, 0))[1] >= 100 + f["returned"]),
    ]
    roll = r_rolling(ctx)
    roll95 = r_rolling(ctx, lo=0.05, hi=0.95)

    def varl(w):
        return r_varL([f for t in FIN if t != w for f in F[t]], p_mix(0.5))

    rules += [
        ("нижний край: Г1 − разброс a·L + b·L² (по другим закрытым неделям)", lambda f, w: varl(w)(f)[0] >= 100 + f["returned"]),
        ("верхний край: Г1 + разброс a·L + b·L²", lambda f, w: varl(w)(f)[1] >= 100 + f["returned"]),
        ("нижний край по скользящим началам, 5–95 %", lambda f, w: (roll95(f) or (0, 0))[0] >= 100 + f["returned"]),
        ("верхний край по скользящим началам, 5–95 %", lambda f, w: (roll95(f) or (0, 0))[1] >= 100 + f["returned"]),
        ("нижний край диапазона по скользящим началам («не хватит» наверняка)", lambda f, w: (roll(f) or (0, 0))[0] >= 100 + f["returned"]),
        ("верхний край диапазона по скользящим началам («может не хватить»)", lambda f, w: (roll(f) or (0, 0))[1] >= 100 + f["returned"]),
    ]
    print("| правило | " + " | ".join(f"{s[0]} ({'кончился' if s[2] else 'хватило'}, {len(s[4])} ч)" for s in segs)
          + " | ложных часов | пропущенных часов |")
    print("|---|" + "---|" * (len(segs) + 2))
    for rn, rule in rules:
        cells = []
        false = miss = 0
        for sn, lim, truth, exh, live in segs:
            w = live[0]["week"] if live else None
            cache = {}
            on = []
            for f in live:
                on.append(bool(rule(f, w)))
            if rn.endswith("удержание 10 п."):
                # on at P >= limit, off only at P < limit - 10 (the SRE reset time, as hysteresis)
                state, held = False, []
                for f in live:
                    pv = p_mix(0.5)(f)
                    lim_f = 100 + f["returned"]
                    state = pv >= lim_f or (state and pv >= lim_f - 10)
                    held.append(state)
                on = held
            k = sum(on)
            flips = sum(1 for a, b in zip(on, on[1:]) if a != b)
            if truth:
                miss += len(on) - k
                first = next((f for f, o in zip(live, on) if o), None)
                lead = (exh - first["h"]) / HOUR if first is not None and exh is not None else 0
                cells.append(f"{k} из {len(on)}, первый за {lead:.0f} ч, смен {flips}")
            else:
                false += k
                cells.append(f"ложно {k} из {len(on)}, смен {flips}")
            del cache
        res["alarm"][rn] = {"false": false, "miss": miss}
        print(f"| {rn} | " + " | ".join(cells) + f" | {false} | {miss} |")
    print()
    suffix = name.replace("replay", "").replace(".json", "")
    json.dump(res, open(os.path.join(out, f"sl-i3{suffix}.json"), "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".", sys.argv[2] if len(sys.argv) > 2 else "replay.json")
