#!/usr/bin/env python3
"""PreToolUse guard: one Bash call that writes two or more files from inline code must go through
scripts/sub-all.py (all or nothing). CANI 17.12, second case: the rule in CLAUDE.local.md (words) held
for half a day — BACKLOG and RESUME were written by one python script, each before the next anchor
was checked.

Counts the distinct targets of `open(<target>, "w"|"a"…)` and `.write_text(` in the command text.
Two or more, and the command does not run sub-all.py → deny with the way out. One file per call, or
sub-all.py, passes. A loop writing many files through one `open(` is not seen (one target in text).

Hooked from the project's `.claude/settings.local.json` (local, not in git: the repo is public).

    scripts/multi-write-guard.py               the hook (JSON on stdin)
    scripts/multi-write-guard.py --self-test   the cases below

SPDX-License-Identifier: MIT
"""
import json
import re
import sys

OPEN_W = re.compile(r"""open\(\s*([^,()]+?)\s*,\s*['"][wa]""")
WRITE_TEXT = re.compile(r"""([\w.]+\([^()]*\)|[\w.\[\]"'/-]+)\.write_text\(""")


def targets(command):
    return {t.strip() for t in OPEN_W.findall(command)} | {t.strip() for t in WRITE_TEXT.findall(command)}


def verdict(command):
    """Deny reason, or None."""
    if "sub-all.py" in command:
        return None
    found = targets(command)
    if len(found) < 2:
        return None
    return (f"Одним вызовом пишутся {len(found)} файла ({', '.join(sorted(found))}) — по правилу проекта "
            "(CANI 17.12, CLAUDE.local.md) правка нескольких файлов идёт только через "
            "`python3 -I scripts/sub-all.py <spec.json>`: все правки в памяти, запись — только если нашлись все "
            "якоря. Соберите spec (список {path, old, new}) и запустите sub-all; один файл за вызов — тоже можно.")


CASES = [
    ('python3 - <<\'EOF\'\nopen(p,"w",encoding="utf-8").write(s)\nopen(r,"w",encoding="utf-8").write(t)\nEOF', True),
    ('python3 - <<\'EOF\'\nopen(p,"w").write(s)\nEOF', False),
    ('python3 -c \'json.dump(spec, open("a.json","w"))\' && python3 -I scripts/sub-all.py a.json', False),
    ('python3 - <<\'EOF\'\nPath("a").write_text(x)\nPath("b").write_text(y)\nEOF', True),
    ("git status --short", False),
    ('python3 - <<\'EOF\'\nfor f in files: open(f,"w").write(x)\nEOF', False),
]


def self_test():
    for command, deny in CASES:
        if (verdict(command) is not None) != deny:
            print(f"self-test: want {'deny' if deny else 'pass'}: {command!r}", file=sys.stderr)
            return 1
    return 0


def main():
    if "--self-test" in sys.argv[1:]:
        return self_test()
    try:
        event = json.load(sys.stdin)
    except ValueError:
        return 0
    if event.get("tool_name") != "Bash":
        return 0
    reason = verdict((event.get("tool_input") or {}).get("command") or "")
    if reason:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                                 "permissionDecisionReason": reason}}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
