// Time of /pace's computing part on the real store and fleet records, as
// register.tsx calls it: paceViewOf, paceLines' input, the two charts, the
// fleet and the week by project. Run under bun with and without JSC's JIT:
//
//   bun scripts/pace-bench.ts [runs]                     with the JIT
//   BUN_JSC_useJIT=0 bun scripts/pace-bench.ts [runs]    as a mod runs from 2.1.339
//
// Reads this Mac's pace-band store and the fleet records in $TMPDIR; prints
// the first call's and the mean call's milliseconds. Computing only: the
// engine's store and file calls and the drawing are not in it.
//
// SPDX-License-Identifier: MIT
import { readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fmtPct, fmtClock, paceViewOf, spendsOf, weekChart, hourChart, forecastOf, usualRate, withReading, kOf } from '../experiments/statusline-band/hooks/pace'
import { fleetOf, fleetText, parseRecord, FLEET_PREFIX } from '../experiments/statusline-band/hooks/fleet'
import { projectsView, parseProjects, projectsText } from '../experiments/statusline-band/hooks/projects'
import { WORDS } from '../experiments/statusline-band/hooks/words'

const storeDir = join(process.env.HOME!, '.claude/plugins/store')
const storeFile = readdirSync(storeDir).find(f => f.startsWith('pace-band_inline-'))!
const store = JSON.parse(readFileSync(join(storeDir, storeFile), 'utf8'))
const week = store['pace:seven_day']
const prev = store['pace:seven_day:prev']
const five = store['pace:five_hour']
const k = store['pace:k'].k as number
const tmp = process.env.TMPDIR ?? tmpdir()
const records = readdirSync(tmp)
  .filter(f => f.startsWith(FLEET_PREFIX))
  .map(f => parseRecord(readFileSync(join(tmp, f), 'utf8')))
  .filter(r => r !== undefined)
const t = Math.max(...week.points.map((p: { t: number }) => p.t))
const d = new Date(t); d.setHours(0, 0, 0, 0)
const dayStart = d.getTime()
const w = WORDS.ru

function once() {
  const spends = spendsOf(records as never)
  const view = paceViewOf(week, prev, spends, k, t, dayStart)
  const kk = kOf(week, spends, t, t - 5 * 3600_000)
  const wc = weekChart(week, t, 40)
  const hc = hourChart(week, t, 24, 1, undefined, k)
  const f5 = forecastOf(five, t)
  const f7 = forecastOf(week, t, usualRate(week, prev, t))
  const fl = fleetText(fleetOf(records as never, new Map(), t, t - 5 * 3600_000, undefined), t, w)
  const pv = projectsView(parseProjects(store['pace:projects']), week, t)
  const pt = pv === undefined ? undefined : projectsText(pv, t, w, n => fmtPct(n, w), fmtClock)
  const wr = withReading(week, 'seven_day', week.used, week.resetsAt, t + 60_000)
  return [view, kk, wc, hc, f5, f7, fl, pt, wr.points.length]
}

const cold0 = performance.now()
const first = once()
const cold = performance.now() - cold0
const N = Number(process.argv[2] ?? 200)
const t0 = performance.now()
for (let i = 0; i < N; i++) once()
const per = (performance.now() - t0) / N
console.log(JSON.stringify({
  points: week.points.length, prevPoints: prev.points.length, records: records.length,
  viewOk: first[0] !== undefined, firstMs: +cold.toFixed(2), perMs: +per.toFixed(3), runs: N,
}))
