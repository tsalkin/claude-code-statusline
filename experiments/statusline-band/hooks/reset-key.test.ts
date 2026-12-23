import { describe, expect, test } from 'claude-code/testing'

import type { LimitWindow } from '../types'
import { KEY_HOLD, KEYS_KEEP, budgetOf, forecastOf, paceViewOf, usedAt, usualRate, weekChart, withReading } from './pace'
import { weekLineOf } from './register'

// A reset key gives the weekly limit back inside the window and leaves its reset
// time where it was (owner 1780 А, 03.12; the hub's intensiv-2026-12.md).

const SEC_ = 1000
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const START = Date.parse('2026-12-02T04:00:00Z')
const RESET = START + 7 * DAY

// 15 points a day, a reading every 12 hours: 75 at the end of day 5.
const week = (): LimitWindow => ({
  kind: 'seven_day',
  used: 75,
  resetsAt: RESET,
  points: Array.from({ length: 10 }, (_, i) => ({ t: START + (i + 1) * 12 * HOUR, used: 7.5 * (i + 1) })),
})

// The key an hour after that: the next fresh answer reads 1.
const KEY_AT = START + 5 * DAY + HOUR
const afterKey = () => withReading(week(), 'seven_day', 1, RESET, KEY_AT, true)

describe('a reset key inside the window', () => {
  test('a fresh reading far below is the key: the use is the new one, the history shifted by the fall', () => {
    const w = afterKey()
    expect(w.used).toBe(1)
    expect(w.resetsAt).toBe(RESET)
    expect(w.returned).toBe(74)
    expect(w.points[0]).toEqual({ t: START + 12 * HOUR, used: 7.5 - 74 })
    expect(w.points[w.points.length - 1]).toEqual({ t: KEY_AT, used: 1 })
  })

  test('a kept reading far below is stale, as before: no key from a resumed session', () => {
    const w = week()
    expect(withReading(w, 'seven_day', 1, RESET, KEY_AT)).toBe(w)
  })

  test('a fresh reading a little below is two sessions racing, not a key', () => {
    const w = week()
    expect(withReading(w, 'seven_day', 70, RESET, KEY_AT, true)).toBe(w)
  })

  test('after the key, a kept reading from before it does not bring the old figure back', () => {
    const w = afterKey()
    expect(withReading(w, 'seven_day', 75, RESET, KEY_AT + HOUR)).toBe(w)
  })

  test('after the key, fresh readings go on and keep what it returned', () => {
    const w = withReading(afterKey(), 'seven_day', 3, RESET, KEY_AT + HOUR, true)
    expect(w.used).toBe(3)
    expect(w.returned).toBe(74)
  })

  test('a second key adds to what the first returned', () => {
    const w = withReading(withReading(afterKey(), 'seven_day', 90, RESET, KEY_AT + DAY, true), 'seven_day', 2, RESET, KEY_AT + DAY + HOUR, true)
    expect(w.used).toBe(2)
    expect(w.returned).toBe(74 + 88)
  })

  test('the next window starts with nothing returned', () => {
    const w = withReading(afterKey(), 'seven_day', 3, RESET + 7 * DAY, RESET + HOUR, true)
    expect(w.returned).toBeUndefined()
    expect(w.points).toEqual([{ t: RESET + HOUR, used: 3 }])
  })

  test('the window starts at minus what the key returned; the use between runs on through the key', () => {
    const w = afterKey()
    expect(usedAt(w, START, KEY_AT)).toBe(-74)
    expect(usedAt(w, START + 2.5 * DAY, KEY_AT)).toBe(37.5 - 74)
  })

  test('the usual rate over the last 72 hours is the same as without the key', () => {
    // The fall is taken whole as the key's, so the reading after it stands where
    // the last before it did: without the key, 75 now; 2 days 1 hour in, 30 + 7.5/12.
    const want = (75 - (30 + 7.5 / 12)) / 72
    expect(Math.abs(usualRate(afterKey(), undefined, KEY_AT)!.perHour - want)).toBeLessThan(1e-9)
  })

  test('the even line runs over 100 and what the key returned', () => {
    const f = forecastOf(afterKey(), KEY_AT)!
    expect(f.used).toBe(1)
    expect(f.returned).toBe(74)
    const elapsed = ((5 * DAY + HOUR) / (7 * DAY)) * 100
    expect(Math.abs(f.ahead - (75 - (elapsed * 174) / 100))).toBeLessThan(1e-9)
    // 99 points left, not none: the limit lasts past this hour.
    expect(f.runsOutAt === undefined || f.runsOutAt > KEY_AT).toBe(true)
  })

  test("today's budget counts what the key gave back", () => {
    // The day began 12 hours before the key, at 67.5, shifted: -6.5; 2.5 days left.
    const b = budgetOf(afterKey(), KEY_AT, START + 4.5 * DAY)!
    expect(Math.abs(b.budget - 106.5 / 2.5)).toBeLessThan(1e-9)
    expect(Math.abs(b.today - 7.5)).toBeLessThan(1e-9)
  })

  test('the week chart draws what was spent against all the window gave', () => {
    // Seven columns, one a day: day 5 ends at 75 spent of 174.
    const cells = weekChart(afterKey(), KEY_AT, 7)
    expect(cells.slice(0, 5).every(c => c.char !== ' ')).toBe(true)
    expect(cells[6]!.char).toBe(' ')
  })

  test("the line's week file carries what the key returned as a fourth field", () => {
    expect(weekLineOf(afterKey())).toBe(`${Math.floor(KEY_AT / 1000)}|1|${Math.round(RESET / 1000)}|74\n`)
    expect(weekLineOf(week())).toBe(`${Math.floor((START + 5 * DAY) / 1000)}|75|${Math.round(RESET / 1000)}\n`)
  })
})

// The key journal (owner 2279 В, 08.12): each key the window took, and each
// fresh answer held after one, with the session that sent it. R-Sl1 observation 2:
// a response formed before the key can come after the first answer past it and
// bring the old figure back; the next answer would then read as a second key.
describe('the key journal', () => {
  const A = 'session-a'
  const B = 'session-b'
  const keyed = () => withReading(week(), 'seven_day', 1, RESET, KEY_AT, true, A)

  test('a key is written down: when, from what, to what, by which session', () => {
    expect(keyed().keys).toEqual([{ t: KEY_AT, from: 75, to: 1, by: A }])
  })

  test('soon after a key, a fresh answer with the old figure is held and written down', () => {
    const w = withReading(keyed(), 'seven_day', 75, RESET, KEY_AT + 2 * MIN, true, B)
    expect(w.used).toBe(1)
    expect(w.returned).toBe(74)
    expect(w.points).toEqual(keyed().points)
    expect(w.keys).toEqual([
      { t: KEY_AT, from: 75, to: 1, by: A },
      { t: KEY_AT + 2 * MIN, from: 1, to: 75, by: B, held: true },
    ])
  })

  test('so the next answer after a held one is no second key', () => {
    const held = withReading(keyed(), 'seven_day', 75, RESET, KEY_AT + 2 * MIN, true, B)
    const w = withReading(held, 'seven_day', 2, RESET, KEY_AT + 3 * MIN, true, A)
    expect(w.used).toBe(2)
    expect(w.returned).toBe(74)
    expect(w.keys!.filter(k => !k.held)).toHaveLength(1)
  })

  test('a held answer does not move the hold: it runs from the key', () => {
    const held = withReading(keyed(), 'seven_day', 75, RESET, KEY_AT + KEY_HOLD - MIN, true, B)
    const w = withReading(held, 'seven_day', 12, RESET, KEY_AT + KEY_HOLD, true, A)
    expect(w.used).toBe(12)
  })

  test('once the hold is over, a fresh answer far above is use, taken as before', () => {
    const w = withReading(keyed(), 'seven_day', 12, RESET, KEY_AT + KEY_HOLD, true, A)
    expect(w.used).toBe(12)
    expect(w.keys).toEqual([{ t: KEY_AT, from: 75, to: 1, by: A }])
  })

  test('a rise under ten points in the hold is use, taken', () => {
    const w = withReading(keyed(), 'seven_day', 5, RESET, KEY_AT + MIN, true, A)
    expect(w.used).toBe(5)
    expect(w.keys).toHaveLength(1)
  })

  test('the journal rides along with every reading of the window, kept ones too', () => {
    const w = withReading(withReading(keyed(), 'seven_day', 3, RESET, KEY_AT + HOUR, true, A), 'seven_day', 3, RESET, KEY_AT + 2 * HOUR)
    expect(w.keys).toEqual([{ t: KEY_AT, from: 75, to: 1, by: A }])
  })

  test('a second key is a second entry', () => {
    const w = withReading(withReading(keyed(), 'seven_day', 90, RESET, KEY_AT + DAY, true, A), 'seven_day', 2, RESET, KEY_AT + DAY + HOUR, true, B)
    expect(w.keys).toEqual([
      { t: KEY_AT, from: 75, to: 1, by: A },
      { t: KEY_AT + DAY + HOUR, from: 90, to: 2, by: B },
    ])
  })

  test('a key with no session known is written without one', () => {
    expect(withReading(week(), 'seven_day', 1, RESET, KEY_AT, true).keys).toEqual([{ t: KEY_AT, from: 75, to: 1 }])
  })

  test('the next window starts with no journal', () => {
    expect(withReading(keyed(), 'seven_day', 3, RESET + 7 * DAY, RESET + HOUR, true, A).keys).toBeUndefined()
  })

  test('no journal while no key was pressed', () => {
    expect(withReading(week(), 'seven_day', 76, RESET, KEY_AT, true, A).keys).toBeUndefined()
  })

  test('the journal keeps its last entries only', () => {
    let w = keyed()
    for (let i = 1; i <= KEYS_KEEP + 5; i++) w = withReading(w, 'seven_day', 75, RESET, KEY_AT + i * SEC_, true, B)
    expect(w.keys).toHaveLength(KEYS_KEEP)
    expect(w.keys![KEYS_KEEP - 1]!.t).toBe(KEY_AT + (KEYS_KEEP + 5) * SEC_)
    // The key the hold runs from stays, so the hold does too.
    expect(w.keys![0]).toEqual({ t: KEY_AT, from: 75, to: 1, by: A })
    expect(w.used).toBe(1)
  })
})

// R-Sl1 (05.12), red until fixed. The week with the key ends and becomes the
// window before (`pace:seven_day:prev`): it keeps `returned`, its history still
// shifted down by it. Two figures of the next week read it: the usual rate
// while that week is younger than 72 hours, and last week's use at the same
// point. DEVLOG 03.12: «the recent rate, the usual rate and K (all differences)
// are the same as without the key»; «last week's comparison — over 100 + returned».
describe('the window before had a reset key', () => {
  // The week with the key run to its end: 10 points a day after it.
  const ended = () => {
    const w = withReading(afterKey(), 'seven_day', 11, RESET, START + 6 * DAY, true)
    return withReading(w, 'seven_day', 21, RESET, RESET - HOUR, true)
  }
  // The same spending with no key pressed: 75, 85, 95.
  const endedNoKey = () => {
    const kept = withReading(week(), 'seven_day', 75, RESET, KEY_AT, true)
    const w = withReading(kept, 'seven_day', 85, RESET, START + 6 * DAY, true)
    return withReading(w, 'seven_day', 95, RESET, RESET - HOUR, true)
  }
  // The next week a day old: 12 used.
  const NOW = RESET + DAY
  const next = (): LimitWindow => ({ kind: 'seven_day', used: 12, resetsAt: RESET + 7 * DAY, points: [{ t: RESET + 10 * MIN, used: 0 }, { t: NOW, used: 12 }] })

  test('the usual rate reaching into it is the same as without the key', () => {
    // 72 h back is the end of day 5. Since then that week spent 20 (75 → 95;
    // with the key 1 → 21) and this one 12: 32 points in 72 hours.
    const want = 32 / 72
    expect(Math.abs(usualRate(next(), endedNoKey(), NOW)!.perHour - want)).toBeLessThan(1e-9)
    expect(Math.abs(usualRate(next(), ended(), NOW)!.perHour - want)).toBeLessThan(1e-9)
  })

  test('last week at the same point is what was spent by then, as without the key', () => {
    // A day into that week, four days before the key: 15 used, 15 spent; 12 now.
    const noKey = paceViewOf(next(), endedNoKey(), [], undefined, NOW, RESET)!.vsLastWeek!
    expect(Math.abs(noKey.then - 15) + Math.abs(noKey.diff + 3)).toBeLessThan(1e-9)
    const withKey = paceViewOf(next(), ended(), [], undefined, NOW, RESET)!.vsLastWeek!
    expect(Math.abs(withKey.then - 15) + Math.abs(withKey.diff + 3)).toBeLessThan(1e-9)
  })
})

// The one-time reset of 25.12.2026 falls on a week two days old and counted by
// half: the use can stand under ten points, where a fall of ten cannot happen.
describe('a reset key on a week little used', () => {
  // Eight points by the end of day 2, a reading every 6 hours.
  const low = (): LimitWindow => ({
    kind: 'seven_day',
    used: 8,
    resetsAt: RESET,
    points: Array.from({ length: 8 }, (_, i) => ({ t: START + (i + 1) * 6 * HOUR, used: i + 1 })),
  })
  const AT = START + 2 * DAY + HOUR
  const keyed = (to = 0) => withReading(low(), 'seven_day', to, RESET, AT, true, 'a')

  test('a fresh reading near zero, where the week was days ago, is the key', () => {
    for (const to of [0, 1, 2]) {
      const w = keyed(to)
      expect(w.used).toBe(to)
      expect(w.returned).toBe(8 - to)
      expect(w.keys).toEqual([{ t: AT, from: 8, to, by: 'a' }])
      expect(usedAt(w, START, AT)).toBe(to - 8)
    }
  })

  test('from three points too', () => {
    const w = { ...low(), used: 3, points: low().points.slice(0, 3) }
    expect(withReading(w, 'seven_day', 0, RESET, AT, true).returned).toBe(3)
  })

  test('a kept reading near zero is stale: no key', () => {
    const w = low()
    expect(withReading(w, 'seven_day', 0, RESET, AT)).toBe(w)
  })

  test('a fresh one a little below, but not near zero, is a race', () => {
    const w = low()
    expect(withReading(w, 'seven_day', 5, RESET, AT, true)).toBe(w)
  })

  test('near zero, where the week was within the hour, is a race at its start', () => {
    const w: LimitWindow = { kind: 'seven_day', used: 3, resetsAt: RESET, points: [{ t: START + 5 * MIN, used: 0 }, { t: START + 10 * MIN, used: 1 }, { t: START + 40 * MIN, used: 3 }] }
    expect(withReading(w, 'seven_day', 0, RESET, START + 45 * MIN, true)).toBe(w)
  })

  test('one point down is no key', () => {
    const w: LimitWindow = { ...low(), used: 1, points: low().points.slice(0, 1) }
    expect(withReading(w, 'seven_day', 0, RESET, AT, true)).toBe(w)
  })

  test('soon after it, a late answer with the old figure is held, though under ten points', () => {
    const held = withReading(keyed(), 'seven_day', 8, RESET, AT + 2 * MIN, true, 'b')
    expect(held.used).toBe(0)
    expect(held.keys!.at(-1)).toEqual({ t: AT + 2 * MIN, from: 0, to: 8, by: 'b', held: true })
    const w = withReading(held, 'seven_day', 1, RESET, AT + 3 * MIN, true, 'a')
    expect([w.used, w.returned]).toEqual([1, 8])
  })

  test('a resumed session with the old figure does not bring it back, hours later either', () => {
    const w = withReading(keyed(), 'seven_day', 1, RESET, AT + HOUR, true, 'a')
    expect(withReading(w, 'seven_day', 8, RESET, AT + 5 * HOUR)).toBe(w)
  })

  test('use after it goes on as use', () => {
    const w = withReading(keyed(), 'seven_day', 2, RESET, AT + 20 * MIN, true, 'a')
    expect([w.used, w.returned]).toEqual([2, 8])
    expect(withReading(w, 'seven_day', 9, RESET, AT + 5 * HOUR, true, 'a').used).toBe(9)
  })
})
