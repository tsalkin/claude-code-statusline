import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

// /pace across a /clear (owner 12.12: «/clear сбрасывает панель /pace и её
// надо перезапускать снова»). The pane outlasts a /clear, the session's state
// does not: the host starts it over under a new id, and no session.start comes.

const SEC = 1000
const HOUR = 3600 * SEC
const NOW = Date.parse('2026-10-03T12:00:00Z')
const RESET = NOW + 3 * HOUR
const SESSION = 'a1b2c3d4-0000-4000-8000-000000000001'
const NEXT = 'a1b2c3d4-0000-4000-8000-000000000002'

const PANE_PROPS = {
  title: 'pace',
  isFocused: false,
  bodyColumns: 110,
  placement: 'dock' as const,
  scroll: { offset: 0, bodyRows: 20 },
  view: {},
}

const window5h = (used: number) => ({ kind: 'five_hour', used, resetsAt: RESET, points: [{ t: NOW - HOUR, used: 30 }] })

// The engine beneath the plugin, the session's state included: a /clear ends
// the conversation, and the state starts over under a new id. The store is the
// machine's and stays. A swap's `{ id }` is core's alone, which a test cannot
// answer: the /clear here is its end, the swap itself only refused.
function engine(on: On, swap: { refuse?: string } = {}) {
  const opened: string[] = []
  const closed: string[] = []
  const store = new Map<string, unknown>([['pace:five_hour', window5h(30)]])
  const state = new Map<string, unknown>()
  let version = 0
  let id = SESSION
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { TMPDIR: '/tmp/claude-501/' })
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version } }))
  on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, version: ++version } }))
  on('session.id', () => ({ value: id }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 10 }, rateLimits: [], startedAt: NOW } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('session.end', () => {
    const ended = id
    state.clear()
    id = NEXT
    return { sessionId: ended }
  })
  if (swap.refuse !== undefined) {
    const skip = swap.refuse
    on('session.load', () => ({ skip }))
  }
  on('fs.write', () => ({ value: undefined }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine band'] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    closed.push(e.id)
    return { value: undefined }
  })
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('config.list', () => ({ value: [] }))
  on('session.start', () => ({ cwd: '/work' }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  return { opened, closed, store, clock }
}

const start = ($: Engine, isInteractive = true) => $.session.start({ cwd: '/work', surface: null, isInteractive })

const run = ($: Engine, args: string) =>
  $.command.run({ command: 'pace', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })

const pane = ($: Engine) => $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS })

const texts = async (ui: { findAll: (q: { type: string }) => Promise<{ text: string }[]> }) =>
  (await ui.findAll({ type: 'Text' })).map(t => t.text).join('|')

const clear = ($: Engine) => $.session.end({ reason: 'clear', sessionId: SESSION, resume: { id: SESSION } })

describe('/pace across a /clear', () => {
  test('the open pane gets its figures back at the next tick, no /pace typed', async ($, on) => {
    const { opened, clock } = engine(on)
    await start($)
    await run($, '')
    // The pane on screen through the /clear: one mount, drawn again.
    const ui = await pane($)
    expect(await texts(ui)).toContain('30% used')
    await clear($)
    expect(await texts(ui)).toContain('no data yet')
    await clock.advance(30 * SEC)
    expect(await texts(ui)).toContain('30% used')
    expect(opened).toEqual(['pace', 'pace'])
    // Opened once again, not at every tick.
    await clock.advance(60 * SEC)
    expect(opened).toEqual(['pace', 'pace'])
  })

  test('or at the first turn after the /clear, if that comes first', async ($, on) => {
    const { opened } = engine(on)
    await start($)
    await run($, '')
    await clear($)
    await $.turn.start({ text: 'go', turnId: 't1' })
    expect(await texts(await pane($))).toContain('30% used')
    expect(opened).toEqual(['pace', 'pace'])
  })

  test('one /pace after that closes it, as before the /clear', async ($, on) => {
    const { closed } = engine(on)
    await start($)
    await run($, '')
    await clear($)
    await $.turn.start({ text: 'go', turnId: 't1' })
    await run($, '')
    expect(closed).toEqual(['pace'])
  })

  test('a pane closed before the /clear stays closed', async ($, on) => {
    const { opened, clock } = engine(on)
    await start($)
    await run($, '')
    await run($, '')
    await clear($)
    await clock.advance(30 * SEC)
    await $.turn.start({ text: 'go', turnId: 't1' })
    expect(opened).toEqual(['pace'])
  })

  test('a swap the engine refused changes nothing', async ($, on) => {
    const { opened } = engine(on, { refuse: 'busy' })
    await start($)
    await run($, '')
    expect(await $.session.load({ messages: [] })).toEqual({ skip: 'busy' })
    expect(opened).toEqual(['pace'])
  })

  test('a headless run opens nothing after a /clear', async ($, on) => {
    const { opened, clock } = engine(on)
    await start($, false)
    await clear($)
    await clock.advance(30 * SEC)
    await $.turn.start({ text: 'go', turnId: 't1' })
    expect(opened).toEqual([])
  })
})
