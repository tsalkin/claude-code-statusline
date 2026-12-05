import { describe, expect, test } from 'claude-code/testing'

import type { LimitWindow } from '../types'
import { budgetOf, forecastOf, paceViewOf, usedAt, usualRate, weekChart, withReading } from './pace'
import { weekLineOf } from './register'

// A reset key gives the weekly limit back inside the window and leaves its reset
// time where it was (owner 1780 А, 03.12; the hub's intensiv-2026-12.md).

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
