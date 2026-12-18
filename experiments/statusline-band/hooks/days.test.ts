import { describe, expect, test } from 'claude-code/testing'

import type { LimitWindow } from '../types'
import { dayCells, daySpends, workdayStartOf } from './pace'

// The week by day (owner 18.12): a day from 4 at night, its share by the
// working hours from 9 to 4. The day's start here is GMT+8 by arithmetic, so
// the test does not hang on the machine's zone.

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const ZONE = 8 * HOUR
const at = (s: string) => Date.parse(`${s}+08:00`)
const dayStart = (t: number) => Math.floor((t + ZONE - 4 * HOUR) / DAY) * DAY - ZONE + 4 * HOUR

// The week of 16.12 12:00 to 23.12 12:00; now 18.12 10:00.
const RESET = at('2026-12-23T12:00')
const NOW = at('2026-12-18T10:00')
const week = (points: { t: number; used: number }[], extra: Partial<LimitWindow> = {}): LimitWindow => ({
  kind: 'seven_day',
  used: points[points.length - 1]?.used ?? 0,
  resetsAt: RESET,
  points,
  ...extra,
})
const READ = [
  { t: at('2026-12-16T12:30'), used: 0 },
  { t: at('2026-12-17T03:00'), used: 10 },
  { t: at('2026-12-17T20:00'), used: 30 },
  { t: at('2026-12-18T09:30'), used: 34 },
]
// Working hours: the first day 12:00 to 04:00 is 16, a whole day 19, the last
// day 04:00 to the 12:00 reset 3 (from 9); 133 in the week.
const close = (a: number | undefined, b: number) => expect(Math.round((a ?? NaN) * 100)).toBe(Math.round(b * 100))

describe('the week by day', () => {
  test('days cut at 4 at night, from the window’s start to its reset', () => {
    const days = daySpends(week(READ), NOW, dayStart)
    expect(days.map(d => new Date(d.start + ZONE).toISOString().slice(5, 16))).toEqual([
      '12-16T12:00', '12-17T04:00', '12-18T04:00', '12-19T04:00', '12-20T04:00', '12-21T04:00', '12-22T04:00', '12-23T04:00',
    ])
    expect(days[days.length - 1]!.end).toBe(RESET)
    expect(days.map(d => d.open)).toEqual([false, false, true, false, false, false, false, false])
    expect(days.map(d => d.future === true)).toEqual([false, false, false, true, true, true, true, true])
  })

  test('each day’s spend, the night to 4 counted to the day it began; the days add up to the week', () => {
    const days = daySpends(week(READ), NOW, dayStart)
    // 17.12 04:00 lies between 10 at 03:00 and 30 at 20:00: 10 + 20/17.
    close(days[0]!.spent, 10 + 20 / 17)
    close(days[1]!.spent, 30 + (4 * 8) / 13.5 - (10 + 20 / 17))
    close(days.reduce((n, d) => n + (d.spent ?? 0), 0), 34)
    expect(days.slice(3).every(d => d.spent === undefined)).toBe(true)
  })

  test('a day’s share: what was left at its start over the working hours then left', () => {
    const days = daySpends(week(READ), NOW, dayStart)
    close(days[0]!.share, (100 * 16) / 133)
    close(days[1]!.share, ((100 - days[0]!.spent!) * 19) / 117)
    close(days[2]!.share, ((100 - days[0]!.spent! - days[1]!.spent!) * 19) / 98)
  })

  test('today kept within its share, every day to come gets the same: no block before the reset', () => {
    const days = daySpends(week(READ), NOW, dayStart)
    const today = days[2]!
    for (const d of days.slice(3, 7)) close(d.share, today.share!)
    close(days[7]!.share, (today.share! * 3) / 19)
    // What today may still spend and the days to come take all that is left.
    const ahead = days.slice(3).reduce((n, d) => n + d.share!, 0)
    close(ahead + today.share! - today.spent!, 100 - 34)
  })

  test('today past its share: the days to come share what is left now', () => {
    const over = [...READ, { t: at('2026-12-18T09:50'), used: 50 }]
    const days = daySpends(week(over), NOW, dayStart)
    expect(days[2]!.spent! > days[2]!.share!).toBe(true)
    close(days[3]!.share, (50 * 19) / 79)
  })

  test('a history that began late: the days before it unknown, the day it began counted from its first reading', () => {
    const late = [{ t: at('2026-12-17T10:00'), used: 15 }, { t: at('2026-12-17T20:00'), used: 30 }, { t: at('2026-12-18T09:30'), used: 34 }]
    const days = daySpends(week(late), NOW, dayStart)
    expect(days[0]!.spent).toBeUndefined()
    expect(days[0]!.share).toBeUndefined()
    expect(days[1]!.partial).toBe(true)
    close(days[1]!.spent, 30 + (4 * 8) / 13.5 - 15)
    expect(days[1]!.share).toBeUndefined()
    expect(days[2]!.share).toBeDefined()
  })

  test('a reset key’s return: the first day had 100 and what came back to share', () => {
    // The key took 20 back on 17.12; the history is shifted down by it.
    const keyed = week(READ.map(p => ({ t: p.t, used: p.used - 20 })), { returned: 20 })
    const days = daySpends(keyed, NOW, dayStart)
    close(days[0]!.share, (120 * 16) / 133)
    close(days.reduce((n, d) => n + (d.spent ?? 0), 0), 34)
  })

  test('none outside the window', () => {
    expect(daySpends(week(READ), RESET, dayStart)).toEqual([])
    expect(daySpends(week(READ), RESET - 7 * DAY, dayStart)).toEqual([])
    expect(daySpends(week([]), NOW, dayStart)).toEqual([])
  })

  test('the owner’s day starts at 4 local, that day or the day before', () => {
    const s = workdayStartOf(NOW)
    expect(new Date(s).getHours()).toBe(4)
    expect(s <= NOW && NOW - s < DAY).toBe(true)
  })
})

describe('a day’s bar', () => {
  test('short of the share: the share marked ┊', () => {
    const cells = dayCells(5, 10, 20, 4)
    expect(cells.map(c => c.char).join('')).toBe('█ ┊ ')
    expect(cells.map(c => c.tone)).toEqual(['below', 'none', 'mark', 'none'])
  })

  test('past the share: the part past it in the caution tone', () => {
    const cells = dayCells(15, 10, 20, 4)
    expect(cells.map(c => c.char).join('')).toBe('███ ')
    expect(cells.map(c => c.tone)).toEqual(['below', 'below', 'above', 'none'])
  })

  test('a day to come: only the mark', () => {
    expect(dayCells(0, 12, 24, 4).map(c => c.char).join('')).toBe('  ┊ ')
  })
})
