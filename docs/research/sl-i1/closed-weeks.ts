// The marks named on 15.12 (…week-forecast-method_SYNTHESIS.md, section 8), on every closed week of the store:
// the forecast in the mod (G1: 72 hours and last week's shape, half each) against the 72-hour one alone, the
// range's cover, and the two signals. Every hour of days 2-7 (day 1 shows no forecast), with the mod's own
// functions, which count the half-count offer (hooks/offers.ts). Both ways get the offer's dates, also for hours
// before it was known (22.12). Points of demand: use plus what a reset key gave back.
//
//   nice -n 20 bun run docs/research/sl-i1/closed-weeks.ts      reads the live store, writes nothing
import { readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { countedMs, hoursAhead } from '../../../experiments/statusline-band/hooks/offers.ts'
import { forecastOf, usualRate } from '../../../experiments/statusline-band/hooks/pace.ts'
import type { LimitWindow } from '../../../experiments/statusline-band/types'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const WEEK = 7 * DAY
const dir = `${process.env.CLAUDE_CONFIG_DIR ?? `${homedir()}/.claude`}/plugins/store`
const files = readdirSync(dir).filter(f => /^pace-band_inline-.*\.json$/.test(f))
if (files.length !== 1) throw new Error(`expected one pace-band store, found ${files.length}`)
const weeks = (JSON.parse(readFileSync(`${dir}/${files[0]}`, 'utf8'))['pace:seven_day:weeks'] as LimitWindow[]).sort((a, b) => a.resetsAt - b.resetsAt)
const day = (t: number) => new Date(t + 8 * HOUR).toISOString().slice(5, 10).split('-').reverse().join('.')
const ret = (w: LimitWindow) => w.returned ?? 0

// When the week's key was pressed: its journal; the week of 09.12 has none (key 07.12 ~06:03, DEVLOG).
const keyOf = (w: LimitWindow) =>
  w.keys?.find(k => !k.held)?.t ?? (ret(w) > 0 ? w.points.find(p => p.used === 0 && p.t >= Date.parse('2026-12-07T06:00:00+08:00'))?.t : undefined) ?? Infinity

// The week as the store held it at `h`.
function at(w: LimitWindow, h: number): LimitWindow | undefined {
  const keyed = h >= keyOf(w)
  const points = w.points.filter(p => p.t <= h).map(p => ({ t: p.t, used: p.used + (keyed ? 0 : ret(w)) }))
  if (points.length === 0) return undefined
  const out: LimitWindow = { kind: w.kind, used: points[points.length - 1]!.used, resetsAt: w.resetsAt, points }
  return keyed && ret(w) > 0 ? { ...out, returned: ret(w) } : out
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const f1 = (x: number) => x.toFixed(1)
console.log('| week reset | fact | mean miss d2-d6, G1 / 72 h | bias G1 / 72 h | range covers, d2-d7 | mean width | firm «runs out» hours | soft, G1 / 72 h | hours |')
console.log('|---|---|---|---|---|---|---|---|---|')
weeks.forEach((w, i) => {
  const prev = weeks[i - 1]
  if (prev === undefined || Math.abs(prev.resetsAt - (w.resetsAt - WEEK)) > HOUR) return
  const start = w.resetsAt - WEEK
  const fact = w.used + ret(w)
  const g: number[] = []
  const r: number[] = []
  const byDay: Record<number, [number[], number[]]> = {}
  let covered = 0, ranged = 0, width = 0, firm = 0, softG = 0, softR = 0, hours = 0
  for (let h = start + DAY + HOUR; h < w.resetsAt; h += HOUR) {
    const now = at(w, h)
    const usual = now && usualRate(now, prev, h)
    if (now === undefined || usual === undefined) continue
    const f = forecastOf(now, h, usual, { prev, weeks: weeks.slice(0, i - 1) })!
    const spent = now.used + ret(now)
    const limit = 100 + ret(now)
    const by72 = spent + usual.perHour * hoursAhead(h, w.resetsAt)
    // Past the limit the mod says when, not how much: the sum read back from the hour.
    const g1 = f.atReset !== undefined ? f.atReset + ret(now) : f.runsOutAt! > h ? spent + ((limit - spent) * countedMs(h, w.resetsAt)) / countedMs(h, f.runsOutAt!) : undefined
    if (g1 === undefined) continue
    hours++
    const d = Math.floor((h - start) / DAY) + 1
    if (d <= 6) {
      g.push(g1 - fact)
      r.push(by72 - fact)
      const row = (byDay[d] ??= [[], []])
      row[0].push(Math.abs(g1 - fact))
      row[1].push(Math.abs(by72 - fact))
    }
    if (f.range !== undefined) {
      ranged++
      const [lo, hi] = [f.range[0] + ret(now), f.range[1] + ret(now)]
      if (fact >= lo && fact <= hi) covered++
      width += hi - lo
    }
    if (f.runsOutAt !== undefined) f.sure ? firm++ : softG++
    if (by72 >= limit) softR++
  }
  const abs = (xs: number[]) => mean(xs.map(Math.abs))
  console.log(`| ${day(w.resetsAt)} | ${fact} | ${f1(abs(g))} / ${f1(abs(r))} | ${f1(mean(g))} / ${f1(mean(r))} | ${ranged === 0 ? 'no range' : `${Math.round((100 * covered) / ranged)} % of ${ranged}`} | ${ranged === 0 ? '—' : f1(width / ranged)} | ${firm} | ${softG} / ${softR} | ${hours} |`)
  console.log(`  by day, G1 / 72 h: ${Object.entries(byDay).map(([d, [a, b]]) => `d${d} ${f1(mean(a))} / ${f1(mean(b))}`).join('; ')}`)
})
