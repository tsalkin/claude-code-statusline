import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { parseRecord } from './fleet'

// A store that refuses its writes (owner 1936 В, R-Sl1 observation 8).
//
// The engine's store "rejects with nothing written when it cannot get [the
// lock] in time" (types of 2.1.337, `$.store`). A refused write costs the one
// value it was writing: every handler of the mod runs on to its end, and what
// it does past the store (the fleet record, the speed and week files, the
// redraws, /pace) still happens. Each event the mod hooks is driven here once
// with a working store and once with a refusing one, and the two must do the
// same past the store. The scenario reaches every key the mod writes (WRITES):
// a new write the scenario does not reach turns the working-store test red, so
// it is driven here, refused, before it ships. A new handler goes into the scenario.

const SEC = 1000
// The scenario drives every event, five hours of clock and the pane: about a
// second alone, past the kit's 5 s on a loaded Mac (06.12, load 57: timed out).
const SCENARIO_MS = 60 * 1000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const NOW = Date.parse('2026-12-06T04:00:00Z')
const DIR = '/tmp/claude-501'
const SESSION = 'a1b2c3d4-0000-4000-8000-000000000936'
const FIVE = NOW + 3 * HOUR
const WEEK = NOW + 3 * 24 * HOUR

// Every key the mod writes to the store, each reached by the scenario below.
const WRITES = ['notified:seven_day', 'pace:five_hour', 'pace:five_hour:prev', 'pace:k', 'pace:projects', 'pace:seven_day']

// The files a session writes past the store in the scenario: its fleet record
// (beside another session's), the speed line, the turn, the week line.
const FILES = ['fleet-a1b2c3d4-0000-4000-8000-000000000936.json', 'fleet-other.json', 'speed.txt', 'turn-a1b2c3d4-0000-4000-8000-000000000936.txt', 'week.txt'].map(f => `${DIR}/pace-band-${f}`)

const limits = (five: number, week: number) => [
  { kind: 'five_hour', percentUsed: five, resetsAt: new Date(FIVE).toISOString() },
  { kind: 'seven_day', percentUsed: week, resetsAt: new Date(WEEK).toISOString() },
]

// The machine's store as 2.1.333 and later keep it, and the files the mod writes.
function engine(on: On, refuse: boolean) {
  // Another session's record: its spend over the hours the week rose, so K is measured.
  const other = { v: 1, id: 'other', project: 'p', startedAt: NOW - 3 * HOUR, at: NOW - 10 * MIN, samples: [{ at: NOW - 3 * HOUR, usd: 0 }, { at: NOW - 2 * HOUR, usd: 10 }, { at: NOW - 10 * MIN, usd: 30 }] }
  const files: Record<string, string> = { [`${DIR}/pace-band-fleet-other.json`]: JSON.stringify(other) }
  const redraws: string[] = []
  const notified: string[] = []
  const refused: string[] = []
  const written = new Set<string>()
  const slots = new Map<string, { value: unknown; version: number }>([
    ['pace:five_hour', { value: { kind: 'five_hour', used: 20, resetsAt: FIVE, points: [{ t: NOW - HOUR, used: 10 }] }, version: 1 }],
    ['pace:seven_day', { value: { kind: 'seven_day', used: 40, resetsAt: WEEK, points: [{ t: NOW - 30 * HOUR, used: 20 }, { t: NOW - 2 * HOUR, used: 30 }, { t: NOW - 20 * MIN, used: 40 }] }, version: 1 }],
  ])
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { TMPDIR: `${DIR}/` })
  on('store.get', (_, e) => {
    const slot = slots.get(e.key)
    if (e.isVersioned) return { value: { value: slot?.value, version: slot?.version ?? 0 } }
    return { value: slot?.value }
  })
  on('store.set', (_, e) => {
    if (refuse) {
      refused.push(e.key)
      throw new Error('store: lock not taken in time, nothing written')
    }
    const slot = slots.get(e.key)
    const want = e.ifVersion
    if (want !== undefined && want !== (slot?.version ?? 0)) return { value: { isSet: false, version: slot?.version ?? 0 } }
    written.add(e.key)
    slots.set(e.key, { value: e.value, version: (slot?.version ?? 0) + 1 })
    return { value: { isSet: true, version: (slot?.version ?? 0) + 1 } }
  })
  on('session.id', () => ({ value: SESSION }))
  on('session.root', () => ({ value: '/work/claude-code-statusline' }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: limits(30, 50), cost: { usd: 1 }, startedAt: NOW - HOUR } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('session.start', () => ({ cwd: '/work' }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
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
      .map(p => ({ name: p.slice(DIR.length + 1), kind: 'file' as const, size: files[p]!.length, mtimeMs: NOW, isLink: false })),
  }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  on('ui.invalidate', (_, e) => {
    redraws.push(e.event)
    return { value: undefined }
  })
  on('ui.notify', (_, e) => {
    notified.push(String(e.text))
    return { value: { isSent: true as const, channel: 'ghostty' } }
  })
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('config.list', () => ({ value: [] }))
  return { files, redraws, notified, refused, clock, written }
}

const PANE_PROPS = {
  title: 'pace',
  isFocused: false,
  bodyColumns: 110,
  placement: 'dock' as const,
  scroll: { offset: 0, bodyRows: 20 },
  view: {},
}

// Every event the mod hooks (register.tsx, `on(…)`), in the order a session
// meets them. `ok` is false where the call itself failed.
async function scenario($: Engine, clock: { advance: (ms: number) => Promise<unknown> }) {
  const failed: string[] = []
  const step = async (name: string, call: () => Promise<unknown>) => {
    try {
      await call()
    } catch (err) {
      failed.push(`${name}: ${String(err)}`)
    }
  }
  await step('session.start', () => $.session.start({ cwd: '/work', surface: null, isInteractive: true }))
  await step('turn.start', () => $.turn.start({ text: 'go', turnId: 't1' }))
  await step('turn.complete', () => $.turn.complete({ reason: 'answer', answer: '', durationMs: 20 * SEC, isAborted: false, turnId: 't1', usage: { input_tokens: 100, output_tokens: 100, cache_read_input_tokens: 300, cache_creation_input_tokens: 100, model: 'claude-opus-5-5' } }))
  // The week runs fast: the forecast runs out before the reset, a notification is due.
  await step('session.measure', () =>
    $.session.measure({ context: { window: 1_000_000, percent: 25 }, rateLimits: limits(30, 95), cost: { usd: 9 }, changed: ['rateLimits', 'cost', 'context'] } as never),
  )
  // Five hours on: the 5-hour window resets, the ended one is kept as the previous.
  await step('clock', () => clock.advance(5 * HOUR))
  const later = [
    { kind: 'five_hour', percentUsed: 5, resetsAt: new Date(FIVE + 5 * HOUR).toISOString() },
    { kind: 'seven_day', percentUsed: 97, resetsAt: new Date(WEEK).toISOString() },
  ]
  await step('session.measure', () =>
    $.session.measure({ context: { window: 1_000_000, percent: 30 }, rateLimits: later, cost: { usd: 12 }, changed: ['rateLimits', 'cost'] } as never),
  )
  await step('command.run', () =>
    $.command.run({ command: 'pace', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 110 } }),
  )
  let pane = ''
  await step('ui.render Pane', async () => {
    const ui = await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS })
    pane = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('|')
  })
  await step('clock', () => clock.advance(30 * SEC))
  return { failed, pane }
}

// What a session does past the store: the files it writes, the redraws, the notification, /pace.
function pastStore(e: ReturnType<typeof engine>, run: { failed: string[]; pane: string }) {
  const rec = parseRecord(e.files[`${DIR}/pace-band-fleet-${SESSION}.json`] ?? '')
  return {
    failed: run.failed,
    fleetSample: rec?.samples[rec.samples.length - 1],
    files: Object.keys(e.files).sort(),
    redrawn: e.redraws.length > 0,
    paneShowsWeek: run.pane.includes('97%'),
    paneDrawn: run.pane.includes('% used'),
  }
}

describe('a store that refuses its writes', () => {
  test('the working store: the scenario writes the store and does its work past it', { timeoutMs: SCENARIO_MS }, async ($, on) => {
    const e = engine(on, false)
    const seen = pastStore(e, await scenario($, e.clock))
    expect(seen.failed).toEqual([])
    expect(seen.fleetSample).toEqual({ at: NOW + 5 * HOUR, usd: 12 })
    expect(seen.paneShowsWeek).toBe(true)
    expect(seen.paneDrawn).toBe(true)
    expect(seen.files).toEqual(FILES)
    expect(e.notified.length).toBe(1)
    expect(e.refused).toEqual([])
    expect([...e.written].sort()).toEqual(WRITES)
  })

  test('refused: every handler runs to its end; the fleet record, the files, the redraws and /pace as with a working store', { timeoutMs: SCENARIO_MS }, async ($, on) => {
    const e = engine(on, true)
    const seen = pastStore(e, await scenario($, e.clock))
    // Every write was met, and refused (else this test proves nothing).
    expect([...new Set(e.refused)].sort()).toEqual(WRITES)
    expect(seen).toEqual({
      failed: [],
      fleetSample: { at: NOW + 5 * HOUR, usd: 12 },
      files: FILES,
      redrawn: true,
      // /pace reads the limits from the store when it opens: the refused 97 %
      // shows from the next stored reading on, as a reading lost to another
      // session does. The pane itself is drawn.
      paneShowsWeek: false,
      paneDrawn: true,
    })
  })

  // The notification is claimed by a write to the store, machine-wide: a refused
  // claim tells nobody, so another session (or the next reading) tells it.
  test('refused: no notification without its claim', { timeoutMs: SCENARIO_MS }, async ($, on) => {
    const e = engine(on, true)
    await scenario($, e.clock)
    expect(e.notified).toEqual([])
  })
})
