import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const SEC = 1000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const NOW = Date.parse('2026-10-03T12:00:00Z')
const RESET = NOW + 3 * HOUR

const PANE_PROPS = {
  title: 'pace',
  isFocused: false,
  bodyColumns: 110,
  placement: 'dock' as const,
  scroll: { offset: 0, bodyRows: 20 },
  view: {},
}

// The 5-hour window as another session of the machine stores it in the shared store.
const window5h = (used: number) => ({ kind: 'five_hour', used, resetsAt: RESET, points: [{ t: NOW - HOUR, used: 30 }] })

// The mod's `refresh` row in /config, under the keys a session lists.
const ROW = { label: 'Refresh (seconds)', kind: 'number', value: 30, isLocked: false } as const
const rows = (...keys: string[]) => keys.map(key => ({ ...ROW, key, provider: { plugin: 'pace-band', tier: 'user' } as const }))

// `limits`: the rate limits the session holds at its start (`$.session.usage()`).
type Setup = { list?: ReturnType<typeof rows>; deny?: string; limits?: { kind: string; percentUsed: number; resetsAt?: string }[] }

// The engine beneath the plugin: it counts the redraws the plugin asks for and
// keeps what /config was asked to set. Its store is the machine's, which other
// sessions write to: the test holds it.
function engine(on: On, setup: Setup = {}) {
  const redraws: string[] = []
  const sets: { key: string; value: unknown }[] = []
  const opened: string[] = []
  const closed: string[] = []
  const store = new Map<string, unknown>([['pace:five_hour', window5h(30)]])
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { TMPDIR: '/tmp/claude-501/' })
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('session.id', () => ({ value: 'a1b2c3d4-0000-4000-8000-000000000001' }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 10 }, rateLimits: setup.limits ?? [], startedAt: NOW } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('fs.write', () => ({ value: undefined }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine band'] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    closed.push(e.id)
    return { value: undefined }
  })
  on('ui.invalidate', (_, e) => {
    redraws.push(e.event)
    return { value: undefined }
  })
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('config.list', () => ({ value: setup.list ?? [] }))
  on('config.set', (_, e) => {
    sets.push({ key: e.key, value: e.value })
    return setup.deny === undefined ? { value: e.value } : { deny: setup.deny }
  })
  on('session.start', () => ({ cwd: '/work' }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  return { redraws, sets, opened, closed, store, clock }
}

const start = ($: Engine, isInteractive = true) => $.session.start({ cwd: '/work', surface: null, isInteractive })

const run = ($: Engine, args: string) =>
  $.command.run({ command: 'pace', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })

const texts = async (ui: { findAll: (q: { type: string }) => Promise<{ text: string }[]> }) =>
  (await ui.findAll({ type: 'Text' })).map(t => t.text).join('|')

describe('refresh while the session is idle', () => {
  test('every 30 s by default: a redraw asked at each tick, none before', async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(29 * SEC)
    expect(redraws).toEqual([])
    await clock.advance(61 * SEC)
    expect(redraws).toEqual(['ui.render', 'ui.render', 'ui.render'])
  })

  test("another session's reading reaches the open /pace at the next tick", async ($, on) => {
    const { store, clock } = engine(on)
    await start($)
    await run($, '')
    const ui = await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS })
    expect(await texts(ui)).toContain('30% used')
    store.set('pace:five_hour', window5h(60))
    expect(await texts(ui)).toContain('30% used')
    await clock.advance(30 * SEC)
    expect(await texts(ui)).toContain('60% used')
  })

  test('a headless session runs no timer', async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($, false)
    await clock.advance(5 * MIN)
    expect(redraws).toEqual([])
  })

  test('the refresh option sets the period', { options: { refresh: 10 } }, async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(30 * SEC)
    expect(redraws).toHaveLength(3)
  })

  test('0 turns it off', { options: { refresh: 0 } }, async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(5 * MIN)
    expect(redraws).toEqual([])
  })

  test('a period out of range is the default', { options: { refresh: 1 } }, async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(30 * SEC)
    expect(redraws).toHaveLength(1)
  })

  test('restarted at each turn, never doubled', async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(20 * SEC)
    await $.turn.start({ text: 'go', turnId: 't1' })
    await clock.advance(20 * SEC)
    expect(redraws).toEqual([])
    await clock.advance(10 * SEC)
    expect(redraws).toEqual(['ui.render'])
  })

  // Claude Code 2.1.334: "a mod on that event can now hear it twice" (a plugin
  // that finishes loading after the session started). The second start restarts
  // the one timer, it does not add another.
  test('session.start heard twice: one timer, restarted', async ($, on) => {
    const { redraws, clock } = engine(on)
    await start($)
    await clock.advance(20 * SEC)
    await start($)
    await clock.advance(20 * SEC)
    expect(redraws).toEqual([])
    await clock.advance(10 * SEC)
    expect(redraws).toEqual(['ui.render'])
    await clock.advance(30 * SEC)
    expect(redraws).toEqual(['ui.render', 'ui.render'])
  })
})

// /pace <seconds> sets the mod's own `refresh` row in /config.
describe('pace command: refresh', () => {
  test('/pace 10 sets the row the session lists and ticks at once every 10 s', async ($, on) => {
    const { redraws, sets, clock } = engine(on, { list: rows('pace-band@tsalkin.language', 'pace-band@tsalkin.refresh') })
    await start($)
    expect((await run($, ' 10 ')).text).toBe('The band and /pace refresh every 10s while the session is idle')
    expect(sets).toEqual([{ key: 'pace-band@tsalkin.refresh', value: 10 }])
    await clock.advance(20 * SEC)
    expect(redraws).toHaveLength(2)
  })

  test('/pace 0 stops it, in Russian', { options: { language: 'ru' } }, async ($, on) => {
    const { redraws, sets, clock } = engine(on, { list: rows('pace-band.refresh') })
    await start($)
    expect((await run($, '0')).text).toBe('Полоса и /pace обновляются только по событиям Claude Code')
    expect(sets).toEqual([{ key: 'pace-band.refresh', value: 0 }])
    await clock.advance(5 * MIN)
    expect(redraws).toEqual([])
  })

  test('a period out of range: how to use it, nothing set', async ($, on) => {
    const { sets } = engine(on, { list: rows('pace-band.refresh') })
    await start($)
    expect((await run($, '3')).text).toContain('/pace 0 turns that off')
    expect((await run($, '7200')).text).toContain('/pace 5 to /pace 3600')
    expect(sets).toEqual([])
  })

  test('a refused change says so and keeps the timer as it was', async ($, on) => {
    const { redraws, clock } = engine(on, { list: rows('pace-band.refresh'), deny: 'locked by policy' })
    await start($)
    expect((await run($, '10')).text).toBe('Refresh not changed: locked by policy')
    await clock.advance(30 * SEC)
    expect(redraws).toHaveLength(1)
  })

  // The owner, 18.10: /pace with a parameter, the pane closed, opens it too.
  test('/pace 20 with the pane closed also opens it; open, it stays open', async ($, on) => {
    const { opened, closed } = engine(on, { list: rows('pace-band.refresh') })
    await start($)
    await run($, '20')
    expect(opened).toEqual(['pace'])
    await run($, '10')
    expect(opened).toEqual(['pace'])
    expect(closed).toEqual([])
  })

  test('a period out of range or a refused one opens nothing', async ($, on) => {
    const { opened } = engine(on, { list: rows('pace-band.refresh'), deny: 'locked by policy' })
    await start($)
    await run($, '3')
    await run($, '10')
    expect(opened).toEqual([])
  })
})

// The owner, 18.10: the language and the refresh in one /pace, either order.
describe('pace command: language and refresh together', () => {
  const both = () => rows('pace-band@tsalkin.language', 'pace-band@tsalkin.refresh')

  test('/pace 20 en and /pace en 20 set both, answer both, open the pane once', async ($, on) => {
    const { redraws, sets, opened, clock } = engine(on, { list: both() })
    await start($)
    const answer = 'Language of the status line and /pace: English · The band and /pace refresh every 20s while the session is idle'
    expect((await run($, '20 en')).text).toBe(answer)
    expect((await run($, ' EN   20 ')).text).toBe(answer)
    expect(sets).toEqual([
      { key: 'pace-band@tsalkin.language', value: 'en' },
      { key: 'pace-band@tsalkin.refresh', value: 20 },
      { key: 'pace-band@tsalkin.language', value: 'en' },
      { key: 'pace-band@tsalkin.refresh', value: 20 },
    ])
    expect(opened).toEqual(['pace'])
    await clock.advance(40 * SEC)
    expect(redraws).toHaveLength(2)
  })

  test('the refresh answers in the language just set', async ($, on) => {
    engine(on, { list: both() })
    await start($)
    expect((await run($, '0 ru')).text).toBe('Язык строки статуса и /pace: русский · Полоса и /pace обновляются только по событиям Claude Code')
  })

  test('two of a kind, a word it does not know or a period out of range: how to use it, nothing set', async ($, on) => {
    const { sets, opened } = engine(on, { list: both() })
    await start($)
    for (const args of ['en ru', '20 30', '20 de', '3 en', 'en 7200', 'en20']) {
      expect((await run($, args)).text).toContain('both at once in either order, as /pace en 20')
    }
    expect(sets).toEqual([])
    expect(opened).toEqual([])
  })

  test('refused: both say so, nothing opens', async ($, on) => {
    const { opened } = engine(on, { list: both(), deny: 'locked by policy' })
    await start($)
    expect((await run($, 'ru 20')).text).toBe('Language not changed: locked by policy · Refresh not changed: locked by policy')
    expect(opened).toEqual([])
  })
})

// An account with no 5-hour limit (verified Ultra, since 30.10.2026): Claude Code
// sends only the weekly window, and the shared store keeps the last 5-hour reading,
// here one whose reset passed weeks ago. A window past its reset is not shown: /pace
// holds the week alone, with no frozen 5-hour row.
describe('no 5-hour limit', () => {
  test('a 5-hour window past its reset is not shown, the week is', async ($, on) => {
    const { store } = engine(on)
    store.set('pace:five_hour', { kind: 'five_hour', used: 6, resetsAt: NOW - 18 * 24 * HOUR, points: [{ t: NOW - 18 * 24 * HOUR - HOUR, used: 6 }] })
    store.set('pace:seven_day', { kind: 'seven_day', used: 30, resetsAt: NOW + 84 * HOUR, points: [{ t: NOW - HOUR, used: 30 }] })
    await start($)
    await run($, '')
    const shown = await texts(await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS }))
    expect(shown).toContain('7d ')
    expect(shown).toContain('30% used')
    expect(shown).not.toContain('5h ')
    expect(shown).not.toContain('6% used')
  })
})

// A reset key gives the week back and leaves its reset time (owner 1780 А, 03.12).
// Only an answer that just came (`session.measure`) can say so; what a session
// holds at its start may be hours old.
describe('a reset key', () => {
  const WEEK_RESET = NOW + 50 * HOUR
  const shared = { kind: 'seven_day', used: 75, resetsAt: WEEK_RESET, points: [{ t: NOW - 2 * HOUR, used: 74 }, { t: NOW - HOUR, used: 75 }] }
  const reading = { kind: 'seven_day', percentUsed: 1, resetsAt: new Date(WEEK_RESET).toISOString() }

  test('a fresh answer far below the shared week starts it over with the key', async ($, on) => {
    const { store } = engine(on)
    store.set('pace:seven_day', shared)
    await start($)
    await $.session.measure({ context: { window: 1_000_000, percent: 10 }, rateLimits: [reading], changed: ['rateLimits'] })
    const w = store.get('pace:seven_day') as { used: number; returned?: number; keys?: unknown[] }
    expect(w.used).toBe(1)
    expect(w.returned).toBe(74)
    // The key journal names the session the answer came to (owner 2279 В).
    expect(w.keys).toEqual([{ t: NOW, from: 75, to: 1, by: 'a1b2c3d4-0000-4000-8000-000000000001' }])
  })

  test('soon after the key, a fresh answer with the old figure is held, with the session in the journal', async ($, on) => {
    const { store, clock } = engine(on)
    store.set('pace:seven_day', shared)
    await start($)
    await $.session.measure({ context: { window: 1_000_000, percent: 10 }, rateLimits: [reading], changed: ['rateLimits'] })
    await clock.advance(2 * MIN)
    const old = { ...reading, percentUsed: 75 }
    await $.session.measure({ context: { window: 1_000_000, percent: 10 }, rateLimits: [old], changed: ['rateLimits'] })
    const w = store.get('pace:seven_day') as { used: number; returned?: number; keys?: { held?: boolean; by?: string }[] }
    expect(w.used).toBe(1)
    expect(w.returned).toBe(74)
    expect(w.keys?.[1]).toEqual({ t: NOW + 2 * MIN, from: 1, to: 75, by: 'a1b2c3d4-0000-4000-8000-000000000001', held: true })
  })

  test('a session starting with an answer far below leaves the shared week', async ($, on) => {
    const { store } = engine(on, { limits: [reading] })
    store.set('pace:seven_day', shared)
    await start($)
    const w = store.get('pace:seven_day') as { used: number; returned?: number }
    expect(w.used).toBe(75)
    expect(w.returned).toBeUndefined()
  })
})
