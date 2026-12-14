#!/usr/bin/env python3
"""Sl-I1, step 3: errors of the end-of-week forecast, by day and by kind; coverage; seven methods.

Reads OUT/replay.json (replay.ts), OUT/data.json, OUT/k.json. Prints markdown tables.
All quantities in points of demand: used + returned (a reset key's return included), so a forecast
made before a key and the fact after it are on one scale. The forecast at hour h for the reset:
P = D(h) + rate * left (uncapped). The code caps the shown figure at 100 and says "runs out at X"
instead; coverage below is counted on what the pane shows.

Seven methods of PACE-SPEED-DESIGN.md:13-25, definitions reconstructed (the 27.11 scripts were not
kept, PACE-SPEED-DESIGN.md:7):
  recent90   forecastOf(w, h) with no usual rate: the code's rateOf, <= 90 min between sightings
  window     D / elapsed hours (the window's average)
  r24        demand over the last 24 h (into the window before), / 24
  r72        usualRate of the code (72 h)
  past       mean total of the past weeks / 168
  r24+past   the mean of r24 and past
  window>past  window * f + past * (1 - f), f = elapsed share of the week
Past weeks' totals: 26, 22, 44 for resets 04.11, 11.11, 18.11 (document, PACE-SPEED-DESIGN.md:11,
transcript estimate 27.11), then this study's facts for 25.11, 02.12, 09.12.

  python3 -I analyze.py OUT_DIR [replay.json]
"""
import bisect
import json
import os
import statistics as st
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone

HOUR = 3_600_000
DAY = 24 * HOUR
WEEK = 7 * DAY
TZ = timezone(timedelta(hours=8))
WD = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"]
DOC_PAST = [26.0, 22.0, 44.0]  # resets 04.11, 11.11, 18.11 (document)
FINISHED = ["02.12", "09.12"]  # new weeks with a fact at the reset
INSAMPLE = ["25.11"]           # its week was in the 27.11 fit (PACE-SPEED-DESIGN.md:9)


def fmt(ms):
    return datetime.fromtimestamp(ms / 1000, TZ).strftime("%d.%m %a %H:%M")


def mae(xs):
    return sum(map(abs, xs)) / len(xs) if xs else float("nan")


def f1(x):
    return "—" if x != x else f"{x:.1f}"


def table(head, rows):
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for r in rows:
        print("| " + " | ".join(r) + " |")
    print()


def main(out, name="replay.json"):
    rp = json.load(open(os.path.join(out, name)))
    data = json.load(open(os.path.join(out, "data.json")))
    kj = json.load(open(os.path.join(out, "k.json")))
    rows = rp["rows"]
    plans = {p["name"]: p for p in rp["plans"]}
    order = ["25.11", "02.12", "09.12"]
    facts = {n: plans[n]["target"] for n in order}
    past_of = {"25.11": DOC_PAST, "02.12": DOC_PAST + [facts["25.11"]], "09.12": DOC_PAST + [facts["25.11"], facts["02.12"]],
               "16.12 (to now)": DOC_PAST + [facts[n] for n in order]}
    sess_all = sorted(r["sessHour"] for r in rows)
    usd_all = sorted(r["usdHour"] for r in rows)
    p90s = sess_all[int(0.9 * len(sess_all))]
    p90u = usd_all[int(0.9 * len(usd_all))]
    hours = {int(k): v for k, v in data["hours"].items()}

    for r in rows:
        r["day"] = min(7, int(r["elapsedH"] // 24) + 1)
        r["wd"] = WD[datetime.fromtimestamp(r["h"] / 1000, TZ).weekday()]
        r["weekend"] = r["wd"] in ("сб", "вс")
        L = (r["targetAt"] - r["h"]) / HOUR  # to the reset; to now for the current week
        r["L"] = L
        pastRate = st.mean(past_of[r["week"]]) / 168
        win = r["D"] / r["elapsedH"]
        f = r["elapsedH"] / 168
        rates = {
            "recent90": r["recent"], "window": win, "r24": r["r24"], "r72": r["usual"] if r["usualFrom"] == "usual" else None,
            "past": pastRate, "r24+past": None if r["r24"] is None else (r["r24"] + pastRate) / 2,
            "window>past": win * f + pastRate * (1 - f),
            "code": r["usual"],  # what the pane uses (72 h, or the window's average while 72 h is not known)
            "r48": r["r48"], "r120": r["r120"],
        }
        r["err"] = {m: (None if v is None else r["D"] + v * L - r["target"]) for m, v in rates.items()}
        r["futRate"] = (r["target"] - r["D"]) / L if L > 0 else None
        # 3-hour spike: sessions or dollars in the hour before at p90 or above
        r["spike"] = r["sessHour"] >= p90s or r["usdHour"] >= p90u
        # spike within the last 72 h that the 72-h rate carries: share of the 72 h's dollars in its top 6 hours
        hs = [hours.get(r["h"] - i * HOUR, [0])[0] for i in range(1, 73)]
        tot = sum(hs)
        r["top6"] = sum(sorted(hs)[-6:]) / tot if tot > 0 else 0.0
    top6_q3 = sorted(r["top6"] for r in rows)[int(0.75 * len(rows))]
    for r in rows:
        r["peaky72"] = r["top6"] >= top6_q3

    fin = [r for r in rows if r["week"] in FINISHED]
    ins = [r for r in rows if r["week"] in INSAMPLE]
    cur = [r for r in rows if r["week"].startswith("16.12")]

    print("## K\n")
    for k, v in kj["weeks"].items():
        print(f"- week reset {fmt(int(k))}: K {v['K']:.2f} $/pt (fit with offset {v['b']:+.2f}), as kOf {v['k_ratio']:.2f}; "
              f"|residual| mean {v['res_mean']:.2f}, max {v['res_max']:.2f} pt; ${v['usd']:.0f} for {v['demand_last']} pt")
    print(f"- synthetic weeks at K_SYN {rp['K_SYN']}; facts: " + ", ".join(f"{n} {facts[n]:.1f}" for n in order)
          + f"; current week to now ({fmt(rp['nowT'])}) {plans['16.12 (to now)']['target']:.1f}\n")

    print("## The code's forecast (usualRate, 72 h), error at the reset by day of the window, points\n")
    head = ["неделя", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d1–d6", "смещение", "часов"]
    trs = []
    for n in order + ["16.12 (to now)"]:
        rs = [r for r in rows if r["week"] == n and r["err"]["code"] is not None]
        cells = [f1(mae([r["err"]["code"] for r in rs if r["day"] == d])) for d in range(1, 8)]
        d16 = [r["err"]["code"] for r in rs if r["day"] <= 6]
        trs.append([n + (" (в подборе 27.11)" if n in INSAMPLE else "")] + cells + [f1(mae(d16)), f"{st.mean(d16):+.1f}" if d16 else "—", str(len(rs))])
    rs = [r for r in fin if r["err"]["code"] is not None]
    trs.append(["**новые 02.12 + 09.12**"] + [f1(mae([r["err"]["code"] for r in rs if r["day"] == d])) for d in range(1, 8)]
               + [f1(mae([r["err"]["code"] for r in rs if r["day"] <= 6])), f"{st.mean([r['err']['code'] for r in rs if r['day'] <= 6]):+.1f}", str(len(rs))])
    table(head, trs)
    print("Смещение: среднее (прогноз − факт); минус — прогноз занижает.\n")

    print("## Error by calendar weekday of the forecast hour (new weeks 02.12 + 09.12), code 72 h\n")
    trs = []
    for wd in ["ср", "чт", "пт", "сб", "вс", "пн", "вт"]:
        e = [r["err"]["code"] for r in fin if r["wd"] == wd and r["err"]["code"] is not None]
        trs.append([wd, f1(mae(e)), f"{st.mean(e):+.1f}" if e else "—", str(len(e))])
    table(["день недели", "ср. |ошибка|", "смещение", "часов"], trs)

    print("## Coverage of the range the pane shows (finished weeks)\n")
    for group, rs in (("новые 02.12 + 09.12", fin), ("25.11 (в подборе)", ins)):
        c = defaultdict(int)
        for r in rs:
            ret = r["returned"]
            if r["usualFrom"] is None:
                c["no usual: recent rate, no range"] += 1
            elif r["runsOutAt"] is not None and r["runsOutAt"] <= r["h"]:
                c["limit reached (not counted)"] += 1
            elif r["runsOutAt"] is not None:
                c["runs out: said"] += 1
                c["runs out: true"] += r["target"] >= 100 + ret
            else:
                c["range: said"] += 1
                c["range: covered"] += abs(r["atReset"] + ret - r["target"]) <= r["spread"]
            if r["usualFrom"] is not None and r["spread"] is not None:
                c["uncapped: hours"] += 1
                c["uncapped: covered"] += abs(r["err"]["code"]) <= r["spread"]
        said = c["runs out: said"] + c["range: said"]
        ok = c["runs out: true"] + c["range: covered"]
        print(f"- {group}: shown statements {said}, true {ok} ({100 * ok / max(said, 1):.0f} %): "
              f"«runs out» {c['runs out: true']}/{c['runs out: said']}, «N ± s at reset» {c['range: covered']}/{c['range: said']}; "
              f"N ± s around the uncapped forecast {c['uncapped: covered']}/{c['uncapped: hours']} "
              f"({100 * c['uncapped: covered'] / max(c['uncapped: hours'], 1):.0f} %); limit reached {c['limit reached (not counted)']}, "
              f"no range {c['no usual: recent rate, no range']}")
    # by week and day: share covered (uncapped) and the spread a target share would need
    print()
    trs = []
    for d in range(1, 8):
        e = sorted(abs(r["err"]["code"]) for r in fin if r["day"] == d and r["err"]["code"] is not None)
        sp = {r["spread"] for r in fin if r["day"] == d and r["spread"] is not None}
        if not e:
            continue
        cov = sum(1 for r in fin if r["day"] == d and r["err"]["code"] is not None and r["spread"] is not None and abs(r["err"]["code"]) <= r["spread"]) / len(e)
        trs.append([f"d{d}", "/".join(str(int(s)) for s in sorted(sp)), f"{100 * cov:.0f} %", f1(e[int(0.5 * (len(e) - 1))]), f1(e[int(0.8 * (len(e) - 1))])])
    table(["день окна", "показанный ±", "покрыто", "медиана |ош.|", "80-й процентиль |ош.|"], trs)

    # «runs out at X»: how far X was from the hour the gauge reached 99 (the last reading before a key)
    print("«Кончится в X»: X против часа, когда шкала дошла до 99 (часы; + — прогноз позже факта)\n")
    trs = []
    for n in order + ["16.12 (to now)"]:
        ws = sorted((r for r in rows if r["week"] == n), key=lambda r: r["h"])
        errs = []
        for r in ws:
            if r["runsOutAt"] is None or r["runsOutAt"] <= r["h"]:
                continue
            hit = next((x["h"] for x in ws if x["h"] >= r["h"] and x["D"] >= 99 + r["returned"]), None)
            if hit is not None:
                errs.append((r["runsOutAt"] - hit) / HOUR)
        if errs:
            trs.append([n, str(len(errs)), f1(st.median([abs(e) for e in errs])), f"{st.mean(errs):+.1f}", f1(max(map(abs, errs)))])
    table(["неделя", "часов с «кончится»", "медиана |ош.|, ч", "смещение, ч", "наибольшая, ч"], trs)

    print("## Seven methods of 27.11 on the new weeks (mean |error| at the reset, points)\n")
    methods = ["recent90", "window", "r24", "r72", "past", "r24+past", "window>past"]
    for label, rs in (("новые 02.12 + 09.12", fin), ("02.12", [r for r in fin if r["week"] == "02.12"]),
                      ("09.12", [r for r in fin if r["week"] == "09.12"]), ("25.11 (в подборе)", ins)):
        print(f"**{label}**\n")
        trs = []
        for m in methods:
            cells = [f1(mae([r["err"][m] for r in rs if r["day"] == d and r["err"][m] is not None])) for d in range(1, 8)]
            all6 = [r["err"][m] for r in rs if r["day"] <= 6 and r["err"][m] is not None]
            trs.append([m] + cells + [f1(mae(all6)), f"{st.mean(all6):+.1f}" if all6 else "—"])
        table(["способ", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d1–d6", "смещение"], trs)
    print("**текущая неделя, прогноз на «сейчас» (" + fmt(rp["nowT"]) + "), не на сброс**\n")
    trs = []
    for m in methods:
        e = [r["err"][m] for r in cur if r["err"][m] is not None]
        trs.append([m, f1(mae(e)), f"{st.mean(e):+.1f}" if e else "—", str(len(e))])
    table(["способ", "ср. |ошибка|", "смещение", "часов"], trs)
    print("Ранг 27.11 (d1–d6 «all»): r72 9.5 < window>past 9.9 < window 10.1 < r24+past 11.6 < r24 12.5 < past 12.7 < recent90 20.5.\n")

    print("## Kinds of error (new weeks, code 72 h), mean |error| and bias\n")
    def line(name, sel):
        e = [r["err"]["code"] for r in fin if r["err"]["code"] is not None and sel(r)]
        o = [r["err"]["code"] for r in fin if r["err"]["code"] is not None and not sel(r)]
        return [name, f1(mae(e)), f"{st.mean(e):+.1f}" if e else "—", str(len(e)), f1(mae(o))]
    table(["вид", "|ош.| в группе", "смещение", "часов", "|ош.| вне группы"], [
        line("день сброса (d1, первые 24 ч окна)", lambda r: r["day"] == 1),
        line("72 ч захватывают d1 нового окна (h в d1–d3)", lambda r: r["day"] <= 3),
        line("час прогноза — сб/вс", lambda r: r["weekend"]),
        line("впереди выходные (сб/вс в оставшемся времени, d1–d4)", lambda r: r["day"] <= 4),
        line("всплеск: час с сессиями/долларами ≥ p90", lambda r: r["spike"]),
        line("72 ч «острые»: доля 6 самых дорогих часов в верхней четверти", lambda r: r["peaky72"]),
        line("после ключа сброса (returned > 0)", lambda r: r["returned"] > 0),
        line("72 ч ещё нет: средняя окна (usual from window)", lambda r: r["usualFrom"] == "window"),
    ])
    print(f"p90: {p90s} сессий в час, ${p90u:.0f} в час; верхняя четверть доли 6 часов из 72: {100 * top6_q3:.0f} %.\n")
    # decomposition: rate error vs horizon
    print("Ошибка = (скорость 72 ч − будущая скорость) × оставшиеся часы. Средние по дням окна (новые недели):\n")
    trs = []
    for d in range(1, 8):
        rs = [r for r in fin if r["day"] == d and r["usual"] is not None and r["futRate"] is not None]
        if rs:
            trs.append([f"d{d}", f"{st.mean(r['usual'] for r in rs):.2f}", f"{st.mean(r['futRate'] for r in rs):.2f}", f"{st.mean(r['L'] for r in rs):.0f}"])
    table(["день окна", "скорость 72 ч, п/ч", "будущая скорость, п/ч", "осталось ч"], trs)

    # off-Mac spend: points that rose with no dollars on this Mac
    print("## Spend off this Mac (real weeks): points that rose with no spend in the archive\n")
    resp = data["resp"]
    ts = [x[0] for x in resp]
    cum = [0.0]
    for x in resp:
        cum.append(cum[-1] + x[1])
    C = lambda t: cum[bisect.bisect_right(ts, t)]
    for w in data["weeks"]:
        K = kj["weeks"][str(w["resetsAt"])]["K"]
        seen = []
        for p in w["points"]:
            if not seen or p["demand"] > seen[-1]["demand"]:
                seen.append(p)
        dry, dry_pts = 0, 0
        for a, b in zip(seen, seen[1:]):
            usd = C(b["t"]) - C(a["t"] - 30 * 60_000)
            if usd < 0.5 * K * (b["demand"] - a["demand"]) and b["t"] - a["t"] > 0:
                dry += 1
                dry_pts += b["demand"] - a["demand"] - usd / K
        start = w["resetsAt"] - WEEK
        last = seen[-1]
        mac = (C(last["t"]) - C(start))
        print(f"- week reset {fmt(w['resetsAt'])}: {len(seen) - 1} rises; {dry} of them with under half the Mac dollars due "
              f"(≈{dry_pts:.1f} pt unexplained there). Demand {last['demand']} pt vs Mac ${mac:.0f} = "
              f"{mac / 27.1:.1f} pt at 27.1, {mac / kj['weeks'][str(w['resetsAt'])]['K']:.1f} at the week's K")
    print()


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".", sys.argv[2] if len(sys.argv) > 2 else "replay.json")
