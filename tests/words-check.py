#!/usr/bin/env python3
"""words-check.py — checks on the texts people read, before a letter to the editors.

    python3 -I tests/words-check.py          exit 1 on any finding not listed as known
    python3 -I tests/words-check.py --all    print the known ones too

Three checks (Redaktsiya-tsgs letter proverki-tekstov-do-pisma, owner «2158 В»):

  dict    one thing, one word: tests/words-dict.tsv, "not so → so", over the
          line's word tables, the mod's words.ts, the READMEs and plugin.json;
  code    no word of the code on the screen: snake_case and dotted keys in the
          screen strings (the word tables and words.ts), not in the READMEs,
          where settings are named as they are typed;
  plural  a Russian count followed by its noun (`${n} токенов`) takes one form
          for 1, 2 and 5: a counter must stand after a colon or at the end, or
          pick the form by the number.

The screen strings are read from the sources as written: the table rows of
statusline.sh and subagent-statusline.sh (key|en|ru) and the string literals
of words.ts, English up to `ru: {`, Russian after it. A placeholder `${…}` is
kept as `{name}`.

KNOWN lists the findings already raised with the owner, each with its
question: they print as "known" and do not fail; a new finding fails.

SPDX-License-Identifier: MIT
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORDS_TS = ROOT / 'experiments/statusline-band/hooks/words.ts'
SHELL = [ROOT / 'statusline.sh', ROOT / 'subagent-statusline.sh']
READMES = {'en': [ROOT / 'README.md', ROOT / 'experiments/statusline-band/README.md'], 'ru': [ROOT / 'README.ru.md']}
PLUGINS = [ROOT / '.claude-plugin/plugin.json', ROOT / 'experiments/statusline-band/.claude-plugin/plugin.json']

# (check, file name, text the finding quotes) → why it is known.
KNOWN = {
    ('plural', 'words.ts', '{n} токенов'): 'вопрос 2162: форма при числе и запятая в токенах панели',
    # README text goes out through the editors: these wait for the next letter on the README.
    ('dict', 'README.md', '2.1.293 and later'): 'в следующее письмо редакции о README',
    ('dict', 'README.md', '2.1.316 and later'): 'в следующее письмо редакции о README',
    ('dict', 'README.md', '2.1.317 and later'): 'в следующее письмо редакции о README',
    ('dict', 'README.md', '2.1.80 and later'): 'в следующее письмо редакции о README',
}


def shell_rows(path):
    text = path.read_text()
    m = re.search(r"<<'WORDS'\n(.*?)\nWORDS\n", text, re.S)
    rows = {'en': [], 'ru': []}
    if not m:
        return rows
    for line in m.group(1).splitlines():
        parts = line.split('|')
        if len(parts) == 3:
            rows['en'].append(parts[1])
            rows['ru'].append(parts[2])
    return rows


LITERAL = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`")


def ts_literals(text):
    out = []
    for m in LITERAL.finditer(text):
        s = m.group(1) if m.group(1) is not None else m.group(2)
        s = re.sub(r'\$\{\s*([A-Za-z_]\w*)[^}]*\}', r'{\1}', s)
        s = s.encode().decode('unicode_escape').encode('latin-1', 'ignore').decode('utf-8', 'ignore') if '\\u' in s else s
        out.append(s)
    return out


def words_ts():
    text = WORDS_TS.read_text()
    body = text[text.index('export const WORDS'):]
    cut = body.index('\n  ru: {')
    return {'en': ts_literals(body[:cut]), 'ru': ts_literals(body[cut:])}


def plugin_texts(path):
    data = json.loads(path.read_text())
    out = []

    def walk(v):
        if isinstance(v, dict):
            for k, x in v.items():
                if k in ('description', 'title', 'argumentHint'):
                    if isinstance(x, str):
                        out.append(x)
                else:
                    walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
    walk(data)
    return out


def sources():
    """(file name, lang, screen?, strings)."""
    w = words_ts()
    for lang in ('en', 'ru'):
        yield 'words.ts', lang, True, w[lang]
    for path in SHELL:
        rows = shell_rows(path)
        for lang in ('en', 'ru'):
            yield path.name, lang, True, rows[lang]
    for lang, paths in READMES.items():
        for path in paths:
            yield str(path.relative_to(ROOT)), lang, False, path.read_text().splitlines()
    for path in PLUGINS:
        if path.exists():
            yield str(path.relative_to(ROOT)), 'en', False, plugin_texts(path)


def dictionary():
    pairs = []
    for line in (ROOT / 'tests/words-dict.tsv').read_text().splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        lang, pattern, right, why = line.split('\t')
        pairs.append((lang, re.compile(pattern, re.I), right, why))
    return pairs


SNAKE = re.compile(r'(?<![\w/.-])[a-z][a-z0-9]*_[a-z0-9_]+\b')
DOTTED = re.compile(r'(?<![\w/.-])[a-z][a-z0-9]*\.[a-z][a-z0-9]*\b')
COUNT = re.compile(r'\{(n|count|sessions|agents)\} [а-яё]+', re.I)


def findings():
    pairs = dictionary()
    for name, lang, screen, strings in sources():
        for s in strings:
            for plang, rx, right, why in pairs:
                if plang == lang:
                    for m in rx.finditer(s):
                        yield 'dict', name, m.group(0), f'→ «{right}» ({why})'
            if screen:
                bare = re.sub(r'`[^`]*`', '', s)
                for rx in (SNAKE, DOTTED):
                    for m in rx.finditer(bare):
                        yield 'code', name, m.group(0), f'in «{s[:80]}»'
            if lang == 'ru' and screen:
                for m in COUNT.finditer(s):
                    yield 'plural', name, m.group(0), f'in «{s[:80]}»'


def main():
    show_all = '--all' in sys.argv[1:]
    new = 0
    for check, name, quote, note in findings():
        why = KNOWN.get((check, name, quote))
        if why is None:
            new += 1
            print(f'FAIL  {check:6} {name}: «{quote}» {note}')
        elif show_all:
            print(f'known {check:6} {name}: «{quote}» — {why}')
    return 1 if new else 0


if __name__ == '__main__':
    sys.exit(main())
