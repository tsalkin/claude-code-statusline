#!/usr/bin/env python3
"""Print, for every decision cited in the given files as «2863 Б», the option the owner chose.

Usage: python3 -I scripts/cited-decisions.py <file>… | --self-test

A line that leans on the owner's word («he named Fable, «2863 Б»») is read beside the option's own text
from the question registry (~/.claude/shared/waiting/*.json). The instrument judges no meaning: the reader
compares. It is red (exit 1) where the question is not in the registry, has no such option, or was
answered with another letter. Exit 0: every citation has its text printed.

Why (CANI 24.12): a letter to the hub said the owner had named Fable for a study in «2863 Б». The option
says nothing of a model; the model stood in our own plan. The hub found it by reading the question.

SPDX-License-Identifier: MIT
"""
import glob
import json
import os
import re
import sys

CITE = re.compile(r"«(\d{4}) ([А-Е])»")


def registry(root: str) -> dict[str, dict]:
    found: dict[str, dict] = {}

    def walk(x) -> None:
        if isinstance(x, dict):
            if isinstance(x.get("id"), str) and isinstance(x.get("text"), str):
                found[x["id"]] = x
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    for p in sorted(glob.glob(os.path.join(root, "*.json"))):
        try:
            with open(p, encoding="utf-8") as f:
                walk(json.load(f))
        except (OSError, ValueError) as e:
            print(f"cited-decisions: {p} not read: {e}", file=sys.stderr)
    return found


def option(text: str, letter: str) -> str | None:
    m = re.search(rf"^\*\*{letter}\.(?:\*\*)? *(.+)$", text, re.M)
    return m.group(1) if m else None


def answered(q: dict) -> str | None:
    """The letter of the owner's answer, where the registry keeps it plainly."""
    m = re.search(rf"\b{re.escape(q['id'])}\s+([А-Е])(?![А-Яа-яё])", str(q.get("answer") or ""))
    return m.group(1) if m else None


def check(paths: list[str], root: str) -> int:
    reg, bad, seen = registry(root), 0, {}
    for p in paths:
        with open(p, encoding="utf-8") as f:
            for n, line in enumerate(f, 1):
                for m in CITE.finditer(line):
                    seen.setdefault((m[1], m[2]), []).append(
                        f"{p}:{n}: …{line[max(0, m.start() - 110):m.end() + 40].strip()}…")
    for (num, letter), places in seen.items():
        q = reg.get(num)
        text = option(q["text"], letter) if q else None
        other = answered(q) if q else None
        if text is None or (other and other != letter):
            bad += 1
            why = "not in the registry" if not q else "no such option" if text is None else f"answered {other}"
            print(f"✗ «{num} {letter}»: {why}")
        else:
            print(f"«{num} {letter}» — {text}")
        for s in places:
            print(f"    {s}")
    print(f"cited-decisions: {len(seen)} decisions cited, {bad} to look at")
    return 1 if bad else 0


def self_test() -> int:
    import contextlib
    import io
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        with open(os.path.join(d, "p.json"), "w", encoding="utf-8") as f:
            json.dump({"questions": [{"id": "1001", "text": "**А.** Red paint.\n**Б. Blue.** Paint.",
                                      "answer": "1001 Б"}]}, f, ensure_ascii=False)
        def run(text: str) -> tuple[int, str]:
            p, out = os.path.join(d, "t.md"), io.StringIO()
            with open(p, "w", encoding="utf-8") as f:
                f.write(text)
            with contextlib.redirect_stdout(out):
                rc = check([p], d)
            return rc, out.getvalue()
        good, other, none = run("as said, «1001 Б»"), run("«1001 А»"), run("«1002 А»")
        ok = (good[0] == 0 and "Blue." in good[1] and other[0] == 1 and "answered Б" in other[1]
              and none[0] == 1 and "not in the registry" in none[1] and run("no word")[0] == 0)
    print("self-test ok" if ok else "self-test FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--self-test"]:
        sys.exit(self_test())
    if not args:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    sys.exit(check(args, os.path.expanduser("~/.claude/shared/waiting")))
