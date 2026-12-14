#!/usr/bin/env python3
"""Archive the fleet's spend from Claude Code transcripts before they expire (BL-26, owner «2864 Б»).

Claude Code deletes transcripts older than `cleanupPeriodDays` (30 by default), and with them the
only record of what the fleet spent hour by hour. This copies, for every priced API response, the
numbers and nothing else — time, session, project folder, model, token counts — into
`<config dir>/pace-band/spend/<yyyy-mm>.jsonl`, one line per response. No message text, no tool
input or output is read into the archive.

Runs again safely: a response already archived (by request id and message id) is not written twice;
a response still being written (its usage grows line by line) keeps the last, largest reading
seen in this run. Main sessions, their agents and workflow agents are all read.

  python3 -I scripts/spend-archive.py              # archive what is new, print a summary
  python3 -I scripts/spend-archive.py --dry-run    # count only, write nothing
  python3 -I scripts/spend-archive.py --self-test  # the checks tests/run.sh runs
"""
import json
import os
import sys
import tempfile

CONFIG = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
FIELDS = ("input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")


def response_of(line):
    """One transcript line → an archive row, or None when the line carries no priced response."""
    if '"usage"' not in line:
        return None
    try:
        d = json.loads(line)
    except ValueError:
        return None
    if d.get("type") != "assistant":
        return None
    m = d.get("message") or {}
    u = m.get("usage")
    if not isinstance(u, dict) or not d.get("timestamp"):
        return None
    if m.get("model") in (None, "<synthetic>"):
        return None
    cc = u.get("cache_creation") or {}
    stu = u.get("server_tool_use") or {}
    row = {
        "ts": d["timestamp"],
        "session": d.get("sessionId") or d.get("session_id"),
        "req": d.get("requestId"),
        "msg": m.get("id"),
        "model": m.get("model"),
        "side": bool(d.get("isSidechain")),
        "tier": u.get("service_tier"),
        "ver": d.get("version"),
        "entry": d.get("entrypoint"),
    }
    for f in FIELDS:
        row[f] = int(u.get(f) or 0)
    row["cache_5m"] = int(cc.get("ephemeral_5m_input_tokens") or 0)
    row["cache_1h"] = int(cc.get("ephemeral_1h_input_tokens") or 0)
    row["web_search"] = int(stu.get("web_search_requests") or 0)
    return row


def key_of(row):
    return f"{row['req']}|{row['msg']}"


def weight(row):
    return sum(row[f] for f in FIELDS)


def transcripts(root):
    for dirpath, _dirs, files in os.walk(root):
        for name in files:
            if name.endswith(".jsonl") and name != "journal.jsonl":
                yield os.path.join(dirpath, name)


def project_of(root, path):
    return os.path.relpath(path, root).split(os.sep)[0]


def month_of(ts):
    return ts[:7]


def load_seen(spend_dir):
    seen = set()
    if not os.path.isdir(spend_dir):
        return seen
    for name in os.listdir(spend_dir):
        if name.endswith(".jsonl"):
            with open(os.path.join(spend_dir, name), encoding="utf-8") as f:
                for line in f:
                    try:
                        seen.add(key_of(json.loads(line)))
                    except (ValueError, KeyError):
                        pass
    return seen


def collect(root, seen):
    """New responses by key; a key met twice keeps its largest usage (a response still streaming)."""
    found = {}
    files = 0
    for path in transcripts(root):
        files += 1
        proj = project_of(root, path)
        try:
            with open(path, encoding="utf-8", errors="replace") as f:
                for line in f:
                    row = response_of(line)
                    if row is None or not row["req"] or not row["msg"]:
                        continue
                    k = key_of(row)
                    if k in seen:
                        continue
                    row["project"] = proj
                    old = found.get(k)
                    if old is None or weight(row) >= weight(old):
                        found[k] = row
        except OSError:
            continue
    return found, files


def write(spend_dir, rows):
    os.makedirs(spend_dir, exist_ok=True)
    by_month = {}
    for row in sorted(rows, key=lambda r: r["ts"]):
        by_month.setdefault(month_of(row["ts"]), []).append(row)
    for month, items in by_month.items():
        with open(os.path.join(spend_dir, f"{month}.jsonl"), "a", encoding="utf-8") as f:
            for row in items:
                f.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")
    return by_month


def run(root, spend_dir, dry):
    seen = load_seen(spend_dir)
    found, files = collect(root, seen)
    rows = list(found.values())
    if not dry:
        write(spend_dir, rows)
    span = (min(r["ts"] for r in rows), max(r["ts"] for r in rows)) if rows else ("—", "—")
    print(f"spend-archive: {files} transcripts, {len(seen)} already archived, {len(rows)} new"
          f" ({span[0]} … {span[1]}){' — dry run, nothing written' if dry else ''} → {spend_dir}")
    return rows


def self_test():
    def line(req, msg, out, ts="2026-12-01T10:00:00.000Z", model="claude-opus-5-5", **extra):
        d = {"type": "assistant", "timestamp": ts, "sessionId": "s1", "requestId": req,
             "message": {"id": msg, "model": model, "content": [{"type": "text", "text": "SECRET"}],
                         "usage": {"input_tokens": 1, "output_tokens": out, "cache_read_input_tokens": 5,
                                   "cache_creation_input_tokens": 3,
                                   "cache_creation": {"ephemeral_1h_input_tokens": 3}}}}
        d.update(extra)
        return json.dumps(d) + "\n"

    fails = []
    with tempfile.TemporaryDirectory() as tmp:
        root = os.path.join(tmp, "projects")
        spend = os.path.join(tmp, "spend")
        os.makedirs(os.path.join(root, "-p", "s1", "subagents"))
        with open(os.path.join(root, "-p", "s1.jsonl"), "w") as f:
            f.write(line("r1", "m1", 10))
            f.write(line("r1", "m1", 40))   # the same response, its usage grown: one row, 40
            f.write(line("r2", "m2", 7, ts="2026-11-30T23:00:00.000Z"))
            f.write(line("r3", "m3", 9, model="<synthetic>"))  # not priced
            f.write(json.dumps({"type": "user", "message": {"content": "usage SECRET"}}) + "\n")
        with open(os.path.join(root, "-p", "s1", "subagents", "agent-a.jsonl"), "w") as f:
            f.write(line("r4", "m4", 3, isSidechain=True))
        with open(os.path.join(root, "-p", "s1", "subagents", "journal.jsonl"), "w") as f:
            f.write(line("r5", "m5", 3))  # a workflow journal, not a transcript
        import contextlib, io
        with contextlib.redirect_stdout(io.StringIO()):
            first = run(root, spend, False)
            again = run(root, spend, False)
        rows = [json.loads(l) for name in sorted(os.listdir(spend))
                for l in open(os.path.join(spend, name))]
        text = "".join(open(os.path.join(spend, n)).read() for n in os.listdir(spend))
        if sorted(r["msg"] for r in rows) != ["m1", "m2", "m4"]:
            fails.append(f"rows {sorted(r['msg'] for r in rows)}, want m1 m2 m4")
        m1 = [r for r in rows if r["msg"] == "m1"]
        if not m1 or m1[0]["output_tokens"] != 40:
            fails.append("a growing response must keep its largest usage")
        if not any(r["side"] for r in rows if r["msg"] == "m4"):
            fails.append("an agent's response must be archived as a side chain")
        if len(first) != 3 or again:
            fails.append(f"a second run must add nothing (first {len(first)}, again {len(again)})")
        if "SECRET" in text:
            fails.append("message text leaked into the archive")
        if sorted(os.listdir(spend)) != ["2026-11.jsonl", "2026-12.jsonl"]:
            fails.append(f"months {sorted(os.listdir(spend))}")
        if m1 and (m1[0]["cache_1h"] != 3 or m1[0]["project"] != "-p"):
            fails.append("cache split or project folder lost")
    if fails:
        print("spend-archive self-test: " + "; ".join(fails))
        return 1
    print("spend-archive self-test: ok")
    return 0


def main(argv):
    if "--self-test" in argv:
        return self_test()
    root = os.path.join(CONFIG, "projects")
    spend = os.path.join(CONFIG, "pace-band", "spend")
    run(root, spend, "--dry-run" in argv)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
