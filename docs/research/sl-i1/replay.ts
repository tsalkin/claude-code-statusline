// Sl-I1, step 2: the /pace end-of-week forecast replayed from the mod's own code, every hour.
//
// The functions are imported from the working copy (read only): usualRate, forecastOf, usedAt.
// Production path (register.tsx weekView -> paceViewOf): no ledger on this Mac
// (~/.claude/pace-band/ledger is absent), so usual = usualRate(week, prev, now) and the forecast is
// forecastOf(week, now, usual): atReset = used + rate * left (capped at 100) or runsOutAt, +-spreadOf.
//
// Windows:
//  - real: the store's two weeks (resets 09.12 and 16.12). At hour h the window is rebuilt as the
//    store held it then: before the reset key the readings unshifted (used + returned), returned 0;
//    after it the stored shifted history with `returned`.
//  - synthetic: weeks with no points left (resets 18.11, 25.11, 02.12): readings made from the
//    archive's cumulative list-price dollars at K dollars a point (default 27.1, the 27.11 design),
//    a reading when the value changes or every 30 min of spend, capped at 100 as the gauge is.
// The prev window at each hour: the stored one for the current week, else the synthetic week before.
//
//   bun run replay.ts OUT_DIR [K_SYN] [OUT_NAME]
// Reads OUT_DIR/data.json, OUT_DIR/k.json; writes OUT_DIR/OUT_NAME (replay.json).

import { forecastOf, usedAt, usualRate } from '../../../experiments/statusline-band/hooks/pace.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const WEEK = 7 * DAY

type Point = { t: number; used: number }
type Win = { kind: string; used: number; resetsAt: number; points: Point[]; returned?: number }

const out = process.argv[2] ?? '.'
const KSYN = Number(process.argv[3] ?? 27.1)
const outName = process.argv[4] ?? 'replay.json'
const data = JSON.parse(await Bun.file(`${out}/data.json`).text())
const kj = JSON.parse(await Bun.file(`${out}/k.json`).text())

const ts: number[] = data.resp.map((r: number[]) => r[0])
const cum: number[] = [0]
for (const r of data.resp) cum.push(cum[cum.length - 1]! + r[1])
const archiveEnd = ts[ts.length - 1]!
function C(t: number) {
  // cumulative dollars of responses at or before t
  let lo = 0
  let hi = ts.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (ts[m]! <= t) lo = m + 1
    else hi = m
  }
  return cum[lo]!
}

// --- the code's knownAt / firstSightings (not exported), copied verbatim for the span variants ---
function firstSightings(w: Win, now: number): Point[] {
  const seen: Point[] = []
  for (const p of w.points) {
    if (p.used > w.used) continue
    const last = seen[seen.length - 1]
    if (last === undefined || p.used > last.used) seen.push(p)
  }
  if (seen[seen.length - 1]?.used !== w.used) seen.push({ t: now, used: w.used })
  return seen
}
function knownAt(w: Win, t: number, now: number) {
  const start = w.resetsAt - WEEK
  const first = firstSightings(w, now)[0]!
  return first.t - start <= HOUR || first.t <= t
}
const ret = (w: Win) => (w.returned !== undefined && w.returned > 0 ? w.returned : 0)
// usualRate with the span as a parameter (the code's own at 72 h; checked equal below)
function rateOver(w: Win, prev: Win | undefined, now: number, spanH: number): number | undefined {
  const start = w.resetsAt - WEEK
  const from = now - spanH * HOUR
  if (from >= start && knownAt(w, from, now)) return (w.used - usedAt(w as never, from, now)!) / spanH
  const spent = w.used + ret(w)
  if (from < start && knownAt(w, start, now) && prev !== undefined && Math.abs(prev.resetsAt - start) < HOUR && knownAt(prev, from, now)) {
    return (spent + prev.used - usedAt(prev as never, from, now)!) / spanH
  }
  return undefined
}

// --- windows ---
function synthetic(resetsAt: number): Win {
  const start = resetsAt - WEEK
  const base = C(start)
  const points: Point[] = []
  let i = ts.findIndex(t => t > start)
  for (; i >= 0 && i < ts.length && ts[i]! <= resetsAt; i++) {
    const v = Math.min(100, Math.round((cum[i + 1]! - base) / KSYN))
    const last = points[points.length - 1]
    if (last === undefined || last.used !== v || ts[i]! - last.t >= 30 * 60_000) points.push({ t: ts[i]!, used: v })
  }
  return { kind: 'seven_day', used: points[points.length - 1]?.used ?? 0, resetsAt, points }
}
type Real = { resetsAt: number; returned: number; keyT: number; points: { t: number; used: number; demand: number }[] }
function realAt(r: Real, h: number): Win | undefined {
  if (h < r.keyT) {
    const pts = r.points.filter(p => p.t <= h).map(p => ({ t: p.t, used: p.demand }))
    if (pts.length === 0) return undefined
    return { kind: 'seven_day', used: pts[pts.length - 1]!.used, resetsAt: r.resetsAt, points: pts }
  }
  const pts = r.points.filter(p => p.t <= h).map(p => ({ t: p.t, used: p.used }))
  return { kind: 'seven_day', used: pts[pts.length - 1]!.used, resetsAt: r.resetsAt, points: pts, returned: r.returned }
}
function realWhole(r: Real): Win {
  return { kind: 'seven_day', used: r.points[r.points.length - 1]!.used, resetsAt: r.resetsAt, points: r.points.map(p => ({ t: p.t, used: p.used })), returned: r.returned }
}

const reals: Real[] = data.weeks.map((w: { resetsAt: number; returned: number; points: Real['points'] }) => ({
  resetsAt: w.resetsAt,
  returned: w.returned,
  keyT: kj.weeks[String(w.resetsAt)].key_t ?? Infinity,
  points: w.points,
}))
const realPrev = reals[0]! // reset 09.12
const realCur = reals[1]! // reset 16.12
const R = (d: string) => Date.parse(`${d}T12:00:00+08:00`)
const syn: Record<string, Win> = {}
for (const d of ['2026-11-18', '2026-11-25', '2026-12-02']) syn[d] = synthetic(R(d))

type Plan = { name: string; resetsAt: number; at: (h: number) => Win | undefined; prev: Win | undefined; kind: 'synthetic' | 'real'; target: number; targetAt: number; K: number }
const nowT = Math.min(archiveEnd, realCur.points[realCur.points.length - 1]!.t)
const kPrev = kj.weeks[String(realPrev.resetsAt)].K
const kCur = kj.weeks[String(realCur.resetsAt)].K
const synTarget = (r: number) => (C(r) - C(r - WEEK)) / KSYN
const plans: Plan[] = [
  { name: '25.11', resetsAt: R('2026-11-25'), at: h => cut(syn['2026-11-25']!, h), prev: syn['2026-11-18'], kind: 'synthetic', target: synTarget(R('2026-11-25')), targetAt: R('2026-11-25'), K: KSYN },
  { name: '02.12', resetsAt: R('2026-12-02'), at: h => cut(syn['2026-12-02']!, h), prev: syn['2026-11-25'], kind: 'synthetic', target: synTarget(R('2026-12-02')), targetAt: R('2026-12-02'), K: KSYN },
  {
    name: '09.12', resetsAt: realPrev.resetsAt, at: h => realAt(realPrev, h), prev: syn['2026-12-02'], kind: 'real',
    target: realPrev.points[realPrev.points.length - 1]!.demand + (C(realPrev.resetsAt) - C(realPrev.points[realPrev.points.length - 1]!.t)) / kPrev,
    targetAt: realPrev.resetsAt, K: kPrev,
  },
  {
    name: '16.12 (to now)', resetsAt: realCur.resetsAt, at: h => realAt(realCur, h), prev: realWhole(realPrev), kind: 'real',
    target: realCur.points[realCur.points.length - 1]!.demand + (C(nowT) - C(realCur.points[realCur.points.length - 1]!.t)) / kCur,
    targetAt: nowT, K: kCur,
  },
]
function cut(w: Win, h: number): Win | undefined {
  const pts = w.points.filter(p => p.t <= h)
  if (pts.length === 0) return undefined
  return { ...w, used: pts[pts.length - 1]!.used, points: pts }
}

const rows: unknown[] = []
let mismatch = 0
for (const p of plans) {
  const start = p.resetsAt - WEEK
  for (let h = start + HOUR; h < Math.min(p.resetsAt, nowT); h += HOUR) {
    const w = p.at(h)
    if (w === undefined) continue
    const usual = usualRate(w as never, p.prev as never, h)
    const fc = forecastOf(w as never, h, usual)
    const recent = forecastOf(w as never, h)
    const r72 = rateOver(w, p.prev, h, 72)
    if (usual?.from === 'usual' && r72 !== undefined && Math.abs(r72 - usual.perHour) > 1e-9) mismatch++
    rows.push({
      week: p.name, kind: p.kind, h, start, resetsAt: p.resetsAt, targetAt: p.targetAt, target: p.target,
      D: w.used + ret(w), used: w.used, returned: ret(w), elapsedH: (h - start) / HOUR, leftH: (p.resetsAt - h) / HOUR,
      usual: usual?.perHour ?? null, usualFrom: usual?.from ?? null,
      atReset: fc?.atReset ?? null, runsOutAt: fc?.runsOutAt ?? null, spread: fc?.spread ?? null,
      rateShown: fc?.ratePerHour ?? null, rateFromShown: fc?.rateFrom ?? null,
      recent: recent?.ratePerHour ?? null, r24: rateOver(w, p.prev, h, 24) ?? null, r72: r72 ?? null,
      r48: rateOver(w, p.prev, h, 48) ?? null, r120: rateOver(w, p.prev, h, 120) ?? null,
      usdHour: data.hours[String(h - HOUR)]?.[0] ?? 0, sessHour: data.hours[String(h - HOUR)]?.[2] ?? 0,
    })
  }
}
await Bun.write(`${out}/${outName}`, JSON.stringify({ K_SYN: KSYN, nowT, plans: plans.map(p => ({ name: p.name, kind: p.kind, resetsAt: p.resetsAt, target: p.target, targetAt: p.targetAt, K: p.K })), rows }))
console.log(`K_SYN ${KSYN}; rows ${rows.length}; my 72-h copy differs from usualRate in ${mismatch} hours`)
for (const p of plans) console.log(`  week ${p.name} (${p.kind}): fact ${p.target.toFixed(1)} pts at ${new Date(p.targetAt).toISOString()}, K ${p.K.toFixed(2)}`)
