#!/usr/bin/env python3
"""Count the markers check-engine.sh judges a Claude Code binary by.

    scripts/engine-markers.py BINARY     prints "status sub deprecated row"

`strings` stopped reading the binaries at 2.1.339 (compiled ahead of time:
"malformed object"), and some of their text is now UTF-16. So this scans the
file itself, each marker in UTF-8 and in UTF-16LE. The AgentRow marker is
also looked for in the mod API declarations (the zstd frame mod-api-diff.py
reads): 2.1.339 keeps no quoted "AgentRow" in its code, only in those types.

SPDX-License-Identifier: MIT
"""
import importlib.util
import mmap
import os
import sys

STATUS = ("Skipping statusLine", "statusLine command")
SUB = "Skipping subagentStatusLine execution"
DEP = "subagentStatusLine is deprecated"
ROW = '"AgentRow"'


def count(mm, text):
    n = 0
    for needle in (text.encode("utf-8"), text.encode("utf-16-le")):
        i = mm.find(needle)
        while i != -1:
            n += 1
            i = mm.find(needle, i + 1)
    return n


def row_in_types(binary):
    """1 when the mod API's RenderComponent names 'AgentRow', else 0."""
    # No __pycache__ next to the scripts: this is a check, not a build.
    sys.dont_write_bytecode = True
    here = os.path.dirname(os.path.abspath(__file__))
    spec = importlib.util.spec_from_file_location("mod_api_diff", os.path.join(here, "mod-api-diff.py"))
    try:
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        text = mod.declarations(binary)
    except (SystemExit, Exception):
        return 0
    for line in text.splitlines():
        if "type RenderComponent" in line and "'AgentRow'" in line:
            return 1
    return 0


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: engine-markers.py BINARY")
    with open(sys.argv[1], "rb") as f:
        mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        status = sum(count(mm, s) for s in STATUS)
        sub, dep, row = count(mm, SUB), count(mm, DEP), count(mm, ROW)
    if row == 0:
        row = row_in_types(sys.argv[1])
    print(status, sub, dep, row)


if __name__ == "__main__":
    main()
