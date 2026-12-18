import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { CREDITS_KEY, creditsText, creditsView, expandPath, parseCreditArgs, parseExpiry, parseJournal, parseReading } from './credits'
import type { CreditReading } from './credits'
import { fmtUsd } from './agents'
import { fmtSpan } from './pace'
import { WORDS } from './words'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
// 17.12 22:00 GMT+8; the credits expire on 09.01 at 08:00 GMT+8 (00:00 UTC).
const NOW = Date.parse('2026-12-17T14:00:00Z')
const JAN9 = Date.UTC(2027, 0, 9)

const reading = (more: Partial<CreditReading> = {}): CreditReading => ({ v: 1, usd: 500, at: NOW - 3 * DAY, expires: JAN9, ...more })
const iso = (t: number) => new Date(t).toISOString().replace('Z', '+00:00')
// One run before the reading, two after it, one still to come (a clock ahead).
const JOURNAL = [
  { at: iso(NOW - 4 * DAY), cost_usd: 10 },
  { at: iso(NOW - 2 * DAY), cost_usd: 30, model: 'claude-opus-5-5' },
  { at: (NOW - HOUR) / 1000, cost_usd: 7.5 },
  { at: NOW + HOUR, cost_usd: 99 },
]
  .map(r => JSON.stringify(r))
  .join('\n')

const en = (v: ReturnType<typeof creditsView>, w = WORDS.en) =>
  creditsText(v, NOW, w, n => fmtUsd(n, w), ms => fmtSpan(ms, w))

describe('credits: what is typed', () => {
  test('a date: DD.MM is the next such day, 00:00 UTC; today still counts', () => {
    expect(parseExpiry('09.01', NOW)).toBe(JAN9)
    expect(parseExpiry('9.1', NOW)).toBe(JAN9)
    expect(parseExpiry('17.12', NOW)).toBe(Date.UTC(2026, 11, 17))
    expect(parseExpiry('16.12', NOW)).toBe(Date.UTC(2027, 11, 16))
    expect(parseExpiry('09.01.2027', NOW)).toBe(JAN9)
    expect(parseExpiry('2027-01-09', NOW)).toBe(JAN9)
  })

  test('a date that is no day: none; 29.02 waits for a year with one', () => {
    expect(parseExpiry('31.02', NOW)).toBeUndefined()
    expect(parseExpiry('00.01', NOW)).toBeUndefined()
    expect(parseExpiry('13.13', NOW)).toBeUndefined()
    expect(parseExpiry('jan', NOW)).toBeUndefined()
    expect(parseExpiry('29.02', NOW)).toBe(Date.UTC(2028, 1, 29))
  })

  test('the words after credits: the dollars, then a date if any; show, off', () => {
    expect(parseCreditArgs([], NOW)).toEqual({ show: true })
    expect(parseCreditArgs(['off'], NOW)).toEqual({ off: true })
    expect(parseCreditArgs(['500', '09.01'], NOW)).toEqual({ usd: 500, expires: JAN9 })
    expect(parseCreditArgs(['$412.30', '2027-01-09'], NOW)).toEqual({ usd: 412.3, expires: JAN9 })
    // A number with a dot is dollars in the first place, a date in the second.
    expect(parseCreditArgs(['12.05', '12.05'], NOW)).toEqual({ usd: 12.05, expires: Date.UTC(2027, 4, 12) })
    expect(parseCreditArgs(['412,30'], NOW)).toEqual({ usd: 412.3 })
    expect(parseCreditArgs(['0'], NOW)).toEqual({ usd: 0 })
  })

  test('anything else: undefined, and nothing is recorded', () => {
    expect(parseCreditArgs(['09.01', '500'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['jan', '500'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['500', '600'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['500', '31.02'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['500', '09.01', '10.01'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['-5'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['1.234'], NOW)).toBeUndefined()
    expect(parseCreditArgs(['off', '500'], NOW)).toBeUndefined()
  })

  test('a stored reading: kept only when whole', () => {
    expect(parseReading(reading())).toEqual(reading())
    expect(parseReading({ v: 1, usd: 5, at: NOW })).toEqual({ v: 1, usd: 5, at: NOW })
    expect(parseReading({ v: 2, usd: 5, at: NOW })).toBeUndefined()
    expect(parseReading({ v: 1, usd: -1, at: NOW })).toBeUndefined()
    expect(parseReading({ v: 1, usd: 5, at: NOW, expires: 'soon' })).toBeUndefined()
    expect(parseReading(null)).toBeUndefined()
  })

  test('a path: ~/ from home, others as given, none when blank', () => {
    expect(expandPath('~/ops/ledger.jsonl', '/home/m')).toBe('/home/m/ops/ledger.jsonl')
    expect(expandPath(' /var/spend ', '/home/m')).toBe('/var/spend')
    expect(expandPath('~/x', undefined)).toBeUndefined()
    expect(expandPath('  ', '/home/m')).toBeUndefined()
  })
})

describe('credits: the journals', () => {
  test('ISO with its offset, epoch seconds and milliseconds; a bad line left out alone', () => {
    const text = [
      '{"at":"2026-12-02T15:11:31.821743+08:00","cost_usd":7.8554}',
      'not json',
      '{"at":1765000000,"cost_usd":1}',
      '{"at":1765000000000,"cost_usd":2}',
      '{"at":"never","cost_usd":3}',
      '{"at":"2026-12-02T00:00:00Z","cost_usd":-1}',
      '{"at":"2026-12-02T00:00:00Z"}',
      '',
    ].join('\n')
    expect(parseJournal(text)).toEqual([
      { at: Date.parse('2026-12-02T07:11:31.821Z'), usd: 7.8554 },
      { at: 1765000000000, usd: 1 },
      { at: 1765000000000, usd: 2 },
    ])
  })
})

describe('credits: the row', () => {
  test('left: the reading less what the journals spent after it, up to now', () => {
    const v = creditsView(reading(), parseJournal(JOURNAL), NOW)
    expect(v.spent).toBe(37.5)
    expect(v.left).toBe(462.5)
    expect(v.expired).toBe(false)
    expect(Math.abs(v.perDay! - 462.5 / ((JAN9 - NOW) / DAY))).toBeLessThan(1e-9)
  })

  test('the pane’s lines, English', () => {
    expect(en(creditsView(reading(), parseJournal(JOURNAL), NOW))).toEqual({
      head: 'API credits  ≈ $462.50 left',
      rows: ['Console showed $500.00 3d ago · $37.50 spent since (from journals)', 'expire Jan 9 (in 22d 10h) · ≈ $20.63/day to use them all'],
    })
  })

  test('the pane’s lines, Russian', () => {
    expect(en(creditsView(reading(), parseJournal(JOURNAL), NOW), WORDS.ru)).toEqual({
      head: 'кредиты API  осталось ≈ 462,50\u00a0$',
      rows: [
        'в Console 3д назад: 500,00\u00a0$ · потрачено после: 37,50\u00a0$ по журналам',
        'сгорят 9 января, через 22д 10ч · чтобы израсходовать всё — ≈ 20,63\u00a0$ в день',
      ],
    })
  })

  test('no journals: the reading as typed, said so', () => {
    const v = creditsView(reading(), undefined, NOW)
    expect(v.spent).toBeUndefined()
    expect(v.left).toBe(500)
    expect(en(v).rows[0]).toBe('Console showed $500.00 3d ago · no spend journals set: spend since entry not counted')
  })

  test('no expiry: no second row; just typed: now', () => {
    expect(en(creditsView(reading({ expires: undefined, at: NOW - 10_000 }), undefined, NOW))).toEqual({
      head: 'API credits  ≈ $500.00 left',
      rows: ['Console showed $500.00 now · no spend journals set: spend since entry not counted'],
    })
  })

  test('spent past the reading: none left, and no daily figure', () => {
    const v = creditsView(reading({ usd: 20 }), parseJournal(JOURNAL), NOW)
    expect(v.left).toBe(0)
    expect(en(v).rows[1]).toBe('expire Jan 9 (in 22d 10h)')
  })

  test('past its expiry: the reading is the last cycle’s, enter a new one', () => {
    const v = creditsView(reading({ expires: NOW - HOUR }), parseJournal(JOURNAL), NOW)
    expect(v.expired).toBe(true)
    expect(en(v)).toEqual({ head: WORDS.en.creditsExpired, rows: [] })
    expect(en(v, WORDS.ru).head).toBe('кредиты API: срок прошёл — введите новый остаток: /pace credits <сумма> [ДД.ММ]')
  })
})

// The mod against the engine: /pace credits records the reading for every
// session, the pane shows it with the journals' spend, off removes it.
const HOME = '/home/m'
const PANE_PROPS = { title: 'pace', isFocused: false, bodyColumns: 110, placement: 'dock' as const, scroll: { offset: 0, bodyRows: 30 }, view: {} }

// The store as the engine keeps it for every session: what /pace credits wrote is in it.
function engine(on: On, files: Record<string, string>, store: Map<string, unknown> = new Map()) {
  mock.clock(on, { now: NOW })
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    store.delete(e.key)
    return { value: undefined }
  })
  mock.env(on, { HOME, TMPDIR: '/tmp/x/' })
  on('session.id', () => ({ value: 's-cr' }))
  on('session.root', () => ({ value: '/work/p' }))
  const dirs = (path: string) => Object.keys(files).some(p => p.startsWith(`${path}/`))
  on('fs.exists', (_$, e) => ({ value: e.path in files || dirs(e.path) }))
  on('fs.stat', (_$, e) => {
    if (e.path in files) return { value: { kind: 'file' as const, size: files[e.path]!.length, mtimeMs: NOW, isLink: false } }
    if (dirs(e.path)) return { value: { kind: 'dir' as const, size: 0, mtimeMs: NOW, isLink: false } }
    throw new Error(`ENOENT ${e.path}`)
  })
  on('fs.read', (_$, e) => {
    if (!(e.path in files)) throw new Error(`ENOENT ${e.path}`)
    return { value: files[e.path]! }
  })
  on('fs.list', (_$, e) => ({
    value: Object.keys(files)
      .filter(p => p.startsWith(`${e.path}/`) && !p.slice(e.path.length + 1).includes('/'))
      .map(p => ({ name: p.slice(e.path.length + 1), kind: 'file' as const, size: files[p]!.length, mtimeMs: NOW, isLink: false })),
  }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { context: { window: 1_000_000, percent: 20 }, rateLimits: [], cost: { usd: 0 }, startedAt: NOW - 10 * MIN } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
}

const run = ($: Engine, args: string) =>
  $.command.run({ command: 'pace', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 110 } })
const pane = async ($: Engine) =>
  (await (await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'Pane', requestId: 'pace', props: PANE_PROPS })).findAll({ type: 'Text' }))
    .map(t => t.text)
    .join('|')

describe('credits in the mod', () => {
  test('/pace credits 500 09.01: recorded for every session, shown in the pane', async ($, on) => {
    const store = new Map<string, unknown>()
    engine(on, {}, store)
    expect((await run($, 'credits 500 09.01')).text).toBe('API credits recorded: $500.00, expiring Jan 9')
    const stored = parseReading(store.get(CREDITS_KEY))
    expect(stored).toEqual({ v: 1, usd: 500, at: NOW, expires: JAN9 })
    const shown = await pane($)
    expect(shown).toContain('API credits  ≈ $500.00 left')
    expect(shown).toContain('Console showed $500.00 now · no spend journals set: spend since entry not counted')
  })

  test('a reading another session typed, less the journals named: a file and a folder', {
    options: { creditJournals: ['~/ops/ledger.jsonl', '/spend/', '/missing.jsonl'] },
  }, async ($, on) => {
    const files = {
      [`${HOME}/ops/ledger.jsonl`]: JOURNAL,
      '/spend/inbox.jsonl': JSON.stringify({ at: iso(NOW - DAY), project: 'inbox', task: 't', cost_usd: 2.5 }),
      '/spend/notes.txt': JSON.stringify({ at: iso(NOW - DAY), cost_usd: 1000 }),
    }
    engine(on, files, new Map([[CREDITS_KEY, reading()]]))
    await run($, '')
    const shown = await pane($)
    expect(shown).toContain('API credits  ≈ $460.00 left')
    expect(shown).toContain('Console showed $500.00 3d ago · $40.00 spent since (from journals)')
    expect(shown).toContain('expire Jan 9 (in 22d 10h) · ≈ $20.52/day to use them all')
  })

  test('/pace credits shows it; off removes it from the pane and the store', async ($, on) => {
    const store = new Map<string, unknown>([[CREDITS_KEY, reading()]])
    engine(on, {}, store)
    expect((await run($, 'credits')).text).toBe(
      'API credits: ≈ $500.00 left · Console showed $500.00 3d ago · no spend journals set: spend since entry not counted · expire Jan 9 (in 22d 10h) · ≈ $22.30/day to use them all',
    )
    expect((await run($, 'credits off')).text).toBe('API credits removed from /pace')
    expect(store.has(CREDITS_KEY)).toBe(false)
    expect(await pane($)).not.toContain('API credits')
    expect((await run($, 'credits')).text).toBe(WORDS.en.creditsNone)
  })

  test('words it cannot read: how to use it, nothing recorded', async ($, on) => {
    const store = new Map<string, unknown>()
    engine(on, {}, store)
    expect((await run($, 'credits 500 31.02')).text).toBe(WORDS.en.creditsUsage)
    expect((await run($, 'credits five')).text).toBe(WORDS.en.creditsUsage)
    expect(store.has(CREDITS_KEY)).toBe(false)
  })

  test('in Russian with the language set so', { options: { language: 'ru' } }, async ($, on) => {
    engine(on, {})
    expect((await run($, 'credits 412,30 9.1')).text).toBe('Кредиты API записаны: 412,30\u00a0$, сгорят 9 января')
    expect(await pane($)).toContain('кредиты API  осталось ≈ 412,30\u00a0$')
  })

  test('no reading: no section in the pane', async ($, on) => {
    engine(on, {})
    await run($, '')
    expect(await pane($)).not.toContain('credits')
  })
})
