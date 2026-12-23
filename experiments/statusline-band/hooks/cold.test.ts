import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { coldHint, coldOf, rewritePoints } from './cold'
import { WORDS } from './words'

const MIN = 60_000
const HOUR = 60 * MIN
// Before the year-end offer, and inside it (offers.ts).
const NOW = Date.parse('2026-12-10T12:00:00Z')
const IN_OFFER = Date.parse('2026-12-25T12:00:00Z')

const cache = (expiresAt: number, recacheTokens?: number, ttl: '5m' | '1h' = '1h') => ({ isWarm: false, expiresAt, ttl, recacheTokens })
const cold = (tokens: number, model = 'claude-opus-5-6', ttl: '5m' | '1h' = '1h') => coldOf(cache(NOW - 1, tokens, ttl), model)!

describe('what a rewrite of the cache costs', () => {
  test('in points of the week, by the weights of the limit', () => {
    // 300k on Opus: $2.40 at $14.1 a point, 0.17 (the audit of 17.12).
    expect(rewritePoints(cold(300_000), 28.75, 1)!.toFixed(3)).toBe('0.170')
    // On Fable twice the dollars, each 1.9 times heavier.
    expect(rewritePoints(cold(300_000, 'claude-fable-5-2'), 28.75, 1)!.toFixed(3)).toBe('0.632')
    // A five-minute cache is written cheaper.
    expect(rewritePoints(cold(300_000, 'claude-opus-5-6', '5m'), 28.75, 1)!.toFixed(3)).toBe('0.106')
    // While an offer counts use by half, half the points.
    expect(rewritePoints(cold(300_000), 28.75, 0.5)!.toFixed(3)).toBe('0.085')
  })

  test('not priced without K, or for a model with no price', () => {
    expect(rewritePoints(cold(300_000), null, 1)).toBeUndefined()
    expect(rewritePoints(cold(300_000, 'claude-opus-4-8'), 28.75, 1)).toBeUndefined()
    expect(rewritePoints(coldOf(cache(NOW, 300_000), undefined)!, 28.75, 1)).toBeUndefined()
  })

  test('the words: from 100k, once the cache is out, the share where it does not round to 0', () => {
    const c = cold(346_000)
    expect(coldHint(c, NOW, 28.75, 1, WORDS.en)).toBe('cache cold: next message re-caches 346k ≈ 0.2% of the week, /clear costs less')
    expect(coldHint(c, NOW, null, 1, WORDS.en)).toBe('cache cold: next message re-caches 346k, /clear costs less')
    expect(coldHint(c, NOW - 2, 28.75, 1, WORDS.en)).toBeUndefined()
    expect(coldHint(cold(99_999), NOW, 28.75, 1, WORDS.en)).toBeUndefined()
    // 100k on a plan with a point four times dearer: 0.01, no share said.
    expect(coldHint(cold(100_000), NOW, 115, 1, WORDS.en)).toBe('cache cold: next message re-caches 100k, /clear costs less')
    expect(coldHint(null, NOW, 28.75, 1, WORDS.en)).toBeUndefined()
  })

  test('a narrow terminal: the longest form that fits, the shortest where none does', () => {
    const c = cold(346_000)
    const at = (room: number, w = WORDS.en) => coldHint(c, NOW, 28.75, 1, w, room)
    expect(at(77)).toBe('cache cold: next message re-caches 346k ≈ 0.2% of the week, /clear costs less')
    expect(at(76)).toBe('cache cold: 346k to re-cache, /clear costs less')
    expect(at(47)).toBe('cache cold: 346k to re-cache, /clear costs less')
    expect(at(46)).toBe('cache cold 346k, /clear')
    expect(at(3)).toBe('cache cold 346k, /clear')
    expect(at(50, WORDS.ru)).toBe('кеш остыл: 346k заново, /clear дешевле')
    expect(at(23, WORDS.ru)).toBe('кеш остыл: 346k, /clear')
  })

  test('nothing cached, or a conversation just rewritten: nothing to say', () => {
    expect(coldOf(undefined, 'claude-opus-5-6')).toBeNull()
    expect(coldOf({ ttl: '1h', recacheTokens: 300_000 }, 'claude-opus-5-6')).toBeNull()
    expect(coldOf(cache(NOW), 'claude-opus-5-6')).toBeNull()
  })
})

describe('the hint under the prompt in a cold session', () => {
  const HINT = { isDraft: false, isWorking: false, hint: '? for shortcuts' }
  function engine(on: On, at: number, more: Record<string, unknown> = {}) {
    const clock = mock.clock(on, { now: at })
    mock.store(on, { 'pace:k': { v: 2, k: at === IN_OFFER ? 57.5 : 28.75, at }, ...more })
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('session.measure', (_$, e) => ({ changed: e.changed }))
    on('ui.render', ($, e) => {
      const p = e.props as { hint?: string; tail?: string }
      return $.ui.resolve(e).Text({ children: [p.tail === undefined ? `${p.hint}` : `${p.hint} ${p.tail}`] })
    })
    return clock
  }
  const measured = (at: number, tokens?: number) => ({
    context: { window: 1_000_000, percent: 30 },
    rateLimits: [],
    promptCache: { isWarm: at > 0, expiresAt: at, ttl: '1h' as const, recacheTokens: tokens },
    changed: ['promptCache' as const],
  })
  const line = async ($: Engine, props: Record<string, unknown> = HINT) => {
    const tree = await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component: 'PromptHint', props: props as typeof HINT })
    return (await tree.findAll({ type: 'Text' })).map(t => t.text).join('|')
  }

  test('quiet while the cache is warm; the price once it is out; quiet while a turn runs', async ($, on) => {
    const clock = engine(on, NOW)
    await $.session.measure(measured(NOW + HOUR, 346_000))
    expect(await line($)).not.toContain('cache cold')
    await clock.advance(HOUR + MIN)
    expect(await line($)).toContain('? for shortcuts cache cold: next message re-caches 346k')
    expect(await line($, { ...HINT, isWorking: true })).not.toContain('cache cold')
    expect(await line($, { ...HINT, isShellMode: true })).not.toContain('cache cold')
    // Another mod's word stays first.
    expect(await line($, { ...HINT, tail: 'notes 3' })).toContain('notes 3 · cache cold')
    // The engine's line takes the row (100 columns until the status line says its own): the size and
    // the way out stay in what is left. 71 columns are left after "?" and 24 more, 46 with a mode's
    // pill before the same: the engine leaves the pill out of the line it hands.
    const auto = '(shift+tab to cycle) · ← 2 agents'
    expect(await line($, { ...HINT, hint: `?${'x'.repeat(24)}` })).toContain('x cache cold: next message re-caches 346k, /clear costs less')
    expect(await line($, { ...HINT, hint: 'x'.repeat(25) })).toContain('x cache cold 346k, /clear')
    expect(await line($, { ...HINT, hint: auto })).toContain('agents cache cold 346k, /clear')
    // The limits' words follow only where they fit whole.
    const ahead = { kind: 'seven_day', percentUsed: 60, resetsAt: new Date(NOW + 5 * 24 * HOUR).toISOString() }
    await $.session.measure({ ...measured(NOW, 346_000), rateLimits: [ahead], changed: ['promptCache', 'rateLimits'] })
    expect(await line($, { ...HINT, hint: 'x'.repeat(45) })).toMatch(/x cache cold 346k, \/clear$/)
    expect(await line($)).toMatch(/\/clear costs less$/)
    expect(await line($, { ...HINT, hint: '?' })).toMatch(/\/clear costs less · 7d /)
    // The answer warmed the cache again.
    await $.session.measure(measured(NOW + 3 * HOUR, 350_000))
    expect(await line($)).not.toContain('cache cold')
  })

  test('at session start, inside the offer, in Russian: the share as use counts now', { options: { language: 'ru' } }, async ($, on) => {
    engine(on, IN_OFFER)
    mock.env(on, { TMPDIR: '/tmp/claude-501/' })
    on('session.start', () => ({ cwd: '/work' }))
    on('ui.status', () => ({ value: undefined }))
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('session.usage', () => ({
      value: { context: { window: 1_000_000, percent: 30 }, rateLimits: [], startedAt: IN_OFFER, promptCache: { isWarm: false, expiresAt: IN_OFFER - HOUR, ttl: '1h' as const, recacheTokens: 600_000 } },
    }))
    await $.session.start({ cwd: '/work', surface: null, isInteractive: true })
    // 57.5 dollars a point as use counts now, 28.75 at the usual count: 0.34 of a point, half of it counts.
    expect(await line($)).toBe('? for shortcuts кеш остыл: ответ запишет заново 600k ≈ 0,2\u00a0% недели, /clear дешевле')
  })
})
