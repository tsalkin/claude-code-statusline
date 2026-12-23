# The README pictures: the real statusline.sh of this working copy, run in a throw-away home,
# and the real /pace pane of the mod, run in its test kit (scripts/pane-shot.test.ts), both on
# sample figures, their colours drawn to PNG by headless Chrome.
#
#   python3 -I scripts/line-shot.py            draws line.png, pace-last-turn.png and pace-pane.png
#                                              in docs/screenshots
#   python3 -I scripts/line-shot.py --text     prints the text only, to look before drawing
#
# Why not a capture of a live terminal (BL-48, 24.12): the owner's plan has no 5-hour limit,
# so a live line has no `5h`; and the owner's sessions write the pace into one shared file in Russian.
# Sample figures also keep the account's own out of a public repository.
#
# SPDX-License-Identifier: MIT
import html, json, os, re, shutil, subprocess, sys, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
SESSION = '0f3c9a2e-5b7d-4e1a-9c2f-7a8b6d5e4f31'
BG, FG = '#282c34', '#ffffff'
# Ghostty's default palette: 0-7, then the bright ones
PALETTE = ['#1d1f21', '#cc6666', '#b5bd68', '#f0c674', '#81a2be', '#b294bb', '#8abeb7', '#c5c8c6',
           '#666666', '#d54e53', '#b9ca4a', '#e7c547', '#7aa6da', '#c397d8', '#70c0b1', '#eaeaea']

# name -> the states drawn one under another: minutes in the session, context %, 5h (used %,
# minutes to reset), week (used %, hours to reset), cache hit, the last turn as the mod writes it
PICTURES = {
    'line': [(25, 30, (30, 130), (12, 124), 0.95, ''),
             (100, 72, (78, 170), (41, 100), 0.97, '')],
    'pace-last-turn': [(63, 40, (45, 121), (32, 98), 0.96, 'last turn 48s · $+0.34 · ctx +1%')],
}


def line(state):
    minutes, ctx, five, week, hit, turn = state
    home = os.path.realpath(tempfile.mkdtemp(prefix='line-shot.'))
    try:
        work, log = f'{home}/work/myproject', f'{home}/home/.claude/projects/example/s.jsonl'
        os.makedirs(work)
        os.makedirs(os.path.dirname(log))
        open(log, 'w').close()
        subprocess.run(['git', 'init', '-q', '-b', 'main', work], check=True)
        # the session's time counts from the file's birth, so "now" is moved, not the file
        now = int(os.stat(log).st_birthtime) + minutes * 60
        if turn:
            with open(f'{home}/pace-band-turn-{SESSION}.txt', 'w') as f:
                f.write(turn + '\n')
        payload = {
            'session_id': SESSION, 'transcript_path': log, 'cwd': work, 'version': '2.1.357',
            'model': {'id': 'claude-opus-5-6', 'display_name': 'Opus 5.6'},
            'workspace': {'current_dir': work, 'project_dir': work},
            'effort': {'level': 'high'}, 'thinking': {'enabled': True},
            'context_window': {'used_percentage': ctx, 'remaining_percentage': 100 - ctx, 'context_window_size': 200000},
            'prompt_cache': {'warm': True, 'hit_ratio': hit},
            'rate_limits': {'five_hour': {'used_percentage': five[0], 'resets_at': now + five[1] * 60},
                            'seven_day': {'used_percentage': week[0], 'resets_at': now + week[1] * 3600}}}
        env = {'HOME': f'{home}/home', 'PATH': os.environ['PATH'], 'TMPDIR': home, 'LANG': 'en_US.UTF-8',
               'TZ': 'UTC', 'STATUSLINE_NOW': str(now), 'STATUSLINE_GSD_BRIDGE': '0'}
        return subprocess.run(['/bin/bash', f'{ROOT}/statusline.sh'], input=json.dumps(payload), env=env, cwd=work,
                              check=True, capture_output=True, text=True, timeout=30).stdout.rstrip('\n')
    finally:
        shutil.rmtree(home)


def pane():
    """The /pace pane as terminal text: the tree the mod drew, a row Box in one line, a column one under another."""
    versions = subprocess.run(['/bin/bash', f'{ROOT}/scripts/cc-versions.sh'], check=True, capture_output=True, text=True)
    binary = os.path.expanduser(f'~/.local/share/claude/versions/{versions.stdout.split()[-1]}')
    with tempfile.TemporaryDirectory() as tmp:
        mod = f'{tmp}/mod'
        shutil.copytree(f'{ROOT}/experiments/statusline-band', mod, ignore=shutil.ignore_patterns('*.test.ts', '*.test.tsx'))
        shutil.copyfile(f'{ROOT}/scripts/pane-shot.test.ts', f'{mod}/hooks/pane-shot.test.ts')
        run = subprocess.run([binary, 'plugin', 'test'], cwd=mod, capture_output=True, text=True, timeout=120)
    # the kit passes console.log on to stderr
    trees = [row[5:] for row in run.stderr.split('\n') if row.startswith('PANE ')]
    if run.returncode or len(trees) != 1:
        sys.exit(f'line-shot: the mod drew no pane (exit {run.returncode}):\n{run.stdout[-2000:]}{run.stderr[-2000:]}')

    def text(node):
        props = node.get('props', {})
        if node['type'] == 'Box':
            return ('\n' if props.get('flexDirection') == 'column' else '').join(map(text, node.get('children', [])))
        color = re.fullmatch(r'rgb\((\d+),(\d+),(\d+)\)', props.get('color', 'rgb(255,255,255)'))
        if node['type'] != 'Text' or color is None or not all(isinstance(c, str) for c in node['children']):
            sys.exit(f'line-shot: the pane has a part not drawn here: {json.dumps(node)[:300]}')
        codes = (['1'] if props.get('weight') == 'semibold' else []) + (['2'] if props.get('dimColor') else [])
        if 'color' in props:
            codes.append('38;2;' + ';'.join(color.groups()))
        return f'\x1b[0;{";".join(codes)}m{"".join(node["children"])}\x1b[0m' if codes else ''.join(node['children'])

    return text(json.loads(trees[0]))


def spans(text):
    """The text as HTML: only the codes statusline.sh and pane() use (0-2, 30-37, 38;2, 39, 90-97)."""
    fg, bold, faint, out = None, False, False, []
    for part in re.split(r'(\x1b\[[0-9;]*m)', text):
        code = re.fullmatch(r'\x1b\[([0-9;]*)m', part)
        if code is None:
            if part:
                style = (f'color:{fg or FG};' + ('font-weight:700;' if bold else '')
                         + ('opacity:.55;' if faint else ''))
                out.append(f'<span style="{style}">{html.escape(part)}</span>')
            continue
        codes = iter(map(int, (code[1] or '0').split(';')))
        for n in codes:
            if n == 0:
                fg, bold, faint = None, False, False
            elif n == 1:
                bold = True
            elif n == 2:
                faint = True
            elif 30 <= n <= 37:
                fg = PALETTE[n - 30]
            elif 90 <= n <= 97:
                fg = PALETTE[n - 82]
            elif n == 38 and next(codes) == 2:
                fg = '#%02x%02x%02x' % (next(codes), next(codes), next(codes))
            elif n == 39:
                fg = None
            else:
                sys.exit(f'line-shot: colour code {n} is not drawn here: add it to spans()')
    return ''.join(out)


def draw(texts, png):
    plain = [re.sub(r'\x1b\[[0-9;]*m', '', t) for t in texts]
    width = int(max(len(row) for t in plain for row in t.split('\n')) * 8.4) + 44
    height = sum(len(t.split('\n')) * 21 for t in texts) + 14 * (len(texts) - 1) + 28
    body = '<div style="height:14px"></div>'.join(f'<pre>{spans(t)}</pre>' for t in texts)
    page = (f'<meta charset="utf-8"><style>body{{margin:14px 16px;background:{BG}}}'
            f'pre{{margin:0;font:14px/21px "JetBrains Mono",Menlo,monospace}}</style>{body}')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        with open(f'{tmp}/page.html', 'w') as f:
            f.write(page)
        shot = f'{tmp}/shot.png'
        chrome = subprocess.Popen([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars',
                                   '--force-device-scale-factor=2', f'--user-data-dir={tmp}/profile',
                                   f'--window-size={width},{height}', f'--screenshot={shot}', f'file://{tmp}/page.html'],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        # Chrome writes the picture in a second, then hangs ten more on its way out and exits
        # with 2 (24.12): the whole PNG is the proof, not the exit code
        try:
            for _ in range(150):
                if os.path.exists(shot) and open(shot, 'rb').read().endswith(b'IEND\xaeB`\x82'):
                    break
                time.sleep(0.2)
            else:
                sys.exit(f'line-shot: Chrome drew no {os.path.basename(png)} in 30 s')
        finally:
            chrome.kill()
            chrome.wait()
        shutil.copyfile(shot, png)


for name in [*PICTURES, 'pace-pane']:
    texts = [pane()] if name == 'pace-pane' else [line(s) for s in PICTURES[name]]
    if '--text' in sys.argv[1:]:
        print(f'== {name}', *texts, sep='\n')
        continue
    draw(texts, f'{ROOT}/docs/screenshots/{name}.png')
    print(f'docs/screenshots/{name}.png')
