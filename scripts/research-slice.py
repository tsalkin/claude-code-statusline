#!/usr/bin/env python3
"""Carry the project's research results into the fleet dashboard's slice (field `research`).

Hub letter 17.12 (owner «2574 Б», «3132 А»); model: inbox-triage `scripts/research_slice.py`.

The source is `docs/research/research-digest.json`: one record per study, fields `id, date, title,
question, findings[], outcome, file, weight` (ключевое / справочное) and `stage`. A new study gets its
record in the same commit as its files. Once the field is non-empty the page `/research/` takes this
project's rows only from it and stops finding them by file names, so every top-level
`docs/research/*.md` must be named in some record's `file`: a file left out would vanish from the page,
and the check is red on it.

`scripts/backlog-slice.py` puts the field into the slice at every write, so the slice never carries an
old copy; this script checks the digest and can write the field alone.

    scripts/research-slice.py              check the digest, print what goes into the slice
    scripts/research-slice.py --write      write the field into the slice (commit: ~/.claude/shared/bin/pool-commit.sh)
    scripts/research-slice.py --self-test  the check catches each kind of bad digest

Contract: ~/.claude/shared/library/dashboard-contract.md, section 3, field `research`.

SPDX-License-Identifier: MIT
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIGEST_REL = os.path.join("docs", "research", "research-digest.json")
PROJECT = "claude-code-statusline"
POOL = os.path.expanduser("~/.claude/shared")
SLICE = os.path.join(POOL, "dashboard", "slices", PROJECT + ".json")
SAVE = os.path.join(POOL, "bin", "slice-save.py")

FIELDS = ("id", "date", "title", "question", "findings", "outcome", "file", "weight", "stage")
WEIGHTS = ("ключевое", "справочное")
STAGES = ("промпт", "ответы", "отчёт", "синтез", "решение")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def problems(rows, root=ROOT):
    """What is wrong with the digest (empty: fit to send)."""
    if not isinstance(rows, list) or not rows:
        return ["the digest is not a non-empty list"]
    out, seen, named = [], set(), set()
    for i, r in enumerate(rows):
        where = f"record {i + 1} ({r.get('id', '?') if isinstance(r, dict) else '?'})"
        if not isinstance(r, dict):
            out.append(f"{where}: not an object")
            continue
        missing = [k for k in FIELDS if k not in r]
        if missing:
            out.append(f"{where}: no fields {missing}")
        extra = [k for k in r if k not in FIELDS]
        if extra:
            out.append(f"{where}: fields outside the contract {extra}")
        for k in ("id", "title", "question", "outcome"):
            if not isinstance(r.get(k), str) or not r.get(k, "").strip():
                out.append(f"{where}: {k} is not a non-empty string")
        if not DATE.match(str(r.get("date", ""))):
            out.append(f"{where}: date {r.get('date')!r} is not YYYY-MM-DD")
        if r.get("weight") not in WEIGHTS:
            out.append(f"{where}: weight {r.get('weight')!r} is not one of {WEIGHTS}")
        if r.get("stage") not in STAGES:
            out.append(f"{where}: stage {r.get('stage')!r} is not one of {STAGES}")
        f = r.get("findings")
        if not isinstance(f, list) or not f or not all(isinstance(s, str) and s.strip() for s in f):
            out.append(f"{where}: findings is not a non-empty list of strings")
        files = r.get("file")
        files = [files] if isinstance(files, str) else files
        if not isinstance(files, list) or not files:
            out.append(f"{where}: file is not a path or a non-empty list of paths")
            files = []
        for p in files:
            if not isinstance(p, str) or not os.path.isfile(os.path.join(root, p)):
                out.append(f"{where}: file {p!r} does not exist")
            else:
                named.add(os.path.normpath(p))
        if r.get("id") in seen:
            out.append(f"{where}: id used twice")
        seen.add(r.get("id"))
    research = os.path.join(root, "docs", "research")
    for name in sorted(os.listdir(research)):
        rel = os.path.normpath(os.path.join("docs", "research", name))
        if name.endswith(".md") and rel not in named:
            out.append(f"{rel}: in no record's file — the page would lose it")
    return out


def load(root=ROOT):
    """(rows, problems) of the digest under `root`."""
    try:
        with open(os.path.join(root, DIGEST_REL), encoding="utf-8") as f:
            rows = json.load(f)
    except (OSError, ValueError) as e:
        return [], [f"{DIGEST_REL}: {e}"]
    return rows, problems(rows, root)


def self_test():
    import tempfile
    good = {"id": "X-1", "date": "2026-12-15", "title": "t", "question": "q", "findings": ["9 из 45"],
            "outcome": "«1 А»", "file": ["docs/research/a.md"], "weight": "ключевое", "stage": "синтез"}
    cases = [
        ("good", [good], True),
        ("a file left out", [good], False),  # b.md is added before this case
        ("no title", [dict(good, title="")], False),
        ("bad weight", [dict(good, weight="важное")], False),
        ("bad stage", [dict(good, stage="черновик")], False),
        ("missing file", [dict(good, file="docs/research/none.md")], False),
        ("no findings", [dict(good, findings=[])], False),
        ("id twice", [good, dict(good, file="docs/research/a.md")], False),
    ]
    with tempfile.TemporaryDirectory() as d:
        os.makedirs(os.path.join(d, "docs", "research"))
        open(os.path.join(d, "docs", "research", "a.md"), "w").close()
        for name, rows, fit in cases:
            if name == "a file left out":
                open(os.path.join(d, "docs", "research", "b.md"), "w").close()
            with open(os.path.join(d, DIGEST_REL), "w", encoding="utf-8") as f:
                json.dump(rows, f, ensure_ascii=False)
            errs = load(d)[1]
            if fit != (not errs):
                print(f"self-test: case «{name}»: want {'fit' if fit else 'red'}, problems {errs}",
                      file=sys.stderr)
                return 1
    return 0


def main(argv):
    if "--self-test" in argv:
        return self_test()
    rows, errs = load()
    for e in errs:
        print(f"research-slice: {e}", file=sys.stderr)
    if errs:
        return 1
    key = sum(r["weight"] == "ключевое" for r in rows)
    print(f"research-slice: ok, {len(rows)} studies, {key} key")
    if "--write" not in argv:
        return 0
    with open(SLICE, encoding="utf-8") as f:
        data = json.load(f)
    data["research"] = rows
    p = subprocess.run([sys.executable, SAVE, PROJECT, "-"], input=json.dumps(data, ensure_ascii=False),
                       text=True, capture_output=True)
    sys.stdout.write(p.stdout)
    sys.stderr.write(p.stderr)
    return p.returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
