import { describe, expect, test } from 'claude-code/testing'

import type { LimitWindow } from '../types'
import { OFFERS, afterCounted, atUsualCount, clockHours, countedMs, hoursAhead, weightAt } from './offers'
import { allowanceOf, forecastOf, hourChart, kOf, paceNow, paceViewOf, usualRate, weekRange, withReading } from './pace'

// BL-39: the year-end offer counts use half from 22.12 03:00 to 04.01 08:00
// (GMT+8). The same work must give the same forecast on both sides of an edge.

const HOUR = 3_600_000
const WEEK = 168 * HOUR
const { from: START, to: END } = OFFERS[0]!
// The owner's resets: Wednesdays, 12:00 GMT+8.
const R23 = Date.parse('2026-12-23T04:00:00Z')

const near = (got: number | undefined, want: number, by = 1e-6) => expect(Math.abs((got ?? NaN) - want)).toBeLessThan(by)

// A weekly window of work at `rate` points an hour at the usual count, read
// every hour as the limit counts it.
function worked(resetsAt: number, rate: number, upTo = resetsAt): LimitWindow {
  const start = resetsAt - WEEK
  const points = []
  for (let t = start; t <= Math.min(upTo, resetsAt); t += HOUR) points.push({ t, used: (countedMs(start, t) / HOUR) * rate })
  return { kind: 'seven_day', used: points[points.length - 1]!.used, resetsAt, points }
}

// The forecast as /pace asks for it, `now` in the week that resets at `resetsAt`.
function asked(resetsAt: number, rate: number, now: number) {
  const w = worked(resetsAt, rate, now)
  const prev = worked(resetsAt - WEEK, rate)
  const weeks = [worked(resetsAt - 3 * WEEK, rate), worked(resetsAt - 2 * WEEK, rate)]
  const usual = usualRate(w, prev, now)!
  return { w, prev, weeks, usual, f: forecastOf(w, now, usual, { prev, weeks })! }
}

describe('counted time', () => {
  test('the offer runs from 22.12 03:00 to 04.01 08:00, GMT+8, at half', () => {
    expect(START).toBe(Date.parse('2026-12-22T03:00:00+08:00'))
    expect(END).toBe(Date.parse('2027-01-04T08:00:00+08:00'))
    expect([weightAt(START - 1), weightAt(START), weightAt(END - 1), weightAt(END)]).toEqual([1, 0.5, 0.5, 1])
  })

  test('hours across an edge, and back', () => {
    expect(countedMs(START - 2 * HOUR, START + 4 * HOUR)).toBe(4 * HOUR)
    expect(countedMs(END, END + HOUR)).toBe(HOUR)
    for (const a of [START - 5 * HOUR, START, END - 3 * HOUR, END]) for (const h of [0, 1, 4, 400]) expect(afterCounted(a, countedMs(a, a + h * HOUR))).toBe(a + h * HOUR)
    // Two hours before the end, ten hours of the clock hold 18 as counted now.
    near(hoursAhead(END - 2 * HOUR, END + 8 * HOUR), 18)
    near(clockHours(END - 2 * HOUR, 18), 10)
  })

  test('a window no offer touches is given back as it is', () => {
    const w = worked(R23 - WEEK, 0.5)
    expect(atUsualCount(w, WEEK)).toBe(w)
  })

  test('a window across the start, a key and stale readings in it: the work it held', () => {
    const w = worked(R23, 0.5)
    near(atUsualCount(w, WEEK).used, 84)
    const keyed: LimitWindow = { ...w, used: w.used - 30, returned: 30, points: w.points.map(p => ({ t: p.t, used: p.used - 30 })) }
    const stale = { ...keyed, points: [...keyed.points.slice(0, 160), { t: keyed.points[160]!.t - 1, used: 1 }, ...keyed.points.slice(160)] }
    near(atUsualCount(stale, WEEK).used + 30, 84)
  })
})

describe("the week's forecast across the offer's edges", () => {
  // [what, the week's reset, now]
  const at: [string, number, number][] = [
    ['before the start', R23, START - 5 * HOUR],
    ['12 hours after the start', R23, START + 12 * HOUR],
    ['the week after, its 72 hours reaching before the start', R23 + WEEK, R23 + 25 * HOUR],
    ['the last week, two days before the end', R23 + 2 * WEEK, END - 48 * HOUR],
    ['at the end', R23 + 2 * WEEK, END],
    ['a day after the end', R23 + 2 * WEEK, END + 24 * HOUR],
    ['the week after the offer', R23 + 3 * WEEK, R23 + 2 * WEEK + 30 * HOUR],
  ]
  for (const [what, resetsAt, now] of at) {
    test(`${what}: steady work is foretold as it comes`, () => {
      const { f, usual } = asked(resetsAt, 0.5, now)
      const came = worked(resetsAt, 0.5).used
      near(usual.perHour, 0.5 * weightAt(now))
      near(f.atReset, came)
      near(f.range?.[0], came)
      near(f.range?.[1], came)
    })
  }

  test('work that will not last after the end: said two days before it, and when', () => {
    // 116 hours at half and 52 whole ones: 0.8 an hour comes to 88; 1 to 110.
    const { w, f } = asked(R23 + 2 * WEEK, 1, END - 48 * HOUR)
    near(worked(R23 + 2 * WEEK, 1).used, 110)
    expect(f.atReset).toBeUndefined()
    expect(f.sure).toBe(true)
    near(f.runsOutAt, END + (100 - w.used - 24) * HOUR, 1)
  })

  test('the average of a young window, with nothing before it', () => {
    const w = worked(START + WEEK - 10 * HOUR, 0.5, START + 10 * HOUR)
    near(usualRate(w, undefined, START + 10 * HOUR)!.perHour, 0.25)
  })

  test('the range alone reads its past weeks at the usual count', () => {
    const { w, prev, weeks, usual } = asked(R23 + 2 * WEEK, 0.5, END)
    const r = weekRange(w, [...weeks, prev], END, usual.perHour)!
    near(r[1] - r[0], 0)
  })
})

describe('the five hours across the end', () => {
  test('the recent rate and the hours ahead weigh as they count', () => {
    const resetsAt = END + 2 * HOUR
    const now = END - HOUR
    const points = [0, 60, 90, 120].map(m => ({ t: now - 2 * HOUR + m * 60_000, used: 10 + m / 6 }))
    const f = forecastOf({ kind: 'five_hour', used: 30, resetsAt, points }, now)!
    // 10 an hour at half; one more hour so, then two at 20.
    near(f.ratePerHour, 10)
    near(f.atReset, 80)
  })
})

describe('pace now across an edge', () => {
  const now = START + 2 * HOUR
  const w = worked(R23, 0.7, now)
  // $27 a point at the usual count, 0.7 of one an hour: $18.90 an hour.
  const spends = Array.from({ length: 10 }, (_, i) => ({ from: now - (5 - i / 2) * HOUR, t: now - (4.5 - i / 2) * HOUR, usd: 9.45 }))

  test('K is of a point at the usual count, whichever side its ticks fall on', () => {
    near(kOf(w, spends, now), 27)
  })

  test('the speed is in points as they count now', () => {
    const v = paceViewOf(w, undefined, spends, 27, now, now - 5 * HOUR)!
    near(v.run!.speed, 0.35)
    // All of the 31 hours left count half: what is left over them.
    near(allowanceOf(v.forecast, now), (100 - w.used) / 31)
  })

  test('two hours before the end: how long the limit lasts, by the clock', () => {
    const t = END - 2 * HOUR
    const f = { ...forecastOf(worked(R23 + 2 * WEEK, 0.5, t), t)!, used: 90 }
    // 10 points at 1 an hour as counted now: 2 in two hours, then 2 an hour: 4 more.
    const p = paceNow(f, 1, undefined, 0.25, t)
    near(p.toLimit, 6)
    expect(p.allowance).toBeLessThan(10 / 54)
    // At the end: 10 points left, 52 hours at the usual 0.5: already too much.
    expect(p.toWeek).toBe(0)
  })

  test('the hours of the chart, from dollars, stand as the limit counted them', () => {
    const ledger = Array.from({ length: 30 }, (_, i): [number, number] => [now - (30 - i) * HOUR, 27])
    const per = hourChart(w, now, 4, 0.1, ledger, 27)
    expect(per.top).toBe(1)
    expect(per.cells.map(c => c.char)).toEqual([per.cells[0]!.char, per.cells[0]!.char, per.cells[2]!.char, per.cells[2]!.char])
    expect(per.cells[0]!.char).not.toBe(per.cells[2]!.char)
  })
})

// The one-time reset of 25.12.2026 15:29 (GMT+8), inside the offer.
describe('a reset key inside the offer', () => {
  const KEY = Date.parse('2026-12-25T15:29:00+08:00')
  const RESET = R23 + WEEK
  for (const rate of [0.2, 0.8]) {
    test(`${rate} points an hour: steady work is foretold as it comes, less what the key gave back`, () => {
      const before = worked(RESET, rate, KEY)
      const gone = before.used
      let w = withReading(before, 'seven_day', 0, RESET, KEY, true)
      near(w.returned, gone)
      for (let t = KEY + HOUR; t <= KEY + 20 * HOUR; t += HOUR) w = withReading(w, 'seven_day', (countedMs(KEY, t) / HOUR) * rate, RESET, t, true)
      const now = KEY + 20 * HOUR
      const prev = worked(RESET - WEEK, rate)
      const weeks = [worked(RESET - 3 * WEEK, rate), worked(RESET - 2 * WEEK, rate)]
      const usual = usualRate(w, prev, now)!
      near(usual.perHour, rate * 0.5, 0.01)
      const f = forecastOf(w, now, usual, { prev, weeks })!
      const comes = (countedMs(KEY, RESET) / HOUR) * rate
      near(f.atReset, comes, 0.5)
      near(f.range?.[0], comes, 0.5)
      near(f.range?.[1], comes, 0.5)
    })
  }
})
