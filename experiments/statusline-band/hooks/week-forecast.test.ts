import { describe, expect, test } from 'claude-code/testing'

import type { LimitWindow } from '../types'
import { FIRST_DAY, WEEKS_KEEP, forecastOf, weekRange, weeksWith } from './pace'

// pace-band 0.24 (Sl-I3, owner 2895 А): the week's forecast is the 72-hour one
// and last week's shape in equal parts; its range comes from past misses at the
// same hours left; «runs out» has two levels; no forecast in the first day.

const MIN = 60_000
const HOUR = 60 * MIN
const WEEK = 168 * HOUR
const NOW = Date.parse('2026-12-14T04:00:00Z')

// Equal to a millionth: the kit has no toBeCloseTo.
const near = (got: number | undefined, want: number) => expect(Math.abs((got ?? NaN) - want)).toBeLessThan(1e-6)

// A weekly window that resets at `resetsAt`, read every hour from its start
// to `upTo` (its reset for a past one) at `rate` points an hour.
function steady(resetsAt: number, rate: number, upTo = resetsAt): LimitWindow {
  const start = resetsAt - WEEK
  const points = []
  for (let t = start; t <= Math.min(upTo, resetsAt); t += HOUR) points.push({ t, used: Math.round(((t - start) / HOUR) * rate * 1000) / 1000 })
  return { kind: 'seven_day', used: points[points.length - 1]!.used, resetsAt, points }
}

// The current week, 84 hours in, and the weeks before it, back to back.
const RESET = NOW + 84 * HOUR
const usual = (perHour: number) => ({ perHour, from: 'usual' as const })

describe("the week's forecast", () => {
  test('no forecast in the first day: when it comes, and nothing else', () => {
    const w = steady(NOW + WEEK - 10 * HOUR, 0.5, NOW)
    const f = forecastOf(w, NOW, usual(0.5), {})!
    expect(f.soonAt).toBe(w.resetsAt - WEEK + FIRST_DAY)
    expect(f.atReset).toBeUndefined()
    expect(f.runsOutAt).toBeUndefined()
    expect(f.range).toBeUndefined()
  })

  test('without last week: the 72-hour forecast alone', () => {
    const w = steady(RESET, 0.5, NOW)
    const f = forecastOf(w, NOW, usual(0.25), {})!
    near(f.atReset, 42 + 0.25 * 84)
    expect(f.range).toBeUndefined()
  })

  test("with last week: the 72-hour forecast and last week's shape in equal parts", () => {
    const w = steady(RESET, 30 / 84, NOW)
    // Last week had spent 20 by the same point and 80 in all: the shape says 30 × 80 / 20 = 120.
    const prev: LimitWindow = { kind: 'seven_day', used: 80, resetsAt: RESET - WEEK, points: [{ t: RESET - 2 * WEEK, used: 0 }, { t: NOW - WEEK, used: 20 }, { t: RESET - WEEK - HOUR, used: 80 }] }
    const f = forecastOf(w, NOW, usual(0.25), { prev })!
    near(f.atReset, (30 + 0.25 * 84 + 120) / 2)
  })

  test('last week spent too little by the same point: its shape is left out', () => {
    const w = steady(RESET, 30 / 84, NOW)
    const prev: LimitWindow = { kind: 'seven_day', used: 80, resetsAt: RESET - WEEK, points: [{ t: RESET - 2 * WEEK, used: 0 }, { t: NOW - WEEK, used: 4 }, { t: RESET - WEEK - HOUR, used: 80 }] }
    near(forecastOf(w, NOW, usual(0.25), { prev })!.atReset, 30 + 0.25 * 84)
  })

  test('the forecast runs out, its range does not say so: «may run out», not certain', () => {
    const w = steady(RESET, 30 / 84, NOW)
    const prev: LimitWindow = { kind: 'seven_day', used: 100, resetsAt: RESET - WEEK, points: [{ t: RESET - 2 * WEEK, used: 0 }, { t: NOW - WEEK, used: 15 }, { t: RESET - WEEK - HOUR, used: 100 }] }
    const f = forecastOf(w, NOW, usual(0.25), { prev })!
    const g1 = (30 + 0.25 * 84 + (30 * 100) / 15) / 2
    expect(f.sure).toBe(false)
    expect(f.atReset).toBeUndefined()
    near(f.runsOutAt, NOW + (70 / (g1 - 30)) * 84 * HOUR)
  })
})

describe("the week's range", () => {
  const twoBefore = [steady(RESET - 2 * WEEK, 0.5), steady(RESET - WEEK, 0.5)]

  test('steady weeks: every past forecast was right, the range is the forecast itself', () => {
    const w = steady(RESET, 0.5, NOW)
    const f = forecastOf(w, NOW, usual(0.5), { prev: twoBefore[1], weeks: twoBefore.slice(0, 1) })!
    near(f.atReset, 84)
    near(f.range?.[0], 84)
    near(f.range?.[1], 84)
  })

  test('one week before is not enough for a range (Sl-I3: 28–68 % held)', () => {
    const w = steady(RESET, 0.5, NOW)
    expect(forecastOf(w, NOW, usual(0.5), { prev: twoBefore[1] })!.range).toBeUndefined()
  })

  test('a week missing between them breaks the chain: no range', () => {
    const w = steady(RESET, 0.5, NOW)
    const gap = [steady(RESET - 3 * WEEK, 0.5), steady(RESET - WEEK, 0.5)]
    expect(weekRange(w, gap, NOW, 0.5)).toBeUndefined()
  })

  test('a week the mod met in its middle is not read from its start: no range', () => {
    const w = steady(RESET, 0.5, NOW)
    const late = { ...twoBefore[0]!, points: twoBefore[0]!.points.filter(p => p.t > RESET - 3 * WEEK + 50 * HOUR) }
    expect(weekRange(w, [late, twoBefore[1]!], NOW, 0.5)).toBeUndefined()
  })

  test('nobody worked at the reset: a first reading hours later with nothing spent still counts', () => {
    const w = steady(RESET, 0.5, NOW)
    const quiet = { ...twoBefore[0]!, points: [{ t: RESET - 3 * WEEK + 3 * HOUR, used: 1 }, ...twoBefore[0]!.points.filter(p => p.t > RESET - 3 * WEEK + 3 * HOUR)] }
    expect(weekRange(w, [quiet, twoBefore[1]!], NOW, 0.5)).toBeDefined()
  })

  test("even the range's low edge runs out: certain, and when", () => {
    // This week spends faster than the steady weeks before: every past miss is
    // at least 1, so the low edge is at least the 72-hour forecast, past 100.
    const w = steady(RESET, 60 / 84, NOW)
    const f = forecastOf(w, NOW, usual(0.9), { prev: twoBefore[1], weeks: twoBefore.slice(0, 1) })!
    expect(f.sure).toBe(true)
    expect(f.range![0]).toBeGreaterThanOrEqual(100)
    expect(f.runsOutAt!).toBeLessThan(RESET)
  })
})

describe('the weeks kept', () => {
  const a = steady(RESET - 3 * WEEK, 0.5)
  const b = steady(RESET - 2 * WEEK, 0.5)

  test('one copy a window, the one with more readings, oldest first', () => {
    const thin = { ...b, points: b.points.slice(-3) }
    expect(weeksWith([thin], [b, a])).toEqual([a, b])
    expect(weeksWith([b], [thin])).toEqual([b])
  })

  test(`the last ${WEEKS_KEEP} only; nothing added is no change; a stored non-list reads as none`, () => {
    const many = Array.from({ length: WEEKS_KEEP + 3 }, (_, i) => steady(RESET - (i + 1) * WEEK, 0.5))
    const kept = weeksWith(undefined, many)
    expect(kept).toHaveLength(WEEKS_KEEP)
    expect(kept[0]!.resetsAt).toBe(RESET - WEEKS_KEEP * WEEK)
    expect(weeksWith(kept, [undefined])).toEqual(kept)
    expect(weeksWith('garbage' as unknown as LimitWindow[], [a])).toEqual([a])
  })
})
