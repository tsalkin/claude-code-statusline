// BL-44, the measure named in 2026-12-24_sl-i4_next-half-year.md (section 5, row 1): the days whose spend went over
// «today's norm», and whether the week ran out. More than half of the days over in weeks that did not run out: the
// number frightens for nothing. Every closed week of the store, each day as the mod saw it at that day's end (a reset
// key pressed later is not known yet), with the mod's own functions. Two norms: `share` (working hours, daySpends)
// and `budget` (calendar days, budgetOf). The half-count offer is in neither, as in the mod.
//
//   nice -n 20 bun run docs/research/sl-i4/norm-days.ts      reads the live store, writes nothing
import { readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { budgetOf, daySpends, workdayStartOf } from '../../../experiments/statusline-band/hooks/pace.ts'
import type { LimitWindow } from '../../../experiments/statusline-band/types'

const HOUR = 3_600_000
const dir = `${process.env.CLAUDE_CONFIG_DIR ?? `${homedir()}/.claude`}/plugins/store`
const files = readdirSync(dir).filter(f => /^pace-band_inline-.*\.json$/.test(f))
if (files.length !== 1) throw new Error(`expected one pace-band store, found ${files.length}`)
const weeks = (JSON.parse(readFileSync(`${dir}/${files[0]}`, 'utf8'))['pace:seven_day:weeks'] as LimitWindow[]).sort((a, b) => a.resetsAt - b.resetsAt)
const date = (t: number) => new Date(t + 8 * HOUR).toISOString().slice(5, 10).split('-').reverse().join('.')
const ret = (w: LimitWindow) => w.returned ?? 0
// As in sl-i1/closed-weeks.ts: the week of 09.12 has no journal of its key.
const keyOf = (w: LimitWindow) =>
  w.keys?.find(k => !k.held)?.t ?? (ret(w) > 0 ? w.points.find(p => p.used === 0 && p.t >= Date.parse('2026-12-07T06:00:00+08:00'))?.t : undefined) ?? Infinity
function at(w: LimitWindow, h: number): LimitWindow | undefined {
  const keyed = h >= keyOf(w)
  const points = w.points.filter(p => p.t <= h).map(p => ({ t: p.t, used: p.used + (keyed ? 0 : ret(w)) }))
  if (points.length === 0) return undefined
  const out: LimitWindow = { kind: w.kind, used: points[points.length - 1]!.used, resetsAt: w.resetsAt, points }
  return keyed && ret(w) > 0 ? { ...out, returned: ret(w) } : out
}
const f1 = (x: number) => x.toFixed(1)
const sum = { ok: { days: 0, share: 0, share25: 0, budget: 0 }, out: { days: 0, share: 0, share25: 0, budget: 0 } }
console.log('| week reset | demand | ran out without a key | days known | over the share | over by a quarter | over the budget |')
console.log('|---|---|---|---|---|---|---|')
const detail: string[] = []
for (const w of weeks) {
  const demand = w.used + ret(w)
  const row = { days: 0, share: 0, share25: 0, budget: 0 }
  const cells: string[] = []
  for (const d of daySpends(w, w.resetsAt - 1)) {
    const end = d.end - 1
    const seen = at(w, end)
    const day = seen && daySpends(seen, end).find(x => x.open)
    if (day?.spent === undefined || day.share === undefined || day.partial) continue
    const b = budgetOf(seen!, end, workdayStartOf(end))
    // The spend is the whole history's: the view at the day's end lacks what came after its last reading.
    const spent = d.spent ?? day.spent
    row.days++
    if (spent > day.share) row.share++
    if (spent > day.share * 1.25) row.share25++
    if (b !== undefined && spent > b.budget) row.budget++
    cells.push(`${date(d.start)} ${f1(spent)}/${f1(day.share)}${spent > day.share ? '!' : ''}`)
  }
  const s = demand >= 100 ? sum.out : sum.ok
  for (const k of ['days', 'share', 'share25', 'budget'] as const) s[k] += row[k]
  console.log(`| ${date(w.resetsAt)} | ${demand} | ${demand >= 100 ? 'yes' : 'no'} | ${row.days} | ${row.share} | ${row.share25} | ${row.budget} |`)
  detail.push(`  ${date(w.resetsAt)}: ${cells.join('; ')}`)
}
console.log('\nspent/share by day, ! = over:')
console.log(detail.join('\n'))
for (const [name, s] of Object.entries(sum)) console.log(`${name === 'ok' ? 'did not run out' : 'ran out'}: ${s.days} days, over the share ${s.share}, by a quarter ${s.share25}, over the budget ${s.budget}`)
