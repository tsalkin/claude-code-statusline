#!/usr/bin/env python3
"""Sl-I1, step 1: the spend archive priced at API list prices, and the real weekly points.

Reads (written: OUT/data.json, and points-snapshot.json beside this script on the first run):
  ~/.claude/pace-band/spend/*.jsonl                       one line per priced API response (BL-26)
  ~/.claude/plugins/store/pace-band_inline-*.json         pace:seven_day, pace:seven_day:prev, pace:k
Writes OUT/data.json:
  resp:   [[t_ms, usd, session_index, model_index (MODELS), cache_read_usd], ...] sorted by time
  hours:  {hour_start_ms: [usd, n_responses, n_sessions]}
  weeks:  the real windows from the store, points as {t, used, demand} with demand = used + returned
          (a reset key shifts the history down by its fall: used + returned is the spend since the
          window began, the same scale before and after the key)

Prices: per million tokens, the claude-api skill bundled with Claude Code 2.1.346, price table cached
2026-11-03 (SKILL.md "Current Models"; shared/models.md:78-91; cache multipliers
shared/prompt-caching.md:144 -- write 1.25x for 5 min, 2x for 1 h; read 0.05x Opus 5.5 / Sonnet 5.5,
0.025x Fable 5.2, 0.1x the rest). Opus 5.6 and Sonnet 5.6 (22.12.2026,
platform.claude.com/docs/en/about-claude/pricing): the prices of 5.5. Web search $10 per 1000 (not in the skill's table: assumption,
the archive holds almost none).

  python3 -I prep.py OUT_DIR
  python3 -I prep.py OUT_DIR --cutoff 2026-12-23T12:00 --snapshot OUT_DIR/points-snapshot.json
"""
import glob
import json
import os
import sys
from collections import defaultdict

HOUR = 3_600_000

# model: (input, output, read) per MTok; writes are 1.25x / 2x input.
PRICES = {
    "claude-opus-5-5": (4.0, 20.0, 0.20),
    "claude-fable-5-2": (8.0, 40.0, 0.20),
    "claude-sonnet-5-5": (2.0, 10.0, 0.10),
    "claude-haiku-5-5": (0.10, 0.50, 0.010),
    "claude-opus-4-8": (5.0, 25.0, 0.50),
    # Later models go at the end, so the indexes in an older data.json hold.
    "claude-opus-5-6": (4.0, 20.0, 0.20),
    "claude-sonnet-5-6": (2.0, 10.0, 0.10),
}
MODELS = list(PRICES)
LATER = {"claude-opus-5-6", "claude-sonnet-5-6"}  # out in Claude Code 2.1.354, 21.12.2026
# Everything is read up to this moment (the archive's last row when the study ran), so the numbers
# repeat: the archive only grows, and the store's weeks are kept in SNAPSHOT (percents only).
CUTOFF = 1797267281073  # 15.12.2026 00:54:41 GMT+8
SNAPSHOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "points-snapshot.json")


def snapshot(cfg):
    """The store's two weekly windows: from SNAPSHOT if it exists, else taken from the live store
    (session ids of the key journal left out) and written there."""
    if os.path.exists(SNAPSHOT):
        return json.load(open(SNAPSHOT))
    store = sorted(glob.glob(os.path.join(cfg, "plugins/store/pace-band_inline-*.json")))
    if len(store) != 1:
        sys.exit(f"expected one pace-band store, found {store}")
    st = json.load(open(store[0]))
    snap = {"source": os.path.basename(store[0]), "pace:k": st.get("pace:k")}
    for key in ("pace:seven_day:prev", "pace:seven_day"):
        w = st[key]
        snap[key] = {"resetsAt": w["resetsAt"], "used": w["used"], "returned": w.get("returned", 0),
                     "keys": [{k: v for k, v in m.items() if k != "by"} for m in w.get("keys", [])],
                     "points": [{"t": p["t"], "used": p["used"]} for p in w["points"]]}
    with open(SNAPSHOT, "w") as f:
        json.dump(snap, f)
    return snap
HAIKU_LONG = 100_000  # Haiku 5.5: prompts over 100K tokens are priced x5 (0.50 / 2.50)


def ts_ms(s):
    # "2026-12-01T00:52:19.513Z"
    from datetime import datetime, timezone
    return int(datetime.strptime(s[:23] + "Z", "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc).timestamp() * 1000)


def cost(r):
    p = PRICES.get(r["model"])
    if p is None:
        return None, None
    inp, out, rd = p
    cc = r["cache_creation_input_tokens"]
    c5, c1 = r.get("cache_5m", 0), r.get("cache_1h", 0)
    c5 += max(0, cc - c5 - c1)  # a write with no TTL split: the 5-minute default
    mult = 1.0
    if r["model"] == "claude-haiku-5-5" and r["input_tokens"] + r["cache_read_input_tokens"] + cc > HAIKU_LONG:
        mult = 5.0
    usd = (r["input_tokens"] * inp + r["output_tokens"] * out + c5 * inp * 1.25 + c1 * inp * 2.0
           + r["cache_read_input_tokens"] * rd) * mult / 1e6
    return usd + r.get("web_search", 0) * 0.01, r["cache_read_input_tokens"] * rd * mult / 1e6


def main(out_dir):
    cfg = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    resp, sess_ix, unpriced = [], {}, defaultdict(int)
    by_model = defaultdict(float)
    for fn in sorted(glob.glob(os.path.join(cfg, "pace-band/spend/*.jsonl"))):
        with open(fn) as f:
            for line in f:
                r = json.loads(line)
                if ts_ms(r["ts"]) > CUTOFF:
                    continue
                usd, read = cost(r)
                if usd is None:
                    unpriced[r["model"]] += 1
                    continue
                by_model[r["model"]] += usd
                s = sess_ix.setdefault(r["session"], len(sess_ix))
                resp.append([ts_ms(r["ts"]), usd, s, MODELS.index(r["model"]), read])
    if unpriced:  # 22.12: Opus 5.6 came out and its responses would have dropped out of the sums unseen
        sys.exit(f"no price for {dict(unpriced)} (responses by model): add the model to PRICES; nothing written")
    resp.sort()
    hours = defaultdict(lambda: [0.0, 0, set()])
    for t, usd, s, _m, _r in resp:
        h = hours[t // HOUR * HOUR]
        h[0] += usd
        h[1] += 1
        h[2].add(s)
    hours = {str(k): [round(v[0], 6), v[1], len(v[2])] for k, v in sorted(hours.items())}

    snap = snapshot(cfg)
    weeks = []
    for key in ("pace:seven_day:prev", "pace:seven_day"):
        w = snap[key]
        ret = w.get("returned", 0) or 0
        pts = [p for p in w["points"] if p["t"] <= CUTOFF]
        weeks.append({
            "key": key, "resetsAt": w["resetsAt"], "used": pts[-1]["used"], "returned": ret,
            "keys": [k for k in w.get("keys", []) if k["t"] <= CUTOFF],
            "points": [{"t": p["t"], "used": p["used"], "demand": p["used"] + ret} for p in pts],
        })
    st = snap
    store = [snap["source"]]
    models = list(MODELS)
    while models[-1] in LATER and models[-1] not in by_model:
        models.pop()  # a run that ends before a later model came out names none: same bytes as then
    out = {"models": models, "resp": resp, "hours": hours, "weeks": weeks, "pace_k": st.get("pace:k"),
           "by_model_usd": {k: round(v, 2) for k, v in by_model.items()}, "unpriced": dict(unpriced),
           "store_file": store[0], "n_sessions": len(sess_ix)}
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "data.json"), "w") as f:
        json.dump(out, f)
    print(f"responses {len(resp)}, sessions {len(sess_ix)}, usd {sum(by_model.values()):.2f}, "
          f"unpriced {dict(unpriced)}, by model {out['by_model_usd']}")


def parse_cutoff(s):
    """Milliseconds, or a GMT+8 date/time: 2026-12-23, 2026-12-23T12:00."""
    if s.isdigit():
        return int(s)
    from datetime import datetime, timedelta, timezone
    fmt = "%Y-%m-%dT%H:%M" if "T" in s else "%Y-%m-%d"
    return int(datetime.strptime(s, fmt).replace(tzinfo=timezone(timedelta(hours=8))).timestamp() * 1000)


if __name__ == "__main__":
    # The measures after 23.12 and 30.12 (SYNTHESIS, section 8) read later data: give a new cutoff
    # and a new snapshot file, so the 15.12 study's numbers stay as they were.
    import argparse
    ap = argparse.ArgumentParser(description="Sl-I1 step 1: spend archive and weekly points")
    ap.add_argument("out_dir", nargs="?", default=".")
    ap.add_argument("--cutoff", type=parse_cutoff, default=CUTOFF,
                    help="read up to this moment: ms or GMT+8 YYYY-MM-DD[THH:MM] (default: the 15.12 study)")
    ap.add_argument("--snapshot", default=SNAPSHOT,
                    help="store snapshot file; taken from the live store if missing (default: the 15.12 one)")
    a = ap.parse_args()
    if a.cutoff != CUTOFF and os.path.abspath(a.snapshot) == SNAPSHOT:
        sys.exit("a new --cutoff needs its own --snapshot: the 15.12 snapshot ends at the old cutoff")
    CUTOFF, SNAPSHOT = a.cutoff, os.path.abspath(a.snapshot)
    main(a.out_dir)
