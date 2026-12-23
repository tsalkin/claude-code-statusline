// /pace line: the status line on screen now, sign by sign, each with a phrase
// (BL-42). Read from the row's text, so it explains the line the person sees,
// whoever ran the script: a `statusLine` command or the mod. No model request.
// Held to statusline.sh by legend.parity.ts: every line the script's tests
// expect must be read to the last character (legend.test.ts).

export const LEGEND_KEYS = [
  'model', 'modelCheck', 'remote', 'effort', 'thinking', 'effortCheck', 'context', 'contextPoint',
  'cacheWarm', 'cacheCold', 'cacheUntil', 'idleCompact', 'miss',
  'fiveUsed', 'weekUsed', 'fiveLeft', 'weekLeft', 'resets', 'ahead', 'speed', 'later', 'time',
  'gsdNotice', 'gsd', 'tasks', 'name', 'project', 'branch', 'pr', 'worktree', 'turn',
] as const
export type LegendKey = (typeof LEGEND_KEYS)[number]
export type LegendRow = { sign: string; key: LegendKey }

// "2h10m"; not the window's name in "7d 65%", which reads the same.
const SPAN = String.raw`\d+[dhmдчм](?:\d+[dhmдчм])?(?! \d+%)`

// The signs of a block in the order the script writes them. Each is tried where
// the one before it ended; a space or " · " between two is skipped.
type Sign = readonly [LegendKey, string]
const LIMIT_TAIL: readonly Sign[] = [
  ['resets', SPAN],
  ['ahead', String.raw`⇡\d+%`],
]
const BLOCKS: readonly (readonly Sign[])[] = [
  [['model', String.raw`\[.+?\](?=$|\(≠)`], ['modelCheck', String.raw`\(≠[^)]+\)`]],
  [['remote', '📡 RC']],
  [['effort', String.raw`⚡[a-z]+`], ['thinking', '✦'], ['effortCheck', String.raw`\(≠[^)]+\)`]],
  [['thinking', '✦'], ['effortCheck', String.raw`\(≠[^)]+\)`]],
  [
    ['contextPoint', String.raw`(?:(?:ctx|контекст) )?(?:[▰▱]+ )?\d+% \(\d+K?\/\d+K\)`],
    ['context', String.raw`(?:(?:ctx|контекст) )?(?:[▰▱]+ )?\d+% \(\d+K?\)`],
  ],
  [
    ['cacheWarm', String.raw`(?:cache|кеш) \d+%`],
    ['cacheCold', String.raw`(?:cache cold|кеш остыл)(?: \d+K)?`],
    ['cacheUntil', String.raw`→\d\d:\d\d`],
    ['idleCompact', String.raw`(?:compact|сжатие) ~\d\d:\d\d`],
    ['miss', String.raw`✗\S+`],
  ],
  [
    ['fiveUsed', String.raw`(?:5h|5ч)(?: used| расход)? (?:\d+|\?)%`],
    ...LIMIT_TAIL,
    ['weekUsed', String.raw`(?:7d|7д)(?: used| расход)? (?:\d+|\?)%`],
    ...LIMIT_TAIL,
    ['speed', '⚡.+'],
  ],
  [
    ['fiveLeft', String.raw`[HЧ]:(?:-?\d+|\?)%`],
    ...LIMIT_TAIL,
    ['weekLeft', String.raw`[WН]:(?:-?\d+|\?)%`],
    ...LIMIT_TAIL,
    ['speed', '⚡.+'],
  ],
  [['later', 'limits after the first reply|лимиты после первого ответа']],
  [['time', String.raw`⏱ .+`]],
  [['gsdNotice', '⬆ /gsd-update(?: ⚠ stale hooks)?|⚠ stale hooks']],
  [['tasks', '⚑ .+']],
  [['name', '✎ .+']],
  [['branch', String.raw`git:\(.+\)`]],
  [['pr', String.raw`(?:PR #|MR !)\d+(?: (?:✓|✗|…|draft))?`]],
  [['worktree', '⑂ .+']],
  [['turn', String.raw`(?:last turn|ход) \d.*`]],
]
const PATTERNS = BLOCKS.map(signs => signs.map(([key, p]) => [key, new RegExp(`^(?:${p})`, 'u')] as const))

// Colours and links draw nothing.
export function plainText(s: string) {
  return s.replace(/\x1b\[[0-9;]*m/g, '').replace(/\x1b\]8;[^\x07\x1b]*(\x07|\x1b\\)/g, '')
}

// Signs that only follow another one: a block does not begin with them.
const FOLLOWERS: ReadonlySet<LegendKey> = new Set(['modelCheck', 'effortCheck', 'cacheUntil', 'idleCompact', 'miss', 'resets', 'ahead', 'speed'])

// One block against one row of signs: its signs, and what is left unread.
function readBlock(block: string, signs: readonly (readonly [LegendKey, RegExp])[]): { rows: LegendRow[]; rest: string } {
  const rows: LegendRow[] = []
  let rest = block
  for (const [key, re] of signs) {
    const m = re.exec(rest)
    if (m === null || (rows.length === 0 && FOLLOWERS.has(key))) continue
    rows.push({ sign: m[0], key })
    rest = rest.slice(m[0].length).replace(/^ (?:· )?/, '')
  }
  return { rows, rest }
}

// The line's signs, each kind once, in the order of the line; and the blocks
// not read to the end. A block with no sign is the project's folder when it is
// `project`, else the GSD plan's state, else (after ✎) a session name's own " | ".
// No sign known at all: the line is another tool's, and nothing is explained.
export function legendOf(text: string, project: string): { rows: LegendRow[]; unread: string[] } {
  const rows: LegendRow[] = []
  const unread: string[] = []
  let known = false
  const add = (r: LegendRow) => {
    if (!rows.some(x => x.key === r.key)) rows.push(r)
  }
  for (const line of plainText(text).split('\n')) {
    let named = false
    for (const block of line.split(' | ').map(b => b.trim())) {
      if (block === '') continue
      if (block === project) {
        add({ sign: block, key: 'project' })
        continue
      }
      let best: { rows: LegendRow[]; rest: string } | undefined
      for (const signs of PATTERNS) {
        const got = readBlock(block, signs)
        if (got.rows.length > 0 && (best === undefined || got.rest.length < best.rest.length)) best = got
      }
      if (best !== undefined) {
        known = true
        best.rows.forEach(add)
        if (best.rest !== '') unread.push(best.rest)
        if (best.rows[0]!.key === 'name') named = true
      } else if (!named) add({ sign: block, key: 'gsd' })
    }
  }
  return known ? { rows, unread } : { rows: [], unread }
}
