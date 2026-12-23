#!/usr/bin/env python3
"""A time written by eye: today's «22.12 16:30» in a text saved at 15:17 (CANI 22.12: a DEVLOG entry, the
handoff and two letters carried hours that had not come yet).

  python3 -I scripts/future-time.py FILE...     exit 1 when a file names a time of today later than now
  python3 -I scripts/future-time.py --staged     the same for the lines being committed
  python3 -I scripts/future-time.py --self-test

--staged is what .git/hooks/pre-commit runs (local, not in git; the text is in CLAUDE.local.md): on 24.12 the
check was red in the same command that went on to commit. A planned time of today: FUTURE_TIME_OK=1 git commit.

Reads «DD.MM[.YYYY][,] [~]HH:MM» in GMT+8, the project's time. A planned time of today is a finding too:
look at it and leave it. Times of other days are not read.
"""
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone

TIME = re.compile(r"\b(\d\d)\.(\d\d)(?:\.\d{4})?,? ~?(\d\d):(\d\d)\b")


def later(text, now):
    today = (now.day, now.month)
    return [(n, m.group(0)) for n, line in enumerate(text.splitlines(), 1) for m in TIME.finditer(line)
            if (int(m[1]), int(m[2])) == today and (int(m[3]), int(m[4])) > (now.hour, now.minute)]


def staged():
    """The added lines of the commit, code left out: a test may hold any time."""
    diff = subprocess.run(["git", "diff", "--cached", "-U0", "--", "*.md"], capture_output=True, text=True, check=True).stdout
    return "\n".join(line[1:] for line in diff.splitlines() if line.startswith("+") and not line.startswith("+++"))


def self_test():
    now = datetime(2026, 12, 22, 15, 17)
    assert [t for _, t in later("снято 22.12 ~16:30\n22.12, 15:20 и 22.12 15:17, 21.12 23:00, 23.12 12:00", now)] == ["22.12 ~16:30", "22.12, 15:20"]
    print("future-time: self-test ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        sys.exit(self_test())
    now = datetime.now(timezone(timedelta(hours=8)))
    if sys.argv[1:] == ["--staged"]:
        found = [t for _, t in later(staged(), now)]
        if found:
            print(f"future-time: it is {now:%H:%M}, the commit says {', '.join(found)} (planned: FUTURE_TIME_OK=1)")
        sys.exit(1 if found else 0)
    found = [f"{p}:{n}: {t}" for p in sys.argv[1:] for n, t in later(open(p, encoding="utf-8").read(), now)]
    print("\n".join(found) or f"future-time: none later than {now:%d.%m %H:%M}")
    sys.exit(1 if found else 0)
