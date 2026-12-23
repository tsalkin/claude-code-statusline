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
HELPER = re.compile(r"""^[ \t]*def (\w+)\(\s*(\w+)[^)]*\)[^:\n]*:(.*(?:\n(?:[ \t]+.*|[ \t]*(?=\n)))*)""", re.M)
# A variable that names a throw-away directory (`home = os.path.realpath(tempfile.mkdtemp(…))`,
# `with tempfile.TemporaryDirectory() as tmp`): what is written under it is nobody's file.
TEMP_DIR = re.compile(r"""(\w+)\s*=[^\n]*\bmkdtemp\(|TemporaryDirectory\([^\n]*\)\s+as\s+(\w+)""")
WRITE_TEXT = re.compile(r"""([\w.]+\([^()]*\)|[\w.\[\]"'/-]+)\.write_text\(""")


def targets(command):
    """Distinct targets; a variable written twice and given two values in the text is two targets (22.12:
    `p="a"; … open(p,"w") …; p="b"; … open(p,"w")` edited DEVLOG and RESUME and was seen as one)."""
    written = [t.strip() for t in OPEN_W.findall(command) + WRITE_TEXT.findall(command)]
    out = set(written)
    for name in {t for t in written if t.isidentifier() and written.count(t) > 1}:
        values = set(re.findall(rf"""(?<![\w.]){name}\s*=\s*(?:Path\()?(['"][^'"\n]+['"])""", command))
        if len(values) > 1:
            out = (out - {name}) | values
    # A helper that writes its first parameter: its calls name the files (24.12: `def rw(p, f): … open(p,"w")`,
    # then rw("a"), rw("b") — two of the session's own scripts went past the guard as one file).
    for name, param, body in HELPER.findall(command):
        if param in {t.strip() for t in OPEN_W.findall(body) + WRITE_TEXT.findall(body)}:
            calls = set(re.findall(rf"""(?<!def )(?<![\w.]){name}\(\s*([^,()]+?)\s*,""", command))
            if calls:
                out = (out - {param}) | calls
    # 24.12: a tool's own text (line-shot.py in a heredoc) was refused for two files in its temporary folder.
    temp = {a or b for a, b in TEMP_DIR.findall(command)}
    return {t for t in out if not any(re.match(rf"""f['"]\{{{re.escape(v)}\}}/""", t) for v in temp)}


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
    ('python3 - <<\'E\'\np="a.md"; s=open(p).read()\nopen(p,"w").write(s)\np="b.md"; s=open(p).read()\nopen(p,"w").write(s)\nE', True),
    ('python3 - <<\'E\'\np="a.md"\nopen(p,"w").write(s)\nopen(p,"a").write(t)\nE', False),
    ('cat > r.py <<\'E\'\ndef rw(p,f):\n    s=open(p).read()\n    open(p,"w").write(f(s))\nrw("a.md",x)\nrw("b.md",y)\nE\npython3 r.py', True),
    ('python3 - <<\'E\'\ndef sub(p,a,b):\n    s=open(p).read(); open(p,"w").write(s.replace(a,b))\nsub("a.md",1,2)\nsub("b.md",1,2)\nE', True),
    ('python3 - <<\'E\'\ndef sub(p,a,b):\n    open(p,"w").write(a)\nsub("a.md",1,2)\nsub("a.md",3,4)\nE', False),
    ('python3 - <<\'EOF\'\nfor f in files: open(f,"w").write(x)\nEOF', False),
    ('cat > s.py <<\'E\'\nhome = os.path.realpath(tempfile.mkdtemp())\nopen(f\'{home}/a\', \'w\')\nopen(log, \'w\')\nwith tempfile.TemporaryDirectory() as tmp:\n    open(f\'{tmp}/b\', \'w\')\nE', False),
    ('python3 - <<\'E\'\nhome = tempfile.mkdtemp()\nopen(f\'{home}/a\', \'w\')\nopen(f\'{root}/a.md\', \'w\')\nopen(f\'{root}/b.md\', \'w\')\nE', True),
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
