import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { LINES } from './legend.parity'
import { LEGEND_KEYS, legendOf } from './legend'
import { WORDS } from './words'

// /pace line: the status line on screen, sign by sign (BL-42); and the word
// about it under the prompt in the first session after the install.

const NOW = Date.parse('2026-10-03T12:00:00Z')
const HOUR = 3600_000
const keysOf = (line: string, project = 'myproject') => legendOf(line, project).rows.map(r => r.key)

describe('every sign of the line has a phrase', () => {
  test('every line the script\u2019s tests expect is read to the last character', () => {
    const left = LINES.flatMap(line => {
      const { rows, unread } = legendOf(line, 'myproject')
      return rows.length > 0 && unread.length === 0 ? [] : [`${line} → ${unread.join(' ¦ ') || 'no sign'}`]
    })
    // The project alone on its line says nothing about whose line it is.
    expect(left.filter(l => !l.startsWith('myproject →'))).toEqual([])
  })

  test('those lines hold every sign there is a phrase for', () => {
    const seen = new Set(LINES.flatMap(l => keysOf(l)))
    expect(LEGEND_KEYS.filter(k => !seen.has(k))).toEqual([])
  })

  test('the full line, in order, each kind once', () => {
    expect(
      legendOf(
        '\x1b[33m[Opus 5]\x1b[0m(≠sonnet) | ⚡high✦(≠xhigh) | ctx ▰▰▱▱▱▱ 30% (60K/200K) | cache 91% →14:43 ✗tools+1 | 5h used 80% 3h0m ⇡40% · 7d 75% 2d0h ⇡9% ⚡1.4%/h 2× · 4h left today\nmyproject | git:(main)',
        'myproject',
      ).rows,
    ).toEqual([
      { sign: '[Opus 5]', key: 'model' },
      { sign: '(≠sonnet)', key: 'modelCheck' },
      { sign: '⚡high', key: 'effort' },
      { sign: '✦', key: 'thinking' },
      { sign: '(≠xhigh)', key: 'effortCheck' },
      { sign: 'ctx ▰▰▱▱▱▱ 30% (60K/200K)', key: 'contextPoint' },
      { sign: 'cache 91%', key: 'cacheWarm' },
      { sign: '→14:43', key: 'cacheUntil' },
      { sign: '✗tools+1', key: 'miss' },
      { sign: '5h used 80%', key: 'fiveUsed' },
      { sign: '3h0m', key: 'resets' },
      { sign: '⇡40%', key: 'ahead' },
      { sign: '7d 75%', key: 'weekUsed' },
      { sign: '⚡1.4%/h 2× · 4h left today', key: 'speed' },
      { sign: 'myproject', key: 'project' },
      { sign: 'git:(main)', key: 'branch' },
    ])
  })

  test('a session name with " | " in it is one name; a folder named like a sign is the folder', () => {
    expect(keysOf('✎ fix | later | myproject | git:(main)')).toEqual(['name', 'project', 'branch'])
    expect(keysOf('3h | git:(main)', '3h')).toEqual(['project', 'branch'])
  })

  test('a line of another tool: nothing explained', () => {
    expect(legendOf('Model: Opus | Ctx: 12% | $0.40', 'myproject').rows).toEqual([])
  })
})

const LINE = '[Opus 5.5] | 5h used 30% 2h10m · 7d 12%\nwork | git:(main)'
const ROW = { text: LINE, isManaged: false, isWorking: false, maxRows: 5, columns: 160 }

function engine(on: On, stored: Record<string, unknown> = {}, lang?: string, rateLimits: unknown[] = []) {
  const kept: string[] = []
  const store = new Map(Object.entries(stored))
  mock.clock(on, { now: NOW })
  mock.env(on, { TMPDIR: '/tmp/claude-501/' })
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    kept.push(e.key)
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('settings.read', () => ({ value: { language: lang, statusLine: { type: 'command', command: 'x' } } }))
  on('session.id', () => ({ value: 'a1b2c3d4-0000-4000-8000-000000000001' }))
  on('session.version', () => ({ value: { version: '2.1.357', base: '2.1.357', builtAt: '2026-12-23T00:00:00Z' } }))
  on('session.cwd', () => ({ value: '/home/me/work' }))
  on('session.usage', () => ({ value: { context: { window: 200_000, percent: 10 }, rateLimits: rateLimits as never[], startedAt: NOW } }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('session.start', () => ({ cwd: '/home/me/work' }))
  on('config.list', () => ({ value: [] }))
  on('fs.write', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: false }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.invalidate', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: [String((e.props as { tail?: string }).tail ?? 'engine')] }))
  return kept
}
const start = ($: Engine, isInteractive = true) =>
  $.session.start({ cwd: '/home/me/work', surface: 'terminal', isInteractive } as Parameters<Engine['session']['start']>[0])
const run = ($: Engine, args: string) =>
  $.command.run({ command: 'pace', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })
const mount = async ($: Engine, component: string, props: unknown) => {
  const ui = await $.ui.mount({ plugin: 'pace-band', surface: 'terminal', component, props } as unknown as Parameters<Engine['ui']['mount']>[0])
  return (await (ui as unknown as { findAll: (q: { type: string }) => Promise<{ text: string }[]> }).findAll({ type: 'Text' })).map(t => t.text).join('')
}
const HINT = { isWorking: false, tail: undefined }

describe('/pace line', () => {
  for (const [lang, w] of [['English', WORDS.en], ['Russian', WORDS.ru]] as const) {
    test(`${lang}: the row drawn by the settings\u2019 command, a phrase to each sign`, async ($, on) => {
      engine(on, {}, lang)
      await start($)
      expect((await run($, 'line')).text).toBe(w.legendNone)
      await mount($, 'StatusLine', ROW)
      expect((await run($, 'line')).text).toBe(
        [
          `[Opus 5.5] — ${w.legend.model}`,
          `5h used 30% — ${w.legend.fiveUsed}`,
          `2h10m — ${w.legend.resets}`,
          `7d 12% — ${w.legend.weekUsed}`,
          `work — ${w.legend.project}`,
          `git:(main) — ${w.legend.branch}`,
        ].join('\n'),
      )
    })
  }

  test('another tool\u2019s line is named so', async ($, on) => {
    engine(on)
    await start($)
    await mount($, 'StatusLine', { ...ROW, text: 'Ctx: 12%' })
    expect((await run($, 'line')).text).toBe(WORDS.en.legendForeign)
  })
})

describe('the first session after the install', () => {
  test('the hint names /pace and /pace line until one of them is run', async ($, on) => {
    const kept = engine(on)
    await start($)
    expect(kept).toContain('pace:hello')
    expect(await mount($, 'PromptHint', HINT)).toBe(WORDS.en.hintFirst)
    // No line on the screen yet: nothing explained, the hint stays.
    expect((await run($, 'line')).text).toBe(WORDS.en.legendNone)
    expect(await mount($, 'PromptHint', HINT)).toBe(WORDS.en.hintFirst)
    await mount($, 'StatusLine', ROW)
    await run($, 'line')
    expect(await mount($, 'PromptHint', HINT)).toBe('engine')
  })

  test('a limit ahead of its pace: the hint comes before the figures, /pace line first', async ($, on) => {
    engine(on, {}, undefined, [{ kind: 'seven_day', percentUsed: 60, resetsAt: new Date(NOW + 84 * HOUR).toISOString() }])
    await start($)
    const hint = await mount($, 'PromptHint', HINT)
    expect(hint).toMatch(/^\/pace line .* · 7d /)
  })

  const five = { kind: 'five_hour', used: 5, resetsAt: NOW - HOUR, points: [] }
  for (const [name, stored] of [['greeted before', { 'pace:hello': NOW - HOUR }], ['had the mod before this version', { 'pace:five_hour': five }]] as const) {
    test(`${name}: no such word`, async ($, on) => {
      const kept = engine(on, stored)
      await start($)
      expect(kept).not.toContain('pace:hello')
      expect(await mount($, 'PromptHint', HINT)).toBe('engine')
    })
  }

  test('the first limits stored before the session start is over: still the first session', async ($, on) => {
    const kept = engine(on)
    const five = { kind: 'five_hour' as const, percentUsed: 5, resetsAt: new Date(NOW + 4 * HOUR).toISOString() }
    await $.session.measure({ context: { window: 200_000, percent: 10 }, rateLimits: [five], changed: ['rateLimits'] } as Parameters<Engine['session']['measure']>[0])
    expect(kept).toContain('pace:five_hour')
    await start($)
    expect(await mount($, 'PromptHint', HINT)).toContain(WORDS.en.hintFirst)
  })

  test('a headless run neither greets nor marks', async ($, on) => {
    const kept = engine(on)
    await start($, false)
    expect(kept).not.toContain('pace:hello')
  })
})
