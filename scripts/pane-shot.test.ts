// The /pace pane on sample figures, for the README picture: scripts/line-shot.py copies this
// file into a throw-away copy of the mod, runs it there and draws the tree it prints. The
// mod's own code makes every word, bar and colour; only the figures below are made up.
//
// Not a test of the mod, and kept out of its folder for that. The session, the limits and the
// week agree with the `pace-last-turn` picture: 5h 45 % with 2h01m to go, 7d 32 % with 98 h.
//
// SPDX-License-Identifier: MIT
import { mock, test } from 'claude-code/testing'

// The kit has it, the mod's types do not
declare const console: { log(text: string): void }

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
// Tuesday 16:00 by the machine's own clock (the pane writes local time, and the kit does not
// take TZ), away from the half-count days of hooks/offers.ts
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime()
const NOW = at(8, 16)
const WEEK_RESET = NOW + 98 * HOUR
const WEEK_START = WEEK_RESET - 7 * DAY
const FIVE_RESET = NOW + 121 * MIN
const DIR = '/tmp/shot'

// Points of the weekly limit spent by the clock: [day of December, hour, points in that hour]
const SPENT: [number, number, number][] = [
  [5, 15, 1], [5, 16, 2], [5, 17, 1],
  [6, 11, 1.5], [6, 12, 1.5], [6, 18, 1],
  [7, 8, 1.5], [7, 9, 2], [7, 10, 2], [7, 11, 1], [7, 13, 2], [7, 14, 2.5], [7, 15, 1.5], [7, 16, 0.5],
  [8, 8, 1], [8, 9, 1.5], [8, 10, 1.5], [8, 11, 1], [8, 13, 2], [8, 14, 1.5], [8, 15, 2.5],
]
const week = [{ t: WEEK_START, used: 0 }]
for (const [day, hour, points] of SPENT) {
  const t = at(day, hour)
  const used = week[week.length - 1]!.used
  week.push({ t, used }, { t: t + 59 * MIN, used: used + points })
}
const WEEK_USED = week[week.length - 1]!.used

const record = (id: string, project: string, samples: [number, number][]) =>
  JSON.stringify({ v: 1, id, project, startedAt: NOW - samples[0]![0] * MIN, at: NOW - samples[samples.length - 1]![0] * MIN, samples: samples.map(([ago, usd]) => ({ at: NOW - ago * MIN, usd })) })
const files: Record<string, string> = {
  [`${DIR}/pace-band-fleet-s-self.json`]: record('s-self', 'myproject', [[63, 0], [40, 1.9], [12, 3.1]]),
  [`${DIR}/pace-band-fleet-s-api.json`]: record('s-api', 'api', [[175, 0], [70, 6.1], [50, 7.4], [4, 12.3]]),
  [`${DIR}/pace-band-line-s-api.json`]: JSON.stringify({ name: 'Fix the login flow', warm: true, expiresAt: NOW + 56 * MIN }),
  [`${DIR}/pace-band-fleet-s-docs.json`]: record('s-docs', 'docs-site', [[170, 0], [95, 3.2]]),
  [`${DIR}/pace-band-line-s-docs.json`]: JSON.stringify({ name: 'docs-site', warm: false, recache: 118_000 }),
}

// The categories as /context lists them; colours as the dark theme draws them
const CONTEXT = [
  { name: 'System prompt', tokens: 3_700, color: 'rgb(136,136,136)', kind: 'used' },
  { name: 'System tools', tokens: 12_900, color: 'rgb(153,153,153)', kind: 'used' },
  { name: 'Memory files', tokens: 4_800, color: 'rgb(201,126,92)', kind: 'used' },
  { name: 'Skills', tokens: 5_200, color: 'rgb(244,196,57)', kind: 'used' },
  { name: 'Messages', tokens: 53_400, color: 'rgb(130,125,186)', kind: 'used' },
  { name: 'Free space', tokens: 87_000, color: 'rgb(153,153,153)', kind: 'free' },
  { name: 'Autocompact buffer', tokens: 33_000, color: 'rgb(153,153,153)', kind: 'buffer' },
] as const

test('the pane', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on, {
    'pace:five_hour': { kind: 'five_hour', used: 45, resetsAt: FIVE_RESET, points: [{ t: NOW - 179 * MIN, used: 0 }, { t: NOW - 120 * MIN, used: 13 }, { t: NOW - 60 * MIN, used: 29 }] },
    'pace:seven_day': { kind: 'seven_day', used: WEEK_USED, resetsAt: WEEK_RESET, points: week },
  })
  mock.env(on, { TMPDIR: `${DIR}/`, LANG: 'en_US.UTF-8' })
  on('session.id', () => ({ value: 's-self' }))
  on('session.root', () => ({ value: '/work/myproject' }))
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
    value: Object.keys(files).map(p => ({ name: p.slice(DIR.length + 1), kind: 'file' as const, size: files[p]!.length, mtimeMs: NOW, isLink: false })),
  }))
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('session.start', () => ({ cwd: '/work/myproject' }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  // Only the fields the mod reads: the grid and the lists of files stay out
  on('session.usage', () => ({
    value: {
      context: { window: 200_000, percent: 40, breakdown: { categories: CONTEXT.map(c => ({ ...c, isDeferred: false })), totalTokens: 80_000, maxTokens: 200_000, rawMaxTokens: 200_000, percentage: 40 } },
      rateLimits: [],
      cost: { usd: 4.2 },
      startedAt: NOW - 63 * MIN,
    },
  }) as never)

  await $.session.start({ cwd: '/work/myproject', surface: 'terminal', isInteractive: true })
  await $.session.measure({
    context: { window: 200_000, percent: 40 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 45, resetsAt: new Date(FIVE_RESET).toISOString() },
      { kind: 'seven_day', percentUsed: WEEK_USED, resetsAt: new Date(WEEK_RESET).toISOString() },
    ],
    cost: { usd: 4.2 },
    changed: ['rateLimits', 'cost', 'context'],
  })
  await $.command.run({ command: 'pace', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })
  const ui = await $.ui.mount({
    plugin: 'pace-band',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'pace',
    props: { title: 'pace', isFocused: false, bodyColumns: 100, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
  })
  console.log(`PANE ${JSON.stringify(await ui.drawn())}`)
})
