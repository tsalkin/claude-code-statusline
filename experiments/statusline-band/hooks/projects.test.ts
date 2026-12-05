import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import type { LimitWindow, WeekProjects } from '../types'
import { fmtClock, fmtPct, withReading } from './pace'
import {
  PROJECTS_KEY,
  PROJECTS_TOP,
  WEEK,
  fmtWeekUsd,
  parseProjects,
  prevProjectsOf,
  projectOf,
  projectsText,
  projectsView,
  spendOf,
  withProjectSpend,
} from './projects'
import { WORDS } from './words'

const MIN = 60_000
const HOUR = 60 * MIN
const RESET = Date.parse('2026-12-09T04:00:00Z')
const START = RESET - WEEK
const NOW = Date.parse('2026-12-03T10:00:00Z')

const wp = (usd: Record<string, number>, since = START, resetsAt = RESET): WeekProjects => ({ v: 1, resetsAt, since, usd })
const week = (used: number, points: [number, number][] = [], resetsAt = RESET): LimitWindow => ({
  kind: 'seven_day',
  used,
  resetsAt,
  points: points.map(([t, u]) => ({ t, used: u })),
})

describe('the project a session works for', () => {
  test('the root’s last folder', () => {
    expect(projectOf('/Users/m/tsgs-projects/inbox-triage')).toBe('inbox-triage')
    expect(projectOf('/Users/m/tsgs-projects/inbox-triage/')).toBe('inbox-triage')
    expect(projectOf('C:\\work\\site')).toBe('site')
  })

  test('a worktree under .claude/worktrees is its project’s', () => {
    expect(projectOf('/Users/m/tsgs-projects/yadro/.claude/worktrees/fix-42')).toBe('yadro')
  })

  test('a folder named worktrees elsewhere is just a folder', () => {
    expect(projectOf('/Users/m/worktrees/site')).toBe('site')
  })
})

describe('what a session spent since its last count', () => {
  test('the difference from the last reading', () => {
    const a = spendOf(undefined, 's', 2, NOW - 10 * MIN, NOW)
    expect(a.spent).toBe(2)
    expect(spendOf(a.tracker, 's', 5.5, NOW - 10 * MIN, NOW).spent).toBe(3.5)
  })

  test('a session older than an hour counts from its first reading on', () => {
    expect(spendOf(undefined, 's', 40, NOW - 5 * HOUR, NOW).spent).toBe(0)
  })

  test('a cost that falls started over: all of it is new', () => {
    expect(spendOf({ id: 's', last: 30 }, 's', 3, NOW - 5 * HOUR, NOW).spent).toBe(3)
  })

  test('another session’s reading is not this one’s', () => {
    expect(spendOf({ id: 'other', last: 1 }, 's', 50, NOW - 5 * HOUR, NOW).spent).toBe(0)
  })
})

describe('the week’s record', () => {
  test('spend adds to its project in the window under way', () => {
    const { next, ended } = withProjectSpend(wp({ a: 1, b: 2 }), 'a', 1.5, RESET, NOW)
    expect(next).toEqual(wp({ a: 2.5, b: 2 }))
    expect(ended).toBeUndefined()
  })

  test('the first count starts the window from now', () => {
    expect(withProjectSpend(undefined, 'a', 3, RESET, NOW)).toEqual({ next: wp({ a: 3 }, NOW) })
  })

  test('nothing spent, nothing written', () => {
    expect(withProjectSpend(wp({ a: 1 }), 'a', 0, RESET, NOW)).toEqual({})
  })

  test('after the reset: a new window, counted whole, the old one handed on', () => {
    const old = wp({ a: 900, b: 100 }, START - WEEK, START)
    const { next, ended } = withProjectSpend(old, 'b', 2, RESET, START + 5 * MIN)
    expect(next).toEqual(wp({ b: 2 }))
    expect(ended).toEqual(old)
  })

  test('a window that follows a gap is counted from now', () => {
    const old = wp({ a: 9 }, START - 3 * WEEK, START - 2 * WEEK)
    expect(withProjectSpend(old, 'a', 2, RESET, NOW).next).toEqual(wp({ a: 2 }, NOW))
  })

  test('a session still on last week’s reading adds to the window under way', () => {
    const { next } = withProjectSpend(wp({ a: 1 }), 'a', 1, START, NOW)
    expect(next).toEqual(wp({ a: 2 }))
  })

  test('a reading whose window is over, with none newer stored: nowhere to put it', () => {
    expect(withProjectSpend(wp({ a: 1 }, START - WEEK, START), 'a', 1, START, NOW)).toEqual({})
  })

  test(':prev keeps the latest ended window', () => {
    const a = wp({ a: 1 }, START - WEEK, START)
    expect(prevProjectsOf(undefined, a)).toEqual(a)
    expect(prevProjectsOf(a, a)).toBeUndefined()
    expect(prevProjectsOf(wp({ z: 1 }, START - 2 * WEEK, START - WEEK), a)).toEqual(a)
  })

  test('a stored value of the wrong shape is left out whole; bad sums dropped', () => {
    expect(parseProjects(undefined)).toBeUndefined()
    expect(parseProjects({ v: 2, resetsAt: RESET, since: START, usd: {} })).toBeUndefined()
    expect(parseProjects({ v: 1, resetsAt: RESET, since: START, usd: { a: 1, b: -1, c: 'x' } })).toEqual(wp({ a: 1 }))
  })
})

describe('the rows for /pace', () => {
  test('one project alone is the whole week: no section', () => {
    expect(projectsView(wp({ a: 5 }), week(10), NOW)).toBeUndefined()
  })

  test('counted whole: each project’s share of the week’s points, the biggest first', () => {
    const v = projectsView(wp({ small: 25, big: 75 }), week(40), NOW)!
    expect(v.limit).toBe(40)
    expect(v.whole).toBe(true)
    expect(v.rows.map(r => [r.label, r.usd, r.pct])).toEqual([
      ['big', 75, 30],
      ['small', 25, 10],
    ])
  })

  test('counted from mid-week: the points since then, read off the window’s history', () => {
    const since = START + 2 * 24 * HOUR
    const v = projectsView(wp({ a: 60, b: 40 }, since), week(50, [[since - HOUR, 30], [since + HOUR, 31]]), NOW)!
    expect(v.limit).toBe(20)
    expect(v.whole).toBe(false)
    expect(v.rows.map(r => r.pct)).toEqual([12, 8])
  })

  test('too few points since counting began: shares of the dollars', () => {
    const since = START + 2 * 24 * HOUR
    const v = projectsView(wp({ a: 3, b: 1 }, since), week(31, [[since - HOUR, 30]]), NOW)!
    expect(v.limit).toBeUndefined()
    expect(v.rows.map(r => r.pct)).toEqual([75, 25])
  })

  // R-Sl1 (05.12), red until fixed. A reset key shifts the week's history down
  // by what it returned (owner 1780 А, DEVLOG 03.12: «it starts the window at
  // -returned»), so a week counted whole moved `used + returned` points, «read
  // off its history» (DEVLOG 02.12). Counted from mid-week this already holds.
  test('counted whole after a reset key: the points the week moved, the key’s return among them', () => {
    const day5 = START + 5 * 24 * HOUR
    // 70, then 75 by day 5; the key, the next fresh answer reads 1; then 6: 80 points spent.
    const key = withReading(week(75, [[day5 - 2 * HOUR, 70], [day5, 75]]), 'seven_day', 1, RESET, day5 + HOUR, true)
    const later = withReading(key, 'seven_day', 6, RESET, day5 + 12 * HOUR, true)
    expect(later.returned).toBe(74)
    // Counted from an hour before day 5: 5 points to the key and 5 after it.
    expect(projectsView(wp({ big: 1500, small: 500 }, day5 - HOUR), later, day5 + 13 * HOUR)!.limit).toBe(10)
    const v = projectsView(wp({ big: 1500, small: 500 }), later, day5 + 13 * HOUR)!
    expect(v.limit).toBe(80)
    expect(v.rows.map(r => r.pct)).toEqual([60, 20])
    // Right after the key, at 1 used: 75 points were spent, not «under two».
    expect(projectsView(wp({ big: 1500, small: 500 }), key, day5 + 2 * HOUR)!.limit).toBe(75)
  })

  test('the limit of another window says nothing of this one', () => {
    expect(projectsView(wp({ a: 3, b: 1 }), week(90, [], RESET + WEEK), NOW)!.limit).toBeUndefined()
  })

  test('a window that ended shows nothing', () => {
    expect(projectsView(wp({ a: 3, b: 1 }), week(90), RESET + MIN)).toBeUndefined()
  })

  test(`past ${PROJECTS_TOP} projects the rest share one row`, () => {
    const usd: Record<string, number> = {}
    for (let i = 1; i <= 9; i++) usd[`p${i}`] = i
    const v = projectsView(wp(usd), week(45), NOW)!
    expect(v.rows).toHaveLength(PROJECTS_TOP)
    expect(v.rows.slice(0, -1).map(r => r.label)).toEqual(['p9', 'p8', 'p7', 'p6', 'p5'])
    expect(v.rows[PROJECTS_TOP - 1]).toEqual({ label: '', usd: 10, pct: 10, others: 4 })
  })

  test('dollars: whole from a hundred on, cents below', () => {
    expect(fmtWeekUsd(827.4)).toBe('$827')
    expect(fmtWeekUsd(4.2)).toBe('$4.20')
    expect(fmtWeekUsd(827.4, WORDS.ru)).toBe('827\u00a0$')
    expect(fmtWeekUsd(4.2, WORDS.ru)).toBe('4,20\u00a0$')
  })

  test('the text: a head with the week’s total and what the percents are of, a row per project', () => {
    const w = WORDS.ru
    const v = projectsView(wp({ 'inbox-triage': 827, 'fabrika-kontenta': 624, yadro: 274 }), week(60), NOW)!
    const { head, rows } = projectsText(v, NOW, w, n => fmtPct(n, w), (at, from) => fmtClock(at, from, w))
    expect(head).toBe('неделя по проектам  1725\u00a0$ · % от недельного лимита (всего 60 %)')
    // The label padded to the longest (16), the dollars to 7, the percent to 6:
    // Russian writes a no-break space before the sign.
    expect(rows[0]).toBe(`  ${'inbox-triage'.padEnd(16)}  ${'827\u00a0$'.padStart(7)}  ${'29\u00a0%'.padStart(6)}`)
    expect(rows[2]).toBe(`  ${'yadro'.padEnd(16)}  ${'274\u00a0$'.padStart(7)}  ${'9,5\u00a0%'.padStart(6)}`)
  })

  test('counted from mid-week, the head says since when', () => {
    const w = WORDS.en
    const since = NOW - 3 * HOUR
    const v = projectsView(wp({ a: 3, b: 1 }, since), week(31, [[since - HOUR, 30]]), NOW)!
    const { head } = projectsText(v, NOW, w, n => fmtPct(n, w), (at, from) => fmtClock(at, from, w))
    expect(head).toBe(`week by project  $4.00 · % of counted spend · counted since ${fmtClock(since, NOW, w)}`)
  })
})

// The mod against the engine: every session counts into the shared key, and
// /pace shows the section.
const DIR = '/tmp/x'
// The machine's store with a version per key, as 2.1.333 keeps it; `between`
// runs once, before this session's first write to `pace:projects`: another
// session's write landing between this one's read and its write.
function engine(
  on: On,
  entries: Record<string, unknown>,
  root = '/work/inbox-triage',
  startedAt = NOW - 10 * MIN,
  between?: (put: (key: string, value: unknown) => void) => void,
) {
  const slots = new Map<string, { value: unknown; version: number }>()
  const put = (key: string, value: unknown) => slots.set(key, { value, version: (slots.get(key)?.version ?? 0) + 1 })
  for (const [k, v] of Object.entries(entries)) put(k, v)
  let race = between
  on('store.get', (_, e) => {
    const slot = slots.get(e.key)
    return (e as { isVersioned?: boolean }).isVersioned === true ? { value: slot?.value, version: slot?.version ?? 0 } : { value: slot?.value }
  })
  on('store.set', (_, e) => {
    if (race !== undefined && e.key === PROJECTS_KEY) {
      const other = race
      race = undefined
      other(put)
    }
    const ifVersion = (e as { ifVersion?: number }).ifVersion
    const version = slots.get(e.key)?.version ?? 0
    if (ifVersion !== undefined && ifVersion !== version) return { value: { isSet: false, version } }
    put(e.key, e.value)
    return { value: ifVersion === undefined ? undefined : { isSet: true, version: version + 1 } }
  })
  mock.clock(on, { now: NOW })
  on('session.version', () => ({ value: { version: '2.1.334', base: '2.1.334', builtAt: '2026-12-01T00:00:00Z' } }))
  mock.env(on, { TMPDIR: `${DIR}/` })
  on('session.id', () => ({ value: 's-proj' }))
  on('session.root', () => ({ value: root }))
  on('fs.write', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: false }))
  on('fs.read', (_$, e) => {
    throw new Error(`ENOENT ${e.path}`)
  })
  on('fs.list', () => ({ value: [] }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('session.start', () => ({ cwd: '/work' }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd: 0 }, startedAt } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('ui.status', () => ({ value: undefined }))
  return (key: string) => slots.get(key)?.value
}

const measured = (usd: number, used = 40, resetsAt = RESET) => ({
  context: { window: 1_000_000, percent: 20 },
  rateLimits: [{ kind: 'seven_day', percentUsed: used, resetsAt: new Date(resetsAt).toISOString() }],
  cost: { usd },
  changed: ['cost' as const, 'rateLimits' as const],
})

describe('the week by project in the mod', () => {
  test('a headless session counts its spend into the shared week, under its project', async ($, on) => {
    const value = engine(on, { [PROJECTS_KEY]: wp({ yadro: 10 }) })
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(1.5))
    await $.session.measure(measured(4))
    expect(value(PROJECTS_KEY)).toEqual(wp({ yadro: 10, 'inbox-triage': 4 }))
  })

  test('a session older than an hour counts only what it spends from here on', async ($, on) => {
    const value = engine(on, { [PROJECTS_KEY]: wp({ yadro: 10 }) }, '/work/inbox-triage', NOW - 5 * HOUR)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    await $.session.measure(measured(40))
    await $.session.measure(measured(42.5))
    expect(value(PROJECTS_KEY)).toEqual(wp({ yadro: 10, 'inbox-triage': 2.5 }))
  })

  test('the first spend after the reset starts the new window and keeps the old as :prev', async ($, on) => {
    const old = wp({ yadro: 900, site: 50 }, START - WEEK, START)
    const value = engine(on, { [PROJECTS_KEY]: old })
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    await $.session.measure(measured(2, 1))
    expect(value(PROJECTS_KEY)).toEqual(wp({ 'inbox-triage': 2 }))
    expect(value(`${PROJECTS_KEY}:prev`)).toEqual(old)
  })

  test('another session’s write in between: this one redoes its count over it, both kept', async ($, on) => {
    const value = engine(on, { [PROJECTS_KEY]: wp({ yadro: 10 }) }, '/work/inbox-triage', NOW - 10 * MIN, put =>
      put(PROJECTS_KEY, wp({ yadro: 13 })),
    )
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    await $.session.measure(measured(2))
    expect(value(PROJECTS_KEY)).toEqual(wp({ yadro: 13, 'inbox-triage': 2 }))
  })

  test('a worktree’s spend counts for its project', async ($, on) => {
    const value = engine(on, {}, '/work/yadro/.claude/worktrees/fix-42')
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    await $.session.measure(measured(3))
    expect((value(PROJECTS_KEY) as WeekProjects).usd).toEqual({ yadro: 3 })
  })

  test('/pace shows the week by project', async ($, on) => {
    engine(on, { [PROJECTS_KEY]: wp({ 'fabrika-kontenta': 30, yadro: 10 }) })
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    await $.session.measure(measured(20))
    await $.command.run({ command: 'pace', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } })
    const ui = await $.ui.mount({
      plugin: 'pace-band',
      surface: 'terminal',
      component: 'Pane',
      requestId: 'pace',
      props: { title: 'pace', isFocused: false, bodyColumns: 120, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    })
    const shown = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(shown).toContain('week by project  $60.00 · % of weekly limit (40% total)')
    expect(shown).toMatch(/\n  fabrika-kontenta +\$30\.00 +20%/)
    expect(shown).toMatch(/\n  inbox-triage +\$20\.00 +13%/)
  })
})
