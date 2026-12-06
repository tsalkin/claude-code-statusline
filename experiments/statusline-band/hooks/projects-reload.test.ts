import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// What a session spent, counted for its project once across a reload of the
// mod's code (owner 1983 Б, R-Sl1 observation 7).
//
// The week by project adds what a session spent since its last count; the cost
// at that count is kept in the session's state, which the host holds for the
// session and a reload of the code keeps. A reload starts the module over and
// raises session.start again: here the state lives beneath the plugin, the
// module under test is a fresh copy, and the state already holds what the copy
// before it counted. The first reading after the reload adds only what was
// spent since, not the session's whole cost again.

const MIN = 60 * 1000
const HOUR = 60 * MIN
const NOW = Date.parse('2026-12-06T05:00:00Z')
const SESSION = 'a1b2c3d4-0000-4000-8000-000000001983'
const WEEK = NOW + 3 * 24 * HOUR

const measured = (usd: number) =>
  ({
    context: { window: 1_000_000, percent: 20 },
    rateLimits: [{ kind: 'seven_day', percentUsed: 40, resetsAt: new Date(WEEK).toISOString() }],
    cost: { usd },
    changed: ['rateLimits', 'cost'],
  }) as never

function engine(on: On, kept: Map<string, unknown>) {
  let version = 0
  mock.clock(on, { now: NOW })
  mock.env(on, { TMPDIR: '/tmp/claude-501/' })
  const store = new Map<string, { value: unknown; version: number }>()
  on('store.get', (_, e) => {
    const slot = store.get(e.key)
    if ((e.options as { isVersioned?: boolean } | undefined)?.isVersioned) return { value: { value: slot?.value, version: slot?.version ?? 0 } }
    return { value: slot?.value }
  })
  on('store.set', (_, e) => {
    const slot = store.get(e.key)
    const want = (e.options as { ifVersion?: number } | undefined)?.ifVersion
    if (want !== undefined && want !== (slot?.version ?? 0)) return { value: { isSet: false, version: slot?.version ?? 0 } }
    store.set(e.key, { value: e.value, version: (slot?.version ?? 0) + 1 })
    return { value: { isSet: true, version: (slot?.version ?? 0) + 1 } }
  })
  on('state.get', (_$, e) => ({ value: { value: kept.get(e.key), version } }))
  on('state.set', (_$, e) => (kept.set(e.key, e.value), { value: { isSet: true, version: ++version } }))
  on('session.id', () => ({ value: SESSION }))
  on('session.root', () => ({ value: '/work/claude-code-statusline' }))
  // Started 20 minutes ago: its first count would take its whole cost.
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd: 0 }, startedAt: NOW - 20 * MIN } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('session.start', () => ({ cwd: '/work' }))
  on('fs.exists', () => ({ value: false }))
  on('fs.list', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('ui.notify', () => ({ value: undefined }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('config.list', () => ({ value: [] }))
  const counted = () => (store.get('pace:projects')?.value as { usd: Record<string, number> } | undefined)?.usd
  return { counted }
}

describe('the week by project across a reload of the mod', () => {
  test('a fresh session: its first reading counts its whole cost, the next only what it added', async ($, on) => {
    const kept = new Map<string, unknown>()
    const e = engine(on, kept)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(5))
    await $.session.measure(measured(6))
    expect(e.counted()).toEqual({ 'claude-code-statusline': 6 })
    // What it counted is in the session's state, for a copy after a reload.
    expect(kept.get('counted')).toEqual({ id: SESSION, last: 6, project: 'claude-code-statusline' })
  })

  test('after a reload in the first hour: the first reading adds what was spent since, not the whole cost again', async ($, on) => {
    // The copy before the reload counted 5 for this session.
    const kept = new Map<string, unknown>([['counted', { id: SESSION, last: 5, project: 'claude-code-statusline' }]])
    const e = engine(on, kept)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(6))
    expect(e.counted()).toEqual({ 'claude-code-statusline': 1 })
  })

  test('after a reload, the project is the one counted before: a later worktree move keeps its name', async ($, on) => {
    const kept = new Map<string, unknown>([['counted', { id: SESSION, last: 5, project: 'other-name' }]])
    const e = engine(on, kept)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(6))
    expect(e.counted()).toEqual({ 'other-name': 1 })
  })

  test('another session’s count in the state is not this one’s', async ($, on) => {
    const kept = new Map<string, unknown>([['counted', { id: 'someone-else', last: 5, project: 'p' }]])
    const e = engine(on, kept)
    await $.session.start({ cwd: '/work', surface: null, isInteractive: false })
    await $.session.measure(measured(6))
    expect(e.counted()).toEqual({ 'claude-code-statusline': 6 })
  })
})
