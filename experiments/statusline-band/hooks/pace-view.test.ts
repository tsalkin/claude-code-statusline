import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import type { LimitWindow } from '../types'
import { OFFERS } from './offers'
import { fmtClock, hourChart, weekChart, withReading } from './pace'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const NOW = Date.parse('2026-11-27T05:40:00Z')
const DIR = '/tmp/claude-501'
// The weekly window 50 h in, 118 h to its reset: 29.8 % of its time gone.
const RESET = NOW + 118 * HOUR
const START = RESET - 7 * DAY

describe('the window’s history', () => {
  test('a reading of an older window is stale: the new window keeps its history', () => {
    // 27.11: right after a reset, an idle session's last answer still names the
    // old window; it used to start the history over.
    const saved: LimitWindow = { kind: 'seven_day', used: 3, resetsAt: RESET, points: [{ t: NOW - HOUR, used: 3 }] }
    expect(withReading(saved, 'seven_day', 66, RESET - 7 * DAY, NOW)).toBe(saved)
  })
})

describe('charts', () => {
  const w: LimitWindow = { kind: 'seven_day', used: 40, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: START + 24 * HOUR, used: 30 }] }

  test('the week: one column a day, blank ahead, above the even line where ahead of it', () => {
    // Day 1 ends at 30 (even 14.3), day 2 at 39.2 (28.6); day 3 so far 40
    // against its end's 42.9.
    const cells = weekChart(w, NOW, 7)
    expect(cells.map(c => c.char).join('')).toBe('▃▄▄    ')
    expect(cells.map(c => c.tone)).toEqual(['above', 'above', 'below', 'none', 'none', 'none', 'none'])
  })

  test('the last hours: an hour above the allowance stands out, a quiet one is blank', () => {
    // 40 by two hours ago, nothing since: 0.83 in the hour before, then none;
    // the scale is that hour, above twice the allowance of 0.3.
    const quiet: LimitWindow = { kind: 'seven_day', used: 40, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - 2 * HOUR, used: 40 }] }
    const { cells, top } = hourChart(quiet, NOW, 3, 0.3)
    expect(Math.round(top * 100)).toBe(83)
    expect(cells.map(c => c.tone)).toEqual(['above', 'none', 'none'])
    expect(cells[0]!.char).toBe('█')
  })
})

function engine(on: On, week: LimitWindow, files: Record<string, string>, k: object = { v: 2, k: 27.1, from: 'fleet', resetsAt: RESET, at: NOW - DAY }, now = NOW, kept?: Map<string, unknown>) {
  const clock = mock.clock(on, { now })
  if (kept === undefined) mock.store(on, { 'pace:seven_day': week, 'pace:k': k })
  else {
    // A store the test can look into.
    kept.set('pace:seven_day', week)
    on('store.get', (_$, e) => ({ value: kept.get(e.key) }))
    on('store.set', (_$, e) => {
      kept.set(e.key, e.value)
      return { value: undefined }
    })
  }
  mock.env(on, { TMPDIR: `${DIR}/` })
  on('session.id', () => ({ value: 's-self' }))
  on('session.root', () => ({ value: '/work/claude-code-statusline' }))
  on('fs.write', (_$, e) => {
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.exists', (_$, e) => ({ value: e.path in files }))
  on('fs.read', (_$, e) => {
    if (!(e.path in files)) throw new Error(`ENOENT ${e.path}`)
    return { value: files[e.path]! }
  })
  on('fs.list', () => ({
    value: Object.keys(files)
      .filter(p => p.startsWith(`${DIR}/`))
      .map(p => ({ name: p.slice(DIR.length + 1), kind: 'file' as const, size: files[p]!.length, mtimeMs: now, isLink: false })),
  }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('session.start', () => ({ cwd: '/work' }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd: 0 }, startedAt: NOW - HOUR } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('ui.status', () => ({ value: undefined }))
  return clock
}

// Another session spent $36.86 in the last hour: 1.36 points an hour at $27.1.
const RUN = {
  [`${DIR}/pace-band-fleet-s-other.json`]: JSON.stringify({
    v: 1,
    id: 's-other',
    project: 'tsalkin-ai',
    startedAt: NOW - 2 * HOUR,
    at: NOW - 5 * MIN,
    samples: [
      { at: NOW - 60 * MIN, usd: 0 },
      { at: NOW - 5 * MIN, usd: 27.1 * 1.36 },
    ],
  }),
}

const measured = (used: number) => ({
  context: { window: 1_000_000, percent: 20 },
  rateLimits: [{ kind: 'seven_day', percentUsed: used, resetsAt: new Date(RESET).toISOString() }],
  cost: { usd: 0 },
  changed: ['rateLimits' as const, 'cost' as const],
})

const pane = async ($: Engine) => {
  await $.command.run({ command: 'pace', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } })
  const ui = await $.ui.mount({
    plugin: 'pace-band',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'pace',
    props: { title: 'pace', isFocused: false, bodyColumns: 120, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  return (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
}

const band = async ($: Engine) => {
  const ui = await $.ui.mount({
    plugin: 'pace-band',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 160, scroll: { offset: 0, bodyRows: 6 }, view: {} },
  })
  return (await ui.findAll({ type: 'Text' })).map(t => t.text).join('|')
}

describe('pace now in /pace and the band', () => {
  test('/pace: the run’s speed against the allowance, and how long such work lasts', async ($, on) => {
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, { ...RUN })
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const shown = await pane($)
    expect(shown).toContain(`now 1.4%/h (2× the 0.69%/h allowance), working since ${fmtClock(NOW - 60 * MIN, NOW)}`)
    expect(shown).toContain('% daily budget')
    // The even line 10.8 points ahead at 0.77 an hour faster than it; the week
    // at the window's average after the run (0.38); the 81 left at 1.36.
    // A row each: joined, they outgrew the pane (27.11, live).
    expect(shown).toContain('\n   even line after 14h at this pace\n')
    expect(shown).toContain('\n   1d 13h more at this pace, then usual pace to reset\n')
    expect(shown).toContain('\n   2d 12h nonstop at this pace uses up the weekly limit\n')
    expect(shown).toContain('week ')
    expect(shown).toContain('hourly over the last 24h')
    // The week by day (owner 18.12): the heading, today against its share.
    expect(shown).toContain('by day, from 04:00 · ┊ daily share at an even pace until reset: ')
    // Today, one decimal, no «so far» (owner 18.12); a blank row before the block.
    expect(shown).toMatch(/\d+\.\d% of \d+\.\d%( · \d+\.\d% left| · over its share)/)
    expect(shown).toContain('\n \n   by day, from 04:00')
  })

  test('K kept while use counted half, read once it counts whole: the same speed (BL-39)', async ($, on) => {
    // $54.20 a point at half is $27.10 at the usual count: 1.4 an hour, not 0.7.
    const half = { v: 2, k: 54.2, from: 'fleet', resetsAt: RESET, at: OFFERS[0]!.to - HOUR }
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, { ...RUN }, half)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    expect(await pane($)).toContain('now 1.4%/h (2× the 0.69%/h allowance)')
  })

  test('K measured while use counts half goes to the store as the limit counts it', async ($, on) => {
    // Ten hours into the offer: 3 points of the limit over three hours of $54 each.
    const now = OFFERS[0]!.from + 10 * HOUR
    const resetsAt = now + 60 * HOUR
    const points = [0, 10, 11, 12, 13].map((used, i) => ({ t: i === 0 ? resetsAt - 7 * DAY : now - (4 - i) * HOUR, used }))
    const samples = [0, 1, 2, 3].map(i => ({ at: now - (3 - i) * HOUR, usd: 54 * i }))
    const files = { [`${DIR}/pace-band-fleet-s-other.json`]: JSON.stringify({ v: 1, id: 's-other', project: 'tsalkin-ai', startedAt: now - 4 * HOUR, at: now, samples }) }
    const kept = new Map<string, unknown>()
    engine(on, { kind: 'seven_day', used: 13, resetsAt, points }, files, {}, now, kept)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure({ ...measured(13), rateLimits: [{ kind: 'seven_day', percentUsed: 13, resetsAt: new Date(resetsAt).toISOString() }] })
    expect(Math.round((kept.get('pace:k') as { k: number }).k)).toBe(54)
    expect((kept.get('pace:k') as { at: number }).at).toBe(now)
  })

  test('/pace: such work that lasts to the reset says so, not a span past it', async ($, on) => {
    // 30.11: «без остановок лимит кончится через 1д 21ч» from a speed five
    // times over; at the true one the span ran past the reset. $13.55 in the
    // hour at $27.1 a point: 0.5 an hour, the 81 left last 162 h of 118.
    const slow = { [`${DIR}/pace-band-fleet-s-other.json`]: RUN[`${DIR}/pace-band-fleet-s-other.json`]!.replace(String(27.1 * 1.36), String(27.1 * 0.5)) }
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, slow)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const shown = await pane($)
    expect(shown).toContain('\n   even nonstop at this pace, the weekly limit lasts until the reset\n')
    expect(shown).not.toContain('uses up the weekly limit')
    expect(shown).not.toContain('even line after')
  })

  test('/pace: a K kept before 0.21.2 is not read; dollars an hour until a new one', async ($, on) => {
    // 30.11: $5.81 a point measured over records cut to five hours.
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, { ...RUN }, { k: 5.81, resetsAt: RESET, at: NOW - HOUR })
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const shown = await pane($)
    expect(shown).toContain('now $37/h (working since')
    expect(shown).not.toContain('allowance), working since')
  })

  test('the line\u2019s file: the speed, its share of the allowance, today\u2019s budget', async ($, on) => {
    const files: Record<string, string> = { ...RUN }
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, files)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    expect(files[`${DIR}/pace-band-speed.txt`]).toMatch(new RegExp(`^${Math.floor(NOW / 1000)}\\|fast\\|⚡1\\.4%/h 2×( · \\S.* left today)?\\n1\\.4\\|2\\|(\\d+|lasts)\\n$`))
  })

  test('the line\u2019s file: red once today\u2019s budget is spent; cleared once the run ends', async ($, on) => {
    const midnight = new Date(NOW)
    midnight.setHours(0, 0, 0, 0)
    const files: Record<string, string> = { ...RUN }
    const clock = engine(on, { kind: 'seven_day', used: 40, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: Math.max(midnight.getTime(), START + MIN), used: 1 }] }, files)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(40))
    expect(files[`${DIR}/pace-band-speed.txt`]).toContain('|over|⚡1.4%/h ')
    expect(files[`${DIR}/pace-band-speed.txt`]).toContain(" · over today's budget\n1.4|")
    expect(files[`${DIR}/pace-band-speed.txt`]).toMatch(/\|over\n$/)
    delete files[`${DIR}/pace-band-fleet-s-other.json`]
    // The next read of the fleet, 30 s on.
    await clock.advance(31_000)
    await $.session.measure(measured(40))
    expect(files[`${DIR}/pace-band-speed.txt`]).toBe('\n')
  })

  test('the line\u2019s file: the figures are the same whatever this session\u2019s language (BL-49)', async ($, on) => {
    const files: Record<string, string> = { ...RUN }
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, files)
    on('settings.read', () => ({ value: { language: 'Russian' } }))
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const [text, figures] = files[`${DIR}/pace-band-speed.txt`]!.split('\n')
    expect(text).toContain('⚡1,4')
    expect(figures).toMatch(/^1\.4\|2\|(\d+|lasts)$/)
  })

  test('the line\u2019s file: none from a headless session', async ($, on) => {
    const files: Record<string, string> = { ...RUN }
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, files)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(19))
    expect(files[`${DIR}/pace-band-speed.txt`]).toBeUndefined()
  })

  // The line's W:/Н: (owner 1534 А, 28.11): the week as the fleet last read it.
  test('the week file: the reading, its time and the reset', async ($, on) => {
    const files: Record<string, string> = {}
    engine(on, { kind: 'seven_day', used: 21, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 21 }] }, files)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(22))
    expect(files[`${DIR}/pace-band-week.txt`]).toBe(`${Math.floor(NOW / 1000)}|22|${RESET / 1000}\n`)
  })

  test('the week file: a lower reading of an idle session does not write the week back down', async ($, on) => {
    // 28.11: an idle session's answer said 45 while the week stood at 49.
    const files: Record<string, string> = {}
    engine(on, { kind: 'seven_day', used: 49, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 49 }] }, files)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(45))
    expect(files[`${DIR}/pace-band-week.txt`]).toBe(`${Math.floor((NOW - HOUR) / 1000)}|49|${RESET / 1000}\n`)
  })

  test('the week file: none from a headless session', async ($, on) => {
    const files: Record<string, string> = {}
    engine(on, { kind: 'seven_day', used: 23, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 23 }] }, files)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(24))
    expect(files[`${DIR}/pace-band-week.txt`]).toBeUndefined()
  })

  test('/pace with no run going on: the allowance alone', async ($, on) => {
    engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, {})
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const shown = await pane($)
    expect(shown).toContain('idle · allowance 0.69%/h')
    expect(shown).not.toContain('at this pace')
  })

  // R-Sl1 (05.12), red until fixed. «No spend across the fleet for 20 min ends a
  // run» (docs/PACE-SPEED-DESIGN.md, «Speed now»; DEVLOG 27.11: «the run (spend
  // with no 20-min gap, ≤3 h)»). A session that worked, stood two hours and
  // works again is in a new run. Its record holds one sample a turn, at the
  // turn's end, so the first turn after the lull reads as spent over the whole
  // lull, and the run as begun before it: the speed is the average of the
  // stretch looked back on, not of the work going on.
  test('/pace: two hours with nothing spent end the run; the speed is of the work since', { options: { refresh: 0 } }, async ($, on) => {
    const clock = engine(on, { kind: 'seven_day', used: 19, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: NOW - HOUR, used: 19 }] }, {})
    on('turn.start', (_$, e) => ({ turnId: e.turnId }))
    on('turn.complete', () => ({ text: '' }))
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    // A turn of five minutes; the session's cost is measured as it ends.
    const turn = async (turnId: string, usd: number) => {
      await $.turn.start({ text: 'go', turnId })
      await clock.advance(5 * MIN)
      await $.turn.complete({ reason: 'answer' as const, answer: '', durationMs: 5 * MIN, isAborted: false, turnId })
      await $.session.measure({ context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd }, changed: ['cost' as const] })
    }
    await turn('t1', 10)
    await turn('t2', 20)
    await clock.advance(120 * MIN)
    await turn('t3', 30)
    await turn('t4', 40)
    await turn('t5', 50)
    const row = (await pane($)).split('\n').find(l => l.includes('working since')) ?? ''
    // The run began with the third turn, not at the first sample before the lull.
    expect(row).not.toContain(`working since ${fmtClock(NOW + 5 * MIN, NOW + 145 * MIN)}`)
    // $30 in the 15 minutes since the lull, at $27.1 a point: 4.4 points an hour
    // (from before the lull, $50 in 140 minutes: 0.79).
    expect(2).toBeLessThan(Number(/now ([\d.]+)%\/h/.exec(row)?.[1] ?? 0))
  })

  test('the band: today’s budget spent while a run is on', async ($, on) => {
    // 1 at local midnight, 40 now: far past a day's share of the 99 left.
    const midnight = new Date(NOW)
    midnight.setHours(0, 0, 0, 0)
    const at = Math.max(midnight.getTime(), START + MIN)
    engine(on, { kind: 'seven_day', used: 40, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: at, used: 1 }] }, { ...RUN })
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(40))
    expect(await band($)).toContain("over today's budget")
  })

  test('the band: no budget word with no run going on', async ($, on) => {
    const midnight = new Date(NOW)
    midnight.setHours(0, 0, 0, 0)
    engine(on, { kind: 'seven_day', used: 40, resetsAt: RESET, points: [{ t: START, used: 0 }, { t: Math.max(midnight.getTime(), START + MIN), used: 1 }] }, {})
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(40))
    expect(await band($)).not.toContain('budget')
  })

  test('a reading of a newer window keeps the ended one for last week’s figure', async ($, on) => {
    const files: Record<string, string> = {}
    engine(on, { kind: 'seven_day', used: 60, resetsAt: START, points: [{ t: START - 7 * DAY, used: 0 }, { t: START - DAY, used: 55 }, { t: START - HOUR, used: 60 }] }, files)
    await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
    await $.session.measure(measured(19))
    const shown = await pane($)
    // Last week at this point: 50 h into it, between 0 and 55, ~16.9.
    expect(shown).toMatch(/[+−]\d+(\.\d)? vs the same point last week \(was \d+(\.\d)?%\)/)
  })
})
