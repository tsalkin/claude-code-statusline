#!/usr/bin/env python3
"""Carry docs/BACKLOG.md into the fleet dashboard's slice (records `kind: "пункт"`).

The backlog is the source; the slice is its copy. Every open row becomes a record with
`horizon`, `urgency`, and `due`, `blocked_by`, `depends_on`, `parent` when given; every closed
row becomes a record with `finished` and `result` (the dashboard shows closed ones for 30 days).
A row made by the owner's decision names it in the column «Решение» («2563 А», several
comma-separated): it goes into the record as `decisions` (hub «2564 А», 12.12), which the hub
checks against the question registry.
Other records of the slice (directions, lines, decisions) are kept as they are. The field
`research` is rebuilt from `docs/research/research-digest.json` at every write
(`scripts/research-slice.py`), so a bad digest stops the write. The pool's
`slice-save.py` writes the file in its own layout and checks its shape.

    scripts/backlog-slice.py            write the slice (then commit it: ~/.claude/shared/bin/pool-commit.sh)
    scripts/backlog-slice.py --check    parse and check only: exit 1 on a bad row

Contract: ~/.claude/shared/library/dashboard-contract.md, section 3, field `work`.

SPDX-License-Identifier: MIT
"""
import datetime
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BACKLOG = os.path.join(HERE, "..", "docs", "BACKLOG.md")
PROJECT = "claude-code-statusline"
POOL = os.path.expanduser("~/.claude/shared")
SLICE = os.path.join(POOL, "dashboard", "slices", PROJECT + ".json")
SAVE = os.path.join(POOL, "bin", "slice-save.py")

OPEN_COLS = ["№", "Пункт", "Горизонт", "Срочность", "Срок", "Ждёт", "Зависит от", "Родитель", "Начал", "Начато", "Источник", "Решение"]
CLOSED_COLS = ["№", "Пункт", "Горизонт", "Закрыто", "Довод", "Решение"]
URGENCY = {"P0", "P1", "P2", "P3"}
OPEN_HORIZON = {"сейчас", "дальше", "потом"}
CLOSED_HORIZON = {"сделано", "отменено", "заморожено"}
WAITS = {"владелец", "снаружи"}
ID = re.compile(r"^BL-\d+$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
DECISION = re.compile(r"^\d+ [А-Я]$")  # the registry's number and the chosen letter: «2563 А»
NONE = "—"


def cells(line):
    """Split a table row on unescaped pipes; `\\|` stays a pipe in the cell."""
    inner = line.strip()[1:-1]
    parts = re.split(r"(?<!\\)\|", inner)
    return [p.strip().replace("\\|", "|") for p in parts]


def tables(text):
    """{section heading: [rows as dicts]} for the tables under `## Open` and `## Closed`."""
    out, section, header = {}, None, None
    for line in text.splitlines():
        if line.startswith("## "):
            section, header = line[3:].strip(), None
            continue
        if section is None or not line.strip().startswith("|"):
            continue
        row = cells(line)
        if header is None:
            header = row
            out.setdefault(section, [])
            continue
        if all(set(c) <= set("-: ") for c in row):
            continue
        out[section].append(dict(zip(header, row)) | {"_cols": len(row), "_want": len(header)})
    return out


def parse(text):
    """(records, errors)."""
    t = tables(text)
    errors, records, seen = [], [], set()
    for name, cols in (("Open", OPEN_COLS), ("Closed", CLOSED_COLS)):
        if name not in t:
            errors.append(f"no table under «## {name}»")
            continue
        for r in t[name]:
            rid = r.get("№", "?")
            if r["_cols"] != r["_want"] or list(k for k in r if not k.startswith("_")) != cols:
                errors.append(f"{rid}: columns are not {cols}")
                continue
            if not ID.match(rid):
                errors.append(f"{rid}: id is not BL-N")
            if rid in seen:
                errors.append(f"{rid}: id used twice")
            seen.add(rid)
            rec = {"id": rid, "kind": "пункт", "title": r["Пункт"], "horizon": r["Горизонт"]}
            if name == "Open":
                if r["Горизонт"] not in OPEN_HORIZON:
                    errors.append(f"{rid}: horizon «{r['Горизонт']}» is not one of {sorted(OPEN_HORIZON)}")
                if r["Срочность"] not in URGENCY:
                    errors.append(f"{rid}: urgency «{r['Срочность']}» is not P0–P3")
                rec["urgency"] = r["Срочность"]
                if r["Срок"] != NONE:
                    if not DATE.match(r["Срок"]):
                        errors.append(f"{rid}: due «{r['Срок']}» is not YYYY-MM-DD")
                    rec["due"] = r["Срок"]
                if r["Ждёт"] != NONE:
                    rec["blocked_by"] = r["Ждёт"]
                if r["Зависит от"] != NONE:
                    rec["depends_on"] = [d.strip() for d in r["Зависит от"].split(",") if d.strip()]
                if r["Родитель"] != NONE:
                    rec["parent"] = r["Родитель"]
                if r["Начал"] not in {"владелец", "сессия проекта"}:
                    errors.append(f"{rid}: started by «{r['Начал']}» is not владелец or сессия проекта")
                rec["initiated_by"] = r["Начал"]
                if r["Начал"] == "владелец":
                    rec["initiated_ref"] = r["Источник"]  # where his word is recorded
                if r["Начато"] != NONE:
                    if not DATE.match(r["Начато"]):
                        errors.append(f"{rid}: started «{r['Начато']}» is not YYYY-MM-DD")
                    rec["started"] = r["Начато"]
                rec["source"] = r["Источник"]
            else:
                if r["Горизонт"] not in CLOSED_HORIZON:
                    errors.append(f"{rid}: horizon «{r['Горизонт']}» is not one of {sorted(CLOSED_HORIZON)}")
                if not DATE.match(r["Закрыто"]):
                    errors.append(f"{rid}: closed «{r['Закрыто']}» is not YYYY-MM-DD")
                rec["finished"] = r["Закрыто"]
                rec["result"] = r["Довод"]
            rec["source"] = rec.get("source", "docs/BACKLOG.md")
            if r["Решение"] != NONE:
                decisions = [d.strip() for d in r["Решение"].split(",") if d.strip()]
                for d in decisions:
                    if not DECISION.match(d):
                        errors.append(f"{rid}: decision «{d}» is not «<number> <letter>», e.g. «2563 А»")
                rec["decisions"] = decisions
            records.append(rec)
    own = {r["id"] for r in records}
    for r in records:
        for d in r.get("depends_on", []):
            if "/" not in d and d not in own:
                errors.append(f"{r['id']}: depends on «{d}», which is not in the backlog")
    return records, errors


def research_rows():
    """(rows, problems) of the research digest, by scripts/research-slice.py."""
    import importlib.util
    sys.dont_write_bytecode = True  # no scripts/__pycache__ in the tree (reverse-check wants it clean)
    spec = importlib.util.spec_from_file_location("research_slice", os.path.join(HERE, "research-slice.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.load()


def main(argv):
    check = "--check" in argv
    with open(BACKLOG, encoding="utf-8") as f:
        records, errors = parse(f.read())
    if errors:
        for e in errors:
            print(f"backlog-slice: {e}", file=sys.stderr)
        return 1
    n_open = sum(1 for r in records if "urgency" in r)
    if check:
        print(f"backlog-slice: ok, {n_open} open, {len(records) - n_open} closed")
        return 0
    research, r_errors = research_rows()
    if r_errors:
        for e in r_errors:
            print(f"backlog-slice: research: {e}", file=sys.stderr)
        return 1
    with open(SLICE, encoding="utf-8") as f:
        data = json.load(f)
    data["research"] = research
    ids = {r["id"] for r in records}
    kept = [w for w in data.get("work", []) if w.get("kind") != "пункт" and w.get("id") not in ids]
    data["work"] = kept + records
    data["updated"] = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
    p = subprocess.run([sys.executable, SAVE, PROJECT, "-"], input=json.dumps(data, ensure_ascii=False),
                       text=True, capture_output=True)
    sys.stdout.write(p.stdout)
    sys.stderr.write(p.stderr)
    if p.returncode == 0:
        print(f"backlog-slice: {n_open} open, {len(records) - n_open} closed → {SLICE}")
    return p.returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
