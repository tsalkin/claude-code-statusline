import { describe, expect, mock, test } from 'claude-code/testing'
import type { EngineInterface, On } from 'claude-code'

import type { LimitWindow } from '../types'
import { prevOf } from './pace'
import { CAS_TRIES, updateShared, versionAtLeast } from './shared'

const MIN = 60_000
const HOUR = 60 * MIN
const NOW = Date.parse('2026-12-01T12:00:00Z')
const RESET = NOW + 50 * HOUR

type Slot = { value: unknown; version: number }

// The machine's store as 2.1.333 keeps it: a version per key, a write under
// `ifVersion` refused once another write moved it. `between` runs once, at the
// first write this session makes: another session's write landing between this
// one's read and its write. `bare` is an engine that answers a versioned read
// with the value alone. `versioned` tells whether the engine under test passed
// the versioned read through at all (an older engine drops the option).
function machineStore(on: On, o: { entries?: Record<string, unknown>; between?: (put: (key: string, value: unknown) => void) => void; bare?: boolean } = {}) {
  const slots = new Map<string, Slot>()
  const put = (key: string, value: unknown) => slots.set(key, { value, version: (slots.get(key)?.version ?? 0) + 1 })
  for (const [k, v] of Object.entries(o.entries ?? {})) put(k, v)
  const writes: { key: string; ifVersion?: number; isSet: boolean }[] = []
  const seen = { versioned: false }
  let between = o.between
  on('store.get', (_, e) => {
    const slot = slots.get(e.key)
    if ((e as { isVersioned?: boolean }).isVersioned === true) {
      seen.versioned = true
      if (!o.bare) return { value: slot?.value, version: slot?.version ?? 0 }
    }
    return { value: slot?.value }
  })
  on('store.set', (_, e) => {
    if (between !== undefined) {
      const other = between
      between = undefined
      other(put)
    }
    const ifVersion = (e as { ifVersion?: number }).ifVersion
    const version = slots.get(e.key)?.version ?? 0
    if (ifVersion !== undefined && ifVersion !== version) {
      writes.push({ key: e.key, ifVersion, isSet: false })
      return { value: { isSet: false, version } }
    }
    put(e.key, e.value)
    writes.push({ key: e.key, ifVersion, isSet: true })
    return { value: ifVersion === undefined ? undefined : { isSet: true, version: version + 1 } }
  })
  return { slots, writes, seen, value: (key: string) => slots.get(key)?.value }
}

describe('engine versions', () => {
  test('a release at or after the one named', () => {
    expect(versionAtLeast('2.1.333', [2, 1, 333])).toBe(true)
    expect(versionAtLeast('2.1.334-dev.2', [2, 1, 333])).toBe(true)
    expect(versionAtLeast('2.2.0', [2, 1, 333])).toBe(true)
    expect(versionAtLeast('2.1.332', [2, 1, 333])).toBe(false)
    expect(versionAtLeast('1.9.999', [2, 1, 333])).toBe(false)
    expect(versionAtLeast('next', [2, 1, 333])).toBe(false)
  })
})

// The mod's side of the store, as 2.1.333 answers it: a version per key, a
// write under `ifVersion` refused once another write moved it. `between` runs
// before each of this session's writes, `times` times: another session's write
// landing between this one's read and its write. `bare`: a versioned read
// rejected (a hook above with no version); `old`: an engine before versions,
// which ignores the options.
function fakeStore(o: { entries?: Record<string, unknown>; between?: (put: (key: string, value: unknown) => void) => void; times?: number; bare?: boolean; old?: boolean } = {}) {
  const slots = new Map<string, Slot>()
  const put = (key: string, value: unknown) => slots.set(key, { value, version: (slots.get(key)?.version ?? 0) + 1 })
  for (const [k, v] of Object.entries(o.entries ?? {})) put(k, v)
  const writes: { key: string; ifVersion?: number; isSet: boolean }[] = []
  let left = o.times ?? 1
  const store = {
    get: async (key: string, options?: { isVersioned?: true }) => {
      const slot = slots.get(key)
      if (options?.isVersioned && !o.old) {
        if (o.bare) throw new Error('pace-band: $.store.get: a hook answered with no version')
        return { value: slot?.value, version: slot?.version ?? 0 }
      }
      return slot?.value
    },
    set: async (key: string, value: unknown, options?: { ifVersion?: number }) => {
      if (o.between !== undefined && left > 0) {
        left--
        o.between(put)
      }
      const ifVersion = o.old ? undefined : options?.ifVersion
      const version = slots.get(key)?.version ?? 0
      if (ifVersion !== undefined && ifVersion !== version) {
        writes.push({ key, ifVersion, isSet: false })
        return { isSet: false, version }
      }
      put(key, value)
      writes.push({ key, ifVersion, isSet: true })
      return ifVersion === undefined ? undefined : { isSet: true, version: version + 1 }
    },
  }
  return { $: { store } as unknown as EngineInterface, slots, writes, value: (key: string) => slots.get(key)?.value }
}

describe('a shared key, read, changed and written back', () => {
  for (const cas of [true, false]) {
    test(`an unchanged value is not written (${cas ? 'with' : 'without'} versions)`, async () => {
      const s = fakeStore({ entries: { k: { a: 1 } } })
      const r = await updateShared<{ a: number }>(s.$, 'k', saved => ({ a: saved!.a }), cas)
      expect(r).toEqual({ saved: { a: 1 }, next: { a: 1 }, written: false })
      expect(s.writes).toEqual([])
    })
  }

  test("another session's write between the read and the write: the change is made again over it", async () => {
    const s = fakeStore({ entries: { k: [1] }, between: put => put('k', [1, 2]) })
    const r = await updateShared<number[]>(s.$, 'k', saved => [...(saved ?? []), 3], true)
    expect(s.value('k')).toEqual([1, 2, 3])
    expect(s.writes.map(w => w.isSet)).toEqual([false, true])
    expect(r).toEqual({ saved: [1, 2], next: [1, 2, 3], written: true })
  })

  test('the same without versions (before 2.1.333): the last writer wins, as before', async () => {
    const s = fakeStore({ entries: { k: [1] }, between: put => put('k', [1, 2]) })
    await updateShared<number[]>(s.$, 'k', saved => [...(saved ?? []), 3], false)
    expect(s.value('k')).toEqual([1, 3])
  })

  test('an engine before versions, asked with them: it answers plain, the write is plain', async () => {
    const s = fakeStore({ entries: { k: 1 }, old: true })
    const r = await updateShared<number>(s.$, 'k', saved => (saved ?? 0) + 1, true)
    expect(r.written).toBe(true)
    expect(s.value('k')).toBe(2)
  })

  test('a versioned read rejected: a plain read and a plain write, the measurement goes on', async () => {
    const s = fakeStore({ entries: { k: 1 }, bare: true })
    const r = await updateShared<number>(s.$, 'k', saved => (saved ?? 0) + 1, true)
    expect(r.written).toBe(true)
    expect(s.value('k')).toBe(2)
    expect(s.writes.map(w => w.ifVersion)).toEqual([undefined])
  })

  test('every try lost: nothing written', async () => {
    const s = fakeStore({ entries: { k: 0 }, between: put => put('k', 100), times: CAS_TRIES })
    const r = await updateShared<number>(s.$, 'k', saved => (saved ?? 0) + 1, true)
    expect(r).toEqual({ saved: undefined, next: undefined, written: false })
    expect(s.writes).toHaveLength(CAS_TRIES)
    expect(s.value('k')).toBe(100)
  })

  test('the reset notification: of two sessions at the same tick, only one claims it', async () => {
    const claim = (saved: number | undefined) => (saved === RESET ? undefined : RESET)
    const withCas = fakeStore({ between: put => put('notified:seven_day', RESET) })
    expect((await updateShared<number>(withCas.$, 'notified:seven_day', claim, true)).written).toBe(false)
    // Before 2.1.333 both may claim it, as before.
    const without = fakeStore({ between: put => put('notified:seven_day', RESET) })
    expect((await updateShared<number>(without.$, 'notified:seven_day', claim, false)).written).toBe(true)
  })
})

describe('the window before, kept once', () => {
  const win = (resetsAt: number, n: number): LimitWindow => ({
    kind: 'seven_day',
    used: 90,
    resetsAt,
    points: Array.from({ length: n }, (_, i) => ({ t: resetsAt - (n - i) * HOUR, used: 80 + i })),
  })

  test('nothing kept: the ended window', () => {
    expect(prevOf(undefined, win(RESET, 3))).toEqual(win(RESET, 3))
  })

  test('the same window: the copy with more readings stays', () => {
    expect(prevOf(win(RESET, 5), win(RESET, 3))).toEqual(win(RESET, 5))
    expect(prevOf(win(RESET, 3), win(RESET, 5))).toEqual(win(RESET, 5))
  })

  test('a newer window kept is not replaced by an older one', () => {
    const newer = win(RESET + 168 * HOUR, 2)
    expect(prevOf(newer, win(RESET, 9))).toEqual(newer)
    expect(prevOf(win(RESET, 9), newer)).toEqual(newer)
  })
})

// The whole path: a session's limit reading through session.measure, the
// store shared with another session that writes the week in between.
describe('the week in the shared store', () => {
  const week = (points: [number, number][]): LimitWindow => ({
    kind: 'seven_day',
    used: points[points.length - 1]![1],
    resetsAt: RESET,
    points: points.map(([t, used]) => ({ t, used })),
  })
  const reading = (used: number) => ({
    context: { window: 1_000_000, percent: 20 },
    rateLimits: [{ kind: 'seven_day', percentUsed: used, resetsAt: new Date(RESET).toISOString() }],
    changed: ['rateLimits' as const],
  })
  function session(on: On, version: string, s: { entries: Record<string, unknown>; between?: (put: (key: string, value: unknown) => void) => void }) {
    mock.clock(on, { now: NOW })
    const store = machineStore(on, s)
    on('session.version', () => ({ value: { version, base: version, builtAt: '2026-12-01T00:00:00Z' } }))
    on('session.measure', (_$, e) => ({ changed: e.changed }))
    return store
  }

  test("an idle session's unchanged week does not overwrite the tick another session just stored", async ($, on) => {
    // 30.11: the week at 68 since 04:04; another session sees 69 at 11:59; this
    // one, idle, still answers 68 at 12:00 from its last request.
    const at68 = week([[NOW - 8 * HOUR, 68]])
    const at69 = week([[NOW - 8 * HOUR, 68], [NOW - MIN, 69]])
    const s = session(on, '2.1.332', { entries: { 'pace:seven_day': at68 } })
    // The other session's write lands before this one reads.
    s.slots.set('pace:seven_day', { value: at69, version: 2 })
    await $.session.measure(reading(68))
    expect(s.value('pace:seven_day')).toEqual(at69)
    expect(s.writes.filter(w => w.key === 'pace:seven_day')).toEqual([])
  })

  // Which branch runs is the engine's: 2.1.333 carries the version to the store,
  // 2.1.332 drops it (checked 01.12), and a test cannot ask which binary runs it.
  // The redo itself is proven above, on updateShared.
  test('two sessions see the tick at once: with versions the first sighting survives, without them the last writer wins', async ($, on) => {
    const at68 = week([[NOW - 8 * HOUR, 68]])
    const theirs = week([[NOW - 8 * HOUR, 68], [NOW - MIN / 2, 69]])
    const s = session(on, '2.1.333', { entries: { 'pace:seven_day': at68 }, between: put => put('pace:seven_day', theirs) })
    await $.session.measure(reading(69))
    if (s.seen.versioned) {
      // Redone over theirs: 69 seen half a minute ago, within five minutes, not added again.
      expect(s.value('pace:seven_day')).toEqual(theirs)
    } else {
      // An engine that drops the version: this session's 69 at 12:00 replaces theirs.
      expect((s.value('pace:seven_day') as LimitWindow).points.at(-1)).toEqual({ t: NOW, used: 69 })
    }
  })

  test('the reset another session wrote first: this session still keeps the week before', async ($, on) => {
    // This session held last week; another one stored the new week first.
    const last = week([[NOW - 100 * HOUR, 10], [NOW - 2 * HOUR, 97]])
    const fresh: LimitWindow = { kind: 'seven_day', used: 1, resetsAt: RESET + 168 * HOUR, points: [{ t: NOW - MIN, used: 1 }] }
    const s = session(on, '2.1.333', { entries: { 'pace:seven_day': last } })
    await $.session.measure(reading(97))
    const held = s.value('pace:seven_day') as LimitWindow
    expect(held.points).toHaveLength(3)
    s.slots.set('pace:seven_day', { value: fresh, version: 9 })
    await $.session.measure({ ...reading(1), rateLimits: [{ kind: 'seven_day', percentUsed: 1, resetsAt: new Date(RESET + 168 * HOUR).toISOString() }] })
    expect(s.value('pace:seven_day:prev')).toEqual(held)
    expect(s.value('pace:seven_day')).toEqual(fresh)
  })

  test('at the reset the weeks kept get both the week before and the one that ended (BL-27)', async ($, on) => {
    // Until 0.24 the store kept one week before: at the reset `:prev` moved on
    // and the week before it was gone. Now both go into `:weeks`.
    const older: LimitWindow = { kind: 'seven_day', used: 80, resetsAt: RESET - 168 * HOUR, points: [{ t: RESET - 300 * HOUR, used: 1 }, { t: RESET - 169 * HOUR, used: 80 }] }
    const last = week([[NOW - 100 * HOUR, 10], [NOW - 2 * HOUR, 97]])
    const s = session(on, '2.1.333', { entries: { 'pace:seven_day': last, 'pace:seven_day:prev': older } })
    await $.session.measure(reading(97))
    const held = s.value('pace:seven_day') as LimitWindow
    await $.session.measure({ ...reading(1), rateLimits: [{ kind: 'seven_day', percentUsed: 1, resetsAt: new Date(RESET + 168 * HOUR).toISOString() }] })
    expect(s.value('pace:seven_day:prev')).toEqual(held)
    expect(s.value('pace:seven_day:weeks')).toEqual([older, held])
  })
})
