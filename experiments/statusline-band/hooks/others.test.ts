import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { otherRows, parseLimitsFile } from './others'

// Other subscriptions in /pace (owner 18.12, «3204 А»): the hub's file of the
// owner's other LLM limits. The day's start is GMT+8 by arithmetic here, so the
// test does not hang on the machine's zone.

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const ZONE = 8 * HOUR
const at = (s: string) => Date.parse(`${s}+08:00`)
const dayStart = (t: number) => Math.floor((t + ZONE - 4 * HOUR) / DAY) * DAY - ZONE + 4 * HOUR

const NOW = at('2026-12-18T12:00')
const READ = at('2026-12-14T07:25')
// As the hub's collector wrote it on 18.12: Codex's week and 5 hours, read 14.12.
const FILE = (more: object[] = [], weekPoints: [number, number][] = [[READ, 6]]) =>
  JSON.stringify({
    updated: NOW - 20 * MIN,
    windows: [
      { key: 'codex/codex/week', provider: 'codex', plan: 'team', kind: 'week', used: weekPoints[weekPoints.length - 1]![1], resetsAt: at('2026-12-21T00:27'), span: 7 * DAY, source: 'measured', at: weekPoints[weekPoints.length - 1]![0], note: null, points: weekPoints },
      { key: 'codex/codex/5h', provider: 'codex', plan: 'team', kind: '5h', used: 6, resetsAt: at('2026-12-14T12:25'), span: 5 * HOUR, source: 'measured', at: READ, note: null, points: [[READ, 6]] },
      ...more,
    ],
  })
const close = (a: number | undefined, b: number) => expect(Math.round((a ?? NaN) * 100)).toBe(Math.round(b * 100))

describe('the limits file', () => {
  test('its windows; one without a provider, a use or a reading time left out; not JSON gives none', () => {
    const f = parseLimitsFile(FILE([{ provider: 'x', kind: 'week' }, { kind: 'week', used: 1, at: NOW }]))
    expect(f.updated).toBe(NOW - 20 * MIN)
    expect(f.windows.map(w => w.key)).toEqual(['codex/codex/week', 'codex/codex/5h'])
    expect(f.windows[0]!.points).toEqual([[READ, 6]])
    expect(f.windows[0]!.note).toBeUndefined()
    expect(parseLimitsFile('{').windows).toEqual([])
    expect(parseLimitsFile('[]').windows).toEqual([])
  })
})

describe('the rows', () => {
  test('a window reset since its reading is stale: what it holds now is not known', () => {
    const rows = otherRows(parseLimitsFile(FILE()).windows, NOW, dayStart)
    expect(rows.map(r => [r.kind, r.stale])).toEqual([['week', false], ['5h', true]])
    expect(rows[1]!.elapsed).toBeUndefined()
  })

  test('the week: time gone, and today’s even share by the working hours left', () => {
    const [week] = otherRows(parseLimitsFile(FILE()).windows, NOW, dayStart)
    // 14.12 00:27 to 21.12 00:27; at 18.12 12:00, 4 d 11.55 h of 7 d gone.
    close(week!.elapsed, (100 * (NOW - (at('2026-12-21T00:27') - 7 * DAY))) / (7 * DAY))
    // 94 left at today's 04:00, over 19 + 19 + 15.45 working hours to the reset.
    close(week!.share, (94 * 19) / (19 + 19 + 15.45))
    // No reading today: today's spend is not known, not zero.
    expect(week!.today).toBeUndefined()
  })

  test('a reading today: today’s spend by the readings', () => {
    const [week] = otherRows(parseLimitsFile(FILE([], [[READ, 6], [at('2026-12-18T10:00'), 15]])).windows, NOW, dayStart)
    expect(week!.today).toBeDefined()
    expect(week!.today! > 0 && week!.today! <= 9).toBe(true)
  })

  test('a week read only today: the even share of a day from what is left now (Antigravity, 18.12)', () => {
    const agy = { key: 'antigravity/gemini-weekly/week', provider: 'antigravity', plan: 'Google AI Pro', kind: 'week', used: 38.9, resetsAt: at('2026-12-21T12:00'), at: NOW - MIN, points: [[NOW - MIN, 38.9]] }
    const [row] = otherRows(parseLimitsFile(JSON.stringify({ windows: [agy] })).windows, NOW, dayStart)
    // 12:00 to 04:00 today is 16 h of work, then 19 and 19, then 09:00 to 12:00 on the 21st: 57 h.
    close(row!.share, (61.1 * 19) / (16 + 19 + 19 + 3))
  })

  test('Antigravity on 18.12: a quota’s windows together, the untouched 3p ones hidden, a first reading today no spend', () => {
    const agy = (bucket: string, kind: string, used: number, resetsAt?: number) => ({
      key: `antigravity/${bucket}/${kind}`, provider: 'antigravity', plan: 'Google AI Pro', kind, used, at: NOW - MIN, points: [[NOW - MIN, used]], ...(resetsAt === undefined ? {} : { resetsAt }),
    })
    const file = JSON.stringify({ windows: [agy('3p-weekly', 'week', 0), agy('gemini-weekly', 'week', 38.9, at('2026-12-21T12:33')), agy('3p-5h', '5h', 0), agy('gemini-5h', '5h', 6.2, NOW + 3 * HOUR), agy('3p-weekly-used', 'week', 2, at('2026-12-21T12:33'))] })
    const rows = otherRows(parseLimitsFile(file).windows, NOW, dayStart)
    expect(rows.map(r => r.key)).toEqual(['antigravity/gemini-weekly/week', 'antigravity/gemini-5h/5h', 'antigravity/3p-weekly-used/week'])
    expect(rows[0]!.today).toBeUndefined()
    expect(rows[0]!.share).toBeDefined()
  })

  test('Antigravity on 20.12: the week used up stops its 5 hours, not another quota’s (owner «3352 В»)', () => {
    const agy = (bucket: string, kind: string, used: number, resetsAt?: number) => ({
      key: `antigravity/${bucket}/${kind}`, provider: 'antigravity', plan: 'Google AI Pro', kind, used, at: NOW - MIN, points: [[NOW - MIN, used]], ...(resetsAt === undefined ? {} : { resetsAt }),
    })
    const week = at('2026-12-21T12:33')
    const file = JSON.stringify({ windows: [agy('gemini-weekly', 'week', 100, week), agy('gemini-5h', '5h', 0, NOW - HOUR), agy('3p-weekly', 'week', 2, week), agy('3p-5h', '5h', 1, NOW + HOUR)] })
    const rows = otherRows(parseLimitsFile(file).windows, NOW, dayStart)
    const by = (k: string) => rows.find(r => r.key === k)!
    expect(by('antigravity/gemini-5h/5h').paused).toBe(week)
    expect(by('antigravity/3p-5h/5h').paused).toBeUndefined()
    expect(by('antigravity/gemini-weekly/week').paused).toBeUndefined()
    // A week used up but past its reset says nothing about the 5 hours now.
    const reset = otherRows(parseLimitsFile(JSON.stringify({ windows: [agy('gemini-weekly', 'week', 100, NOW - MIN), agy('gemini-5h', '5h', 0, NOW + HOUR)] })).windows, NOW, dayStart)
    expect(reset.find(r => r.kind === '5h')!.paused).toBeUndefined()
  })

  test('a reading older than six hours is old; a younger one is not; a stale window is not old', () => {
    const w = (age: number, resetsAt: number) => ({ key: `codex/codex/week`, provider: 'codex', kind: 'week', used: 50, resetsAt, span: 7 * DAY, at: NOW - age, points: [[NOW - age, 50]] })
    const of = (x: object) => otherRows(parseLimitsFile(JSON.stringify({ windows: [x] })).windows, NOW, dayStart)[0]!
    expect(of(w(6 * HOUR, NOW + DAY)).old).toBe(true)
    expect(of(w(6 * HOUR - MIN, NOW + DAY)).old).toBe(false)
    expect(of(w(7 * HOUR, NOW - MIN)).old).toBe(false)
  })

  test('a limit reached, as a note window; providers together, week before 5 hours', () => {
    const note = { key: 'antigravity/quota/note', provider: 'antigravity', kind: 'note', used: 100, resetsAt: NOW + 3 * HOUR, at: NOW - HOUR, note: 'Individual quota reached', points: [] }
    const rows = otherRows(parseLimitsFile(FILE([note])).windows, NOW, dayStart)
    expect(rows.map(r => r.key)).toEqual(['antigravity/quota/note', 'codex/codex/week', 'codex/codex/5h'])
    expect(rows[0]!.stale).toBe(false)
    expect(rows[0]!.note).toBe('Individual quota reached')
  })
})

// The mod against the engine: the block only with the option set and its file there.
const HOME = '/home/m'
const PANE_PROPS = { title: 'pace', isFocused: false, bodyColumns: 120, placement: 'dock' as const, scroll: { offset: 0, bodyRows: 40 }, view: {} }

function engine(on: On, files: Record<string, string>) {
  mock.clock(on, { now: NOW })
  mock.store(on, {})
  mock.env(on, { HOME, TMPDIR: '/tmp/x/' })
  on('session.id', () => ({ value: 's-oth' }))
  on('session.root', () => ({ value: '/work/p' }))
  on('fs.exists', (_$, e) => ({ value: e.path in files }))
  on('fs.stat', (_$, e) => {
    if (e.path in files) return { value: { kind: 'file' as const, size: files[e.path]!.length, mtimeMs: NOW, isLink: false } }
    throw new Error(`ENOENT ${e.path}`)
  })
  on('fs.read', (_$, e) => {
    if (!(e.path in files)) throw new Error(`ENOENT ${e.path}`)
    return { value: files[e.path]! }
  })
  on('fs.list', () => ({ value: [] }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd: 0 }, startedAt: NOW - 10 * MIN } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
}

const pane = async ($: Engine) => {
  await $.command.run({ command: 'pace', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } })
  return (await (await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS })).findAll({ type: 'Text' }))
    .map(t => t.text)
    .join('|')
}

describe('other subscriptions in /pace', () => {
  test('the option names the file: the block with Codex’s week and its stale 5 hours', {
    options: { limitsFile: '~/limits.json', language: 'en' },
  }, async ($, on) => {
    engine(on, { [`${HOME}/limits.json`]: FILE() })
    const shown = await pane($)
    expect(shown).toContain('other subscriptions · file 20m ago · ↻ reset · ┊ daily share · ◷ reading')
    expect(shown).toContain('GPT · tm · 7d')
    expect(shown).toContain('GPT · tm · 5h')
    // Read 14.12, four days before: its age first, no share (owner 20.12, «3352 В»).
    expect(shown).toMatch(/reading 4d \d+h ago · 94\.0% left then · ↻ [A-Z][a-z]{2} \d{2}:27\|/)
    expect(shown).toContain(' · no reading')
  })

  test('a fresh reading: what is left, the day’s share and no age', {
    options: { limitsFile: '~/limits.json', language: 'en' },
  }, async ($, on) => {
    engine(on, { [`${HOME}/limits.json`]: FILE([], [[NOW - 10 * MIN, 6]]) })
    const shown = await pane($)
    expect(shown).toMatch(/94\.0% left · ↻ [A-Z][a-z]{2} \d{2}:27 · ┊ /)
    expect(shown).not.toContain('left then')
  })

  test('Antigravity is «agy», the Gemini app «Gem»; a used-up week stops the 5 hours', {
    options: { limitsFile: '~/limits.json', language: 'en' },
  }, async ($, on) => {
    const week = at('2026-12-21T12:33')
    const win = (key: string, provider: string, kind: string, used: number, resetsAt: number) => ({ key, provider, plan: 'Google AI Pro', kind, used, resetsAt, at: NOW - MIN, points: [[NOW - MIN, used]] })
    const file = JSON.stringify({ updated: NOW, windows: [
      win('antigravity/gemini-weekly/week', 'antigravity', 'week', 100, week),
      win('antigravity/gemini-5h/5h', 'antigravity', '5h', 0, NOW - HOUR),
      { ...win('gemini-app/manual/week', 'gemini-app', 'week', 0, at('2026-12-23T14:47')), plan: 'google-ai-pro' },
    ] })
    engine(on, { [`${HOME}/limits.json`]: file })
    const shown = await pane($)
    expect(shown).toContain('agy · pro · 7d')
    expect(shown).toMatch(/agy · pro · 5h\s*\|inactive until weekly reset · ↻ [A-Z][a-z]{2} \d{2}:33/)
    expect(shown).toContain('Gem · pro · 7d')
    expect(shown).not.toContain('Gem · pro · 5h')
  })

  test('a file with no update time: the heading alone, no empty tail (Redaktsiya 18.12)', {
    options: { limitsFile: '~/limits.json', language: 'en' },
  }, async ($, on) => {
    const { updated: _drop, ...bare } = JSON.parse(FILE()) as Record<string, unknown>
    engine(on, { [`${HOME}/limits.json`]: JSON.stringify(bare) })
    expect((await pane($)).split('|')).toContain('other subscriptions · ↻ reset · ┊ daily share · ◷ reading')
  })

  test('no option: no block, even with the file there', { options: { language: 'en' } }, async ($, on) => {
    engine(on, { [`${HOME}/limits.json`]: FILE() })
    expect(await pane($)).not.toContain('other subscriptions')
  })

  test('the option set, no file yet: no block', { options: { limitsFile: '~/limits.json', language: 'en' } }, async ($, on) => {
    engine(on, {})
    expect(await pane($)).not.toContain('other subscriptions')
  })
})
