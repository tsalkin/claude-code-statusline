#!/usr/bin/env python3
"""Edit several files at once, all or nothing (CANI 17.12; ledger entry 2026-12-12, «first file written
before the second one's anchor was checked»).

Usage: python3 -I scripts/sub-all.py <spec.json>

The spec is a JSON list of edits: {"path": "...", "old": "...", "new": "..."}; a relative path is read from
the repository root. Edits to the same file apply in order. Every `old` must occur exactly once in its file
as it stands when its turn comes. All edits are applied in memory first; files are written only when every
edit has found its anchor, so a missing anchor leaves the whole tree untouched (exit 1, nothing written).
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def self_test() -> int:
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        a, b, s = (os.path.join(d, n) for n in ("a.txt", "b.txt", "spec.json"))
        for p, t in ((a, "x1"), (b, "y1")):
            with open(p, "w", encoding="utf-8") as f:
                f.write(t)
        def run(edits: list[dict]) -> int:
            with open(s, "w", encoding="utf-8") as f:
                json.dump(edits, f)
            return main(["sub-all", s])
        if run([{"path": a, "old": "x1", "new": "x2"}, {"path": b, "old": "MISSING", "new": "y2"}]) != 1:
            print("self-test: a missing anchor did not fail", file=sys.stderr); return 1
        if open(a, encoding="utf-8").read() != "x1":
            print("self-test: the first file was written before the second anchor was checked", file=sys.stderr); return 1
        if run([{"path": a, "old": "x1", "new": "x2"}, {"path": b, "old": "y1", "new": "y2"}]) != 0:
            print("self-test: good edits failed", file=sys.stderr); return 1
        if (open(a, encoding="utf-8").read(), open(b, encoding="utf-8").read()) != ("x2", "y2"):
            print("self-test: good edits not written", file=sys.stderr); return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[1:] == ["--self-test"]:
        return self_test()
    if len(argv) != 2:
        print(__doc__.strip().splitlines()[2], file=sys.stderr)
        return 2
    with open(argv[1], encoding="utf-8") as f:
        spec = json.load(f)
    texts: dict[str, str] = {}
    for n, e in enumerate(spec, 1):
        path = e["path"] if os.path.isabs(e["path"]) else os.path.join(ROOT, e["path"])
        if path not in texts:
            with open(path, encoding="utf-8") as f:
                texts[path] = f.read()
        count = texts[path].count(e["old"])
        if count != 1:
            print(f"sub-all: edit {n} ({e['path']}): anchor found {count} times, need 1 — nothing written:\n  {e['old'][:120]!r}", file=sys.stderr)
            return 1
        texts[path] = texts[path].replace(e["old"], e["new"])
    for path, text in texts.items():
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    print(f"sub-all: {len(spec)} edits, {len(texts)} files written")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
