#!/usr/bin/env python3
"""The speed's words, the same in the line and in the mod (BL-49).

Usage: python3 -I tests/speed-words.py <statusline.sh> <words.ts>

The pace-band mod writes the speed as text and as figures; statusline.sh says the
figures with its own word table. Two tables of one text drift apart unless held:
each row SPEED, TODAY, OVER, LASTS must be lineSpeed, lineLeft, lineOver, lineLasts
of hooks/words.ts, no-break spaces included. The " · " before a tail is the code's
in the line and the word's in the mod. Exit 1 names the rows that differ.

SPDX-License-Identifier: MIT
"""
import re
import sys

ROWS = {'SPEED': 'lineSpeed', 'TODAY': 'lineLeft', 'OVER': 'lineOver', 'LASTS': 'lineLasts'}

shell = open(sys.argv[1], encoding='utf-8').read()
words = open(sys.argv[2], encoding='utf-8').read()
table = shell.split("<<'WORDS'\n", 1)[1].split('\nWORDS\n', 1)[0]
line = {r.split('|')[0]: r.split('|')[1:] for r in table.split('\n')}
bad = []
for key, name in ROWS.items():
    # The type first (no quote), then English, then Russian, in the file's order.
    found = re.findall(rf'^    {name}: (?:\([^)]*\) => |\w+ => )?([`\'"])(.*)\1,$', words, re.M)
    mod = [re.sub(r'\$\{(\w+)\}', r'{\1}', text).removeprefix(' · ') for _, text in found]
    if len(mod) != 2 or line.get(key) != mod:
        bad.append(f'{key} {line.get(key)!r} against {name} {mod!r}')
if bad:
    sys.exit('; '.join(bad))
