// The times Anthropic counts use differently, and the arithmetic to see
// through them. While an offer runs, a point of the limit holds more work, so
// readings from both sides of its edge do not compare: a rate over the last 72
// hours reads twice too fast after its start and, worse, twice too slow after
// its end, when «it will last» would be wrong (BL-39).
//
// The way through: the history is turned into points at the usual count
// (atUsualCount), rates and shapes are taken there, and the hours to come are
// weighed by how each will count (countedMs). With no offer near, every
// function here gives its input back.

import type { LimitWindow, Point } from '../types'

// `weight`: the share of its use that counts, from `from` up to `to`.
export type Offer = { from: number; to: number; weight: number }

// The year-end offer: use counts half towards the five-hour and weekly limits,
// 21.12.2026 11:00 PT to 03.01.2027 16:00 PT, on every plan with those limits
// (support.claude.com, article 19096155, read 22.12). Checked on the owner's
// week: $25-29 a point before the start, $49-52 after. Anthropic may end it
// early: then `to` changes here.
export const OFFERS: readonly Offer[] = [{ from: Date.parse('2026-12-21T19:00:00Z'), to: Date.parse('2027-01-04T00:00:00Z'), weight: 0.5 }]

export function weightAt(t: number): number {
  return OFFERS.find(o => t >= o.from && t < o.to)?.weight ?? 1
}

// The time from `a` to `b`, each stretch weighed by how use counts in it.
export function countedMs(a: number, b: number): number {
  if (b <= a) return 0
  return OFFERS.reduce((ms, o) => ms - Math.max(0, Math.min(b, o.to) - Math.max(a, o.from)) * (1 - o.weight), b - a)
}

// The moments between `a` and `b` where the count changes, with both ends.
export function countEdges(a: number, b: number): number[] {
  const inside = OFFERS.flatMap(o => [o.from, o.to]).filter(t => t > a && t < b)
  return [a, ...inside.sort((x, y) => x - y), b]
}

// The moment by which `ms` of counted time has gone by from `a`: countedMs
// read backwards.
export function afterCounted(a: number, ms: number): number {
  let t = a
  let rest = ms
  for (const edge of countEdges(a, Infinity).slice(1)) {
    const here = (edge - t) * weightAt(t)
    if (rest <= here) break
    rest -= here
    t = edge
  }
  return t + rest / weightAt(t)
}

// The time from `now` to `end` in hours of use as it counts now: a rate in
// today's points times these is what it comes to by `end`.
export function hoursAhead(now: number, end: number): number {
  return countedMs(now, end) / weightAt(now) / 3_600_000
}

// `hours` of use as it counts now, in hours of the clock.
export function clockHours(now: number, hours: number): number {
  return (afterCounted(now, hours * 3_600_000 * weightAt(now)) - now) / 3_600_000
}

// The window as its readings would stand at the usual count: each rise over
// the share of its time that counted. Only its differences mean anything, for
// rates and shapes; the limit's own 100 stays with the window as read. Stale
// readings (below one before, or above the window's use) are dropped, as every
// reader of the history drops them. `spanMs`: the window's length.
export function atUsualCount(w: LimitWindow, spanMs: number): LimitWindow {
  const start = w.resetsAt - spanMs
  if (countedMs(start, w.resetsAt) === spanMs) return w
  let last: Point = { t: start, used: w.returned !== undefined && w.returned > 0 ? -w.returned : 0 }
  let used = last.used
  const points: Point[] = []
  for (const p of w.points) {
    if (p.used > w.used || (points.length > 0 && p.used <= last.used)) continue
    const ms = p.t - last.t
    used += (p.used - last.used) * (ms > 0 ? ms / countedMs(last.t, p.t) : 1 / weightAt(p.t))
    points.push({ t: p.t, used })
    last = p
  }
  // The window's use, where no reading holds it yet: counted as at the last one.
  if (last.used < w.used) used += (w.used - last.used) / weightAt(last.t)
  return { ...w, used, points }
}
