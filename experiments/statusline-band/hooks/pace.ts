// Pure arithmetic of the /pace pane: no $, so the tests check it directly.

import type { ContextSlice, KeyMark, LimitWindow, Point } from '../types'
import { WORDS } from './words'
import { ledgerSince, spentBetween } from './ledger'
import { afterCounted, atUsualCount, clockHours, countEdges, countedMs, hoursAhead, weightAt } from './offers'
import type { Words } from './words'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

// The limit windows the account reports, by the kind the engine names them.
export const WINDOWS: Readonly<Record<string, { ms: number; label: string }>> = {
  five_hour: { ms: 5 * HOUR, label: '5h' },
  seven_day: { ms: 7 * 24 * HOUR, label: '7d' },
}

// A recent rate is measured over at least this long, from as far back as the
// lookback when the readings allow; otherwise the rate is the window's own average.
const RECENT_MIN = 10 * MINUTE
const RECENT_LOOKBACK = 90 * MINUTE

export type Forecast = {
  kind: string
  label: string
  used: number
  // Share of the window's time gone, 0 to 100.
  elapsed: number
  // Points of the limit used beyond the time gone: positive = spending ahead of pace.
  ahead: number
  resetsAt: number
  // Points per hour, and where that figure comes from.
  ratePerHour?: number
  rateFrom?: 'recent' | 'window' | 'usual'
  // Where a recent rate is measured from.
  rateSince?: number
  // When the limit runs out at this rate, if that comes before the reset.
  runsOutAt?: number
  // Projected use at the reset, when the limit lasts that long.
  atReset?: number
  // Where use at the reset most likely falls, low and high, in the same points
  // as `used` (the week's only, once the past weeks are deep enough: weekRange).
  range?: [number, number]
  // The week's «runs out»: true when even the range's low edge runs out, false
  // when only the forecast does (owner 2895 А: two levels). Absent elsewhere.
  sure?: boolean
  // The week's first day: no forecast until then (Sl-I3: a range 140 points wide
  // held the fact in 36 % of the first day's hours).
  soonAt?: number
  // The week's forecast (weekForecast), not the rate times the time left.
  g1?: true
  // Points a reset key gave back in the window (LimitWindow.returned).
  returned?: number
}

// When each value was first seen: the history's first reading, each rise,
// and the current value at `now` if no reading holds it yet. A reading below
// one before it is stale (see withReading) and skipped.
function firstSightings(w: LimitWindow, now: number): Point[] {
  const seen: Point[] = []
  for (const p of w.points) {
    if (p.used > w.used) continue
    const last = seen[seen.length - 1]
    if (last === undefined || p.used > last.used) seen.push(p)
  }
  if (seen[seen.length - 1]?.used !== w.used) seen.push({ t: now, used: w.used })
  return seen
}

// The weekly window comes in whole percents: one tick inside the last hour
// would read as a point an hour, several times the real rate (23.10: 5 → 6
// after 8.5 hours read as 0.77 an hour, "runs out" with 16 in reserve). So the
// rate runs from first sighting to first sighting, the moments a value changed,
// reaching back past the lookback to the tick before when nothing changed in
// it; and since the last change it is no faster than one point in that time.
function rateOf(w: LimitWindow, now: number): { perMs: number; from: 'recent' | 'window'; since?: number } | undefined {
  // At the usual count, then as use counts now: an offer's edge inside the
  // stretch does not bend the rate (offers.ts).
  const usual = usualCount(w)
  const weight = weightAt(now)
  const seen = firstSightings(usual, now)
  const end = seen[seen.length - 1]!
  const before = seen.filter(p => end.t - p.t >= RECENT_MIN && p.used < end.used)
  const anchor = before.find(p => now - p.t <= RECENT_LOOKBACK) ?? before[before.length - 1]
  if (anchor !== undefined) {
    const perMs = ((end.used - anchor.used) / (end.t - anchor.t)) * weight
    return { perMs: now > end.t ? Math.min(perMs, 1 / (now - end.t)) : perMs, from: 'recent', since: anchor.t }
  }

  const span = WINDOWS[w.kind]?.ms
  if (span === undefined) return undefined
  const sinceStart = now - (w.resetsAt - span)
  if (sinceStart < RECENT_MIN) return undefined
  return { perMs: ((usual.used + returnedOf(usual)) / sinceStart) * weight, from: 'window' }
}

// The window's history at the usual count (offers.ts): itself when no offer
// touches it.
function usualCount(w: LimitWindow): LimitWindow {
  const span = WINDOWS[w.kind]?.ms
  return span === undefined ? w : atUsualCount(w, span)
}

// `usual`: the usual rate in points an hour (usualRate), for the weekly window:
// it stands in for the recent one, which a run of work makes several times too
// fast for a week (27.11: 20.5 points off against 9.5). With it the week runs on
// weekForecast: `past` holds the window before (`prev`) and the weeks kept
// before it, oldest first.
export function forecastOf(w: LimitWindow, now: number, usual?: Usual, past?: { prev?: LimitWindow; weeks?: readonly LimitWindow[] }): Forecast | undefined {
  const spec = WINDOWS[w.kind]
  if (spec === undefined) return undefined
  const left = Math.min(Math.max(w.resetsAt - now, 0), spec.ms)
  const elapsed = (1 - left / spec.ms) * 100
  // After a reset key the even line runs over all the window gave: 100 and
  // what the key returned, the history shifted below 0 by as much.
  const returned = returnedOf(w)
  const base: Forecast = {
    kind: w.kind,
    label: spec.label,
    used: w.used,
    elapsed,
    ahead: w.used + returned - (elapsed * (100 + returned)) / 100,
    resetsAt: w.resetsAt,
  }
  if (returned > 0) base.returned = returned
  if (w.used >= 100) return { ...base, runsOutAt: now }
  if (usual !== undefined) return weekForecast(base, w, now, usual, left, past?.prev, past?.weeks ?? [])

  const rate = rateOf(w, now)
  if (rate === undefined) return base
  const withRate = { ...base, ratePerHour: rate.perMs * HOUR, rateFrom: rate.from, rateSince: rate.since }
  if (rate.perMs <= 0) return { ...withRate, atReset: w.used }

  const runsOutAt = now + clockHours(now, (100 - w.used) / rate.perMs / HOUR) * HOUR
  if (runsOutAt < w.resetsAt) return { ...withRate, runsOutAt }
  return { ...withRate, atReset: Math.min(100, w.used + rate.perMs * hoursAhead(now, w.resetsAt) * HOUR) }
}

// A fall at least this large, in a fresh reading, is a reset key, not a race
// between two sessions' answers (those differ by a fraction of a point).
export const RESET_DROP = 10

// A key pressed on a week little used cannot fall that far (the one-time reset
// of 25.12.2026 came two days into a week counted by half). There a fresh
// reading near zero is the key too, where the week left that figure behind
// longer ago than an answer can be on its way.
const LOW_USED = 2
const LOW_DROP = 2
const LATE_ANSWER = HOUR

function isKey(w: LimitWindow, used: number, now: number): boolean {
  const drop = w.used - used
  if (drop >= RESET_DROP) return true
  if (used > LOW_USED || drop < LOW_DROP) return false
  const passed = w.points[w.points.findLastIndex(p => p.used <= used) + 1]
  return passed !== undefined && now - passed.t >= LATE_ANSWER
}

// How far above the store an answer from before the last key reads: ten
// points, or nearly all the key gave back where that was less.
function oldFigureRise(keys: readonly KeyMark[] | undefined): number {
  const key = lastKeyOf(keys)
  return key === undefined ? RESET_DROP : Math.max(LOW_DROP, Math.min(RESET_DROP, key.from - key.to - 1))
}

// After a key, a fresh answer that far above the store (oldFigureRise) is held for
// this long (owner 2279 В): a response formed before the key, pushed after the
// first answer past it (R-Sl1 observation 2). Ten points in half an hour is
// some 270 dollars of work at the week's K, which the fleet does not spend.
export const KEY_HOLD = 30 * MINUTE

// The key journal keeps its last entries.
export const KEYS_KEEP = 20

// The journal with one entry more, the session's id on it where it is known.
// Past KEYS_KEEP the oldest entries go, but never the last key: the hold runs
// from it, and a burst of held answers would otherwise push it out and end the
// hold early.
function journal(keys: readonly KeyMark[] | undefined, mark: KeyMark, by: string | undefined): KeyMark[] {
  const all = [...(keys ?? []), by === undefined ? mark : { ...mark, by }]
  const key = lastKeyOf(all)
  while (all.length > KEYS_KEEP) all.splice(all.findIndex(k => k !== key), 1)
  return all
}

// The last key the window took; a held answer is not one.
function lastKeyOf(keys: readonly KeyMark[] | undefined): KeyMark | undefined {
  for (let i = (keys?.length ?? 0) - 1; i >= 0; i--) if (!keys![i]!.held) return keys![i]
  return undefined
}

// Points a reset key gave back in the window (see LimitWindow.returned).
export function returnedOf(w: LimitWindow): number {
  return w.returned !== undefined && w.returned > 0 ? w.returned : 0
}

// Adds a reading to a window's history. A different reset time is a new
// window: its history starts over. Within a window use only grows, so a lower
// reading is stale: an idle session's last answer, refreshed on its timer into
// the store every session shares (23.10: 4, 5 and 1 among the 6s of the week).
// `fresh`: the reading came with a response just now (`session.measure`), not
// from what a session kept (`session.start`). A fresh one far below is a reset
// key (owner 1780 А, 03.12): the limit is back to full, the reset time stays.
// The history is shifted down by the fall, so the rates run on through it;
// after it, a kept reading far above is the session's answer from before, and
// for KEY_HOLD a fresh one too (owner 2279 В). Each key and each held answer
// goes into the window's key journal with `by`, the session it came to. On a
// week little used the key is known by a reading near zero (isKey).
export function withReading(saved: LimitWindow | undefined, kind: string, used: number, resetsAt: number, now: number, fresh = false, by?: string): LimitWindow {
  const same = saved !== undefined && Math.abs(saved.resetsAt - resetsAt) < MINUTE
  const returned = same ? returnedOf(saved) : 0
  const keys = same ? saved.keys : undefined
  if (same && used < saved.used) {
    const drop = saved.used - used
    if (!fresh || !isKey(saved, used, now)) return saved
    const points = [...saved.points.map(p => ({ t: p.t, used: p.used - drop })), { t: now, used }].slice(-600)
    return { kind, used, resetsAt, points, returned: returned + drop, keys: journal(keys, { t: now, from: saved.used, to: used }, by) }
  }
  if (same && !fresh && returned > 0 && used - saved.used >= oldFigureRise(keys)) return saved
  if (same && fresh && used - saved.used >= oldFigureRise(keys)) {
    const key = lastKeyOf(keys)
    if (key !== undefined && now - key.t < KEY_HOLD) return { ...saved, keys: journal(keys, { t: now, from: saved.used, to: used, held: true }, by) }
  }
  // A window older than the saved one is stale too: an idle session's answer
  // from before the reset would otherwise wipe the new window's history.
  if (saved !== undefined && resetsAt < saved.resetsAt - MINUTE) return saved
  const points = same ? saved.points : []
  const last = points[points.length - 1]
  const keep = last === undefined || last.used !== used || now - last.t >= 5 * MINUTE
  // A week holds about 280 readings (27.11: 81 in two days): 600 keep it whole,
  // its start included, which the daily budget and the usual rate read.
  const next: LimitWindow = { kind, used, resetsAt, points: keep ? [...points, { t: now, used }].slice(-600) : points }
  const kept = returned > 0 ? { ...next, returned } : next
  return keys !== undefined ? { ...kept, keys } : kept
}

// The window a new reading ends: kept as the one before, for the usual rate and
// last week's figure at the same point. Undefined while the reading's window is
// the saved one, or older (a stale answer of an idle session).
export function endedBy(saved: LimitWindow | undefined, resetsAt: number): LimitWindow | undefined {
  return saved !== undefined && resetsAt - saved.resetsAt >= MINUTE ? saved : undefined
}

// The window before, as the store keeps it, once a session has seen `ended` end.
// Two sessions can both see the reset: the newer window wins, and of the same
// window the copy with more readings (the one the store held over the one a
// session last read).
export function prevOf(saved: LimitWindow | undefined, ended: LimitWindow): LimitWindow {
  if (saved === undefined) return ended
  if (saved.resetsAt - ended.resetsAt >= MINUTE) return saved
  if (Math.abs(saved.resetsAt - ended.resetsAt) < MINUTE && saved.points.length >= ended.points.length) return saved
  return ended
}

// --- Pace now: speed, how long such work lasts, the daily budget -------------
// docs/PACE-SPEED-DESIGN.md. The weekly window comes in whole percents, so the
// speed of a run of work is measured in dollars, which every session's record
// has to the cent, and turned into percents at K dollars a point, measured
// against the window's own ticks.

const DAY = 24 * HOUR

// A run of work ends when nothing is spent across the fleet for this long
// (27.11: runs of 1.3 h at the median, 2.4 h at p90, over four weeks).
export const RUN_GAP = 20 * MINUTE
// A run is measured over at most this long: a long one at its recent speed.
export const RUN_LOOKBACK = 3 * HOUR
// A run younger than this is measured as this long, so that its first turn
// does not read as the speed of an hour.
const RUN_MIN = 15 * MINUTE

// A moment the fleet spent: how much, and over what (from the sample before).
export type Spend = { from: number; t: number; usd: number }

// Each record's rises, every session's together, oldest first. A record holds
// cumulative dollars; a fall means the ledger started over and is no spend.
export function spendsOf(records: readonly { samples: readonly { at: number; usd: number }[] }[]): Spend[] {
  const out: Spend[] = []
  for (const r of records) {
    for (let i = 1; i < r.samples.length; i++) {
      const a = r.samples[i - 1]!
      const b = r.samples[i]!
      if (b.usd > a.usd) out.push({ from: a.at, t: b.at, usd: b.usd - a.usd })
    }
  }
  return out.sort((x, y) => x.t - y.t)
}

// The run going on now: from when, and what the fleet spent in it. None when
// the last spend is more than RUN_GAP ago. Spends are walked back while each
// ends within RUN_GAP of the run's start so far, to RUN_LOOKBACK at most.
export function runOf(spends: readonly Spend[], now: number): { start: number; usd: number } | undefined {
  const last = spends[spends.length - 1]
  if (last === undefined || now - last.t > RUN_GAP) return undefined
  const floor = now - RUN_LOOKBACK
  let start = Math.max(last.from, floor)
  let usd = 0
  for (let i = spends.length - 1; i >= 0; i--) {
    const s = spends[i]!
    if (s.t <= floor || s.t < start - RUN_GAP) break
    // Only the share of a spend that falls inside the lookback counts.
    const share = s.from >= floor ? 1 : (s.t - floor) / Math.max(s.t - s.from, 1)
    usd += s.usd * share
    start = Math.max(Math.min(start, s.from), floor)
  }
  return { start, usd }
}

// Points an hour of the run, at K dollars a point.
export function speedOf(run: { start: number; usd: number }, now: number, k: number): number {
  return run.usd / k / (Math.max(now - run.start, RUN_MIN) / HOUR)
}

// The window's use at `t`: between the sightings around it, linearly; from the
// window's start at 0, unless the history began well after the window did, when
// the first sighting stands for everything before it.
export function usedAt(w: LimitWindow, t: number, now: number): number | undefined {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined) return undefined
  const start = w.resetsAt - span
  // The window starts at 0 less what a reset key returned (the history is shifted).
  const floor = returnedOf(w) > 0 ? -returnedOf(w) : 0
  if (t <= start) return floor
  const seen = firstSightings(w, now)
  const first = seen[0]!
  if (first.t - start > HOUR && t < first.t) return first.used
  let before: Point = { t: start, used: floor }
  for (const p of seen) {
    if (p.t > t) {
      return before.used + ((p.used - before.used) * (t - before.t)) / Math.max(p.t - before.t, 1)
    }
    before = p
  }
  return w.used
}

// K, dollars a point: what the fleet spent between the earliest and the latest
// sighting its records cover, over the points between them. Two points at
// least, so one tick early or late does not halve or double it.
// `whole`: since when the spends are all there. Each session's record keeps its
// last five hours only, while an idle one keeps an older sample: measured from
// that sample, K counted every point since and only part of the dollars
// (30.11: $5.81 a point against $29 by the window's own tick, so the speed read
// five times too fast). A spend across a sighting counts its share inside.
// K is of a point at the usual count (offers.ts): while use counts half, a
// point as read holds twice the dollars.
export function kOf(w: LimitWindow, spends: readonly Spend[], now: number, whole?: number): number | undefined {
  const first = spends[0]?.from
  if (first === undefined) return undefined
  const covered = Math.max(first, whole ?? first)
  const inside = firstSightings(usualCount(w), now).filter(p => p.t >= covered && p.t <= now)
  const a = inside[0]
  const b = inside[inside.length - 1]
  if (a === undefined || b === undefined || usedAt(w, b.t, now)! - usedAt(w, a.t, now)! < 2) return undefined
  const usd = spends.reduce((n, s) => n + s.usd * shareIn(s, a.t, b.t), 0)
  return usd > 0 ? usd / (b.used - a.used) : undefined
}

// The share of a spend that falls in (from, to]; one at a moment counts whole.
function shareIn(s: Spend, from: number, to: number) {
  if (s.t <= s.from) return s.t > from && s.t <= to ? 1 : 0
  return Math.max(0, Math.min(s.t, to) - Math.max(s.from, from)) / (s.t - s.from)
}

// `end`: when the day's budget ends, at midnight or at the reset if sooner.
export type Budget = { start: number; end: number; budget: number; today: number }

// Today's share of what is left: the rest at the start of the day over the
// days then left (a last part-day takes all of it); today's spend against it.
// The day starts at `dayStart` (local midnight, the caller's) or at the
// window's start, whichever is later.
export function budgetOf(w: LimitWindow, now: number, dayStart: number): Budget | undefined {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined) return undefined
  const start = Math.max(dayStart, w.resetsAt - span)
  const at = usedAt(w, start, now)
  if (at === undefined) return undefined
  const daysLeft = Math.max((w.resetsAt - start) / DAY, 1)
  return { start, end: Math.min(dayStart + DAY, w.resetsAt), budget: (100 - at) / daysLeft, today: Math.max(0, w.used - at) }
}

// The usual rate, points an hour over the last 72 hours, reaching into the
// window before while this one is younger (27.11: the best of seven tried for
// the end of the week, 9.5 points off on average). Where the readings do not
// reach that far back (the mod installed mid-window, no window before), this
// window's average, once 6 hours are known: `from` says which. In points as use
// counts now: measured at the usual count (offers.ts), an offer's edge in the
// 72 hours does not slow or speed it.
export const USUAL_SPAN = 72 * HOUR
export type Usual = { perHour: number; from: 'usual' | 'window' }

// Whether a window's readings tell its use at `t`: from its start, or from a
// first reading within the hour after it, else from that reading on.
function knownAt(w: LimitWindow, t: number, now: number) {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined) return false
  const start = w.resetsAt - span
  const first = firstSightings(w, now)[0]!
  return first.t - start <= HOUR || first.t <= t
}

export function usualRate(read: LimitWindow, before: LimitWindow | undefined, now: number): Usual | undefined {
  const span = WINDOWS[read.kind]?.ms
  if (span === undefined) return undefined
  const w = usualCount(read)
  const prev = before === undefined ? undefined : usualCount(before)
  const weight = weightAt(now)
  const start = w.resetsAt - span
  const from = now - USUAL_SPAN
  const hours = USUAL_SPAN / HOUR
  if (from >= start && knownAt(w, from, now)) return { perHour: ((w.used - usedAt(w, from, now)!) / hours) * weight, from: 'usual' }
  // Spent in this window: its use and what a reset key gave back.
  const spent = w.used + returnedOf(w)
  if (from < start && knownAt(w, start, now) && prev !== undefined && Math.abs(prev.resetsAt - start) < HOUR && knownAt(prev, from, now)) {
    return { perHour: ((spent + prev.used - usedAt(prev, from, now)!) / hours) * weight, from: 'usual' }
  }
  const own = now - start
  return own >= 6 * HOUR ? { perHour: (spent / (own / HOUR)) * weight, from: 'window' } : undefined
}

// --- The week's forecast: Sl-I3, owner 2895 А --------------------------------
// docs/research/2026-12-15_week-forecast-method_SYNTHESIS.md. On weeks it was
// not fitted on, the 72-hour forecast was 41 points off and its «± 11/8/6» held
// the fact in 8–53 % of hours. Now: the forecast is the 72-hour one and last
// week's shape in equal parts (G1); the range comes from how such forecasts
// missed before, at every past hour with the same time left (rolling origins,
// the 5th to 95th percentile: 70–99 % held); «runs out» has two levels.

// Past windows the store keeps besides the current one (BL-27): the range reads
// them, and they keep the weeks for checking the forecast later.
export const WEEKS_KEEP = 8
// No forecast in a week's first day.
export const FIRST_DAY = 24 * HOUR
// Last week's shape counts once it had spent this much by the same point.
const SHAPE_MIN = 5
// A range needs at least this many past origins, and reads these percentiles.
export const RANGE_MIN = 24
// …and at least this many whole weeks before the current one: with one, as the
// store kept until 0.24, the range held the fact in 28–68 % of hours (Sl-I3).
export const RANGE_WEEKS = 2
const RANGE_LO = 0.05
const RANGE_HI = 0.95

// The weeks kept, oldest first, with `add` put in: one copy a window, the one
// with more readings, the last WEEKS_KEEP.
export function weeksWith(saved: readonly LimitWindow[] | undefined, add: readonly (LimitWindow | undefined)[]): LimitWindow[] {
  const all = [...(Array.isArray(saved) ? saved : [])]
  for (const w of add) {
    if (w === undefined) continue
    const i = all.findIndex(p => p.kind === w.kind && Math.abs(p.resetsAt - w.resetsAt) < MINUTE)
    if (i < 0) all.push(w)
    else if (w.points.length > all[i]!.points.length) all[i] = w
  }
  return all.sort((a, b) => a.resetsAt - b.resetsAt).slice(-WEEKS_KEEP)
}

// Points spent at the start of each hour, the windows back to back: each one's
// use and what a key gave back, on top of all spent in the windows before it.
// The chain runs back from `w` while each window ends where the next starts and
// its readings reach its start. Index 0 is the chain's start. All at the usual
// count (offers.ts), or each edge of an offer would read as a miss.
function spentHours(w: LimitWindow, earlier: readonly LimitWindow[], now: number): { spent: number[]; weeks: number } | undefined {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined || !startKnown(w, now)) return undefined
  const chain = [usualCount(w)]
  const kept = earlier.filter(p => p.kind === w.kind && p.resetsAt < w.resetsAt - MINUTE).sort((a, b) => b.resetsAt - a.resetsAt)
  for (const p of kept) {
    if (Math.abs(p.resetsAt - (chain[0]!.resetsAt - span)) >= HOUR || !startKnown(p, now)) break
    chain.unshift(usualCount(p))
  }
  const out: number[] = []
  let i = 0
  let base = 0
  for (let t = chain[0]!.resetsAt - span; t < now; t += HOUR) {
    while (i < chain.length - 1 && t >= chain[i]!.resetsAt) {
      base += chain[i]!.used + returnedOf(chain[i]!)
      i++
    }
    const c = chain[i]!
    out.push(base + (usedAt(c, t, now) ?? 0) + returnedOf(c))
  }
  return { spent: out, weeks: chain.length - 1 }
}

// Whether a window's use is known from its start: its readings reach it, or its
// first reading came later with next to nothing spent (nobody worked at the
// reset). Not a mod installed in mid-week, whose first reading holds the days before.
function startKnown(w: LimitWindow, now: number) {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined) return false
  if (knownAt(w, w.resetsAt - span, now)) return true
  const first = firstSightings(w, now)[0]!
  return first.used + returnedOf(w) <= 2
}

// How forecasts at the usual rate missed before: at every past hour j with 72
// hours behind it and `hours` after it known, the spend that came over the spend
// the 72-hour rate foretold. Strictly the past: an origin counts once its
// `hours` are over.
function missesOf(spent: readonly number[], hours: number): number[] {
  const out: number[] = []
  const back = USUAL_SPAN / HOUR
  for (let j = back; j + hours < spent.length; j++) {
    const before = spent[j]! - spent[j - back]!
    if (before > 0) out.push((spent[j + hours]! - spent[j]!) / ((before / back) * hours))
  }
  return out
}

function quantile(sorted: readonly number[], p: number) {
  const i = p * (sorted.length - 1)
  const lo = Math.floor(i)
  return sorted[lo]! + (sorted[Math.min(lo + 1, sorted.length - 1)]! - sorted[lo]!) * (i - lo)
}

// One computation an hour: the chain and its misses change with the hour and
// with a window's readings.
let rangeCache: { key: string; misses: number[] | undefined } | undefined

// The range of spend at the reset, low and high, in points spent (a key's
// return included): the 72-hour increment scaled by the 5th and 95th percentile
// of past misses with the same hours left. Undefined while too few are known.
export function weekRange(w: LimitWindow, earlier: readonly LimitWindow[], now: number, perHour: number): [number, number] | undefined {
  const hours = Math.max(1, Math.round((w.resetsAt - now) / HOUR))
  const key = [Math.floor(now / HOUR), hours, w.resetsAt, w.points.length, w.used, ...earlier.map(p => `${p.resetsAt}:${p.points.length}`)].join('|')
  if (rangeCache?.key !== key) {
    const chain = spentHours(w, earlier, now)
    rangeCache = { key, misses: chain === undefined || chain.weeks < RANGE_WEEKS ? undefined : missesOf(chain.spent, hours).sort((a, b) => a - b) }
  }
  const misses = rangeCache.misses
  if (misses === undefined || misses.length < RANGE_MIN) return undefined
  const spent = w.used + returnedOf(w)
  const inc = perHour * hoursAhead(now, w.resetsAt)
  return [spent + inc * quantile(misses, RANGE_LO), spent + inc * quantile(misses, RANGE_HI)]
}

// Last week's shape: spent now times last week's total over what it had spent
// by the same point of its window. None without that week, or before it had
// spent SHAPE_MIN by then (the ratio would run wild). The ratio is taken at the
// usual count, and last week's hours still to come weigh as this week's will
// (offers.ts).
function shapeOf(w: LimitWindow, prev: LimitWindow | undefined, now: number): number | undefined {
  const span = WINDOWS[w.kind]?.ms
  if (prev === undefined || span === undefined || Math.abs(prev.resetsAt - (w.resetsAt - span)) >= HOUR) return undefined
  const at = now - span
  if (!knownAt(prev, at, now) && !startKnown(prev, now)) return undefined
  const then = usedAt(prev, at, now)! + returnedOf(prev)
  if (then < SHAPE_MIN) return undefined
  const usual = usualCount(w)
  const last = usualCount(prev)
  const ratio = (usual.used + returnedOf(usual)) / (usedAt(last, at, now)! + returnedOf(last))
  const edges = countEdges(now, w.resetsAt)
  let ahead = 0
  for (let i = 1; i < edges.length; i++) {
    const from = usedAt(last, edges[i - 1]! - span, now)!
    const to = i === edges.length - 1 ? last.used : usedAt(last, edges[i]! - span, now)!
    ahead += (to - from) * weightAt(edges[i - 1]!)
  }
  return w.used + returnedOf(w) + ratio * ahead
}

function weekForecast(base: Forecast, w: LimitWindow, now: number, usual: Usual, left: number, prev: LimitWindow | undefined, weeks: readonly LimitWindow[]): Forecast {
  const span = WINDOWS[w.kind]!.ms
  const withRate: Forecast = { ...base, ratePerHour: usual.perHour, rateFrom: usual.from, g1: true }
  const start = w.resetsAt - span
  if (now - start < FIRST_DAY) return { ...withRate, soonAt: start + FIRST_DAY }
  const returned = returnedOf(w)
  const spent = w.used + returned
  const limit = 100 + returned
  const byRate = spent + usual.perHour * hoursAhead(now, w.resetsAt)
  const byShape = shapeOf(w, prev, now)
  const g1 = byShape === undefined ? byRate : (byRate + byShape) / 2
  const earlier = weeksWith(weeks, [prev])
  const spentRange = weekRange(w, earlier, now, usual.perHour)
  const out: Forecast = spentRange === undefined ? withRate : { ...withRate, range: [spentRange[0] - returned, spentRange[1] - returned] }
  const sure = spentRange !== undefined && spentRange[0] >= limit
  if (g1 < limit && !sure) return { ...out, atReset: g1 - returned }
  // Runs out: when, at the pace the forecast (or the range's low edge) implies.
  const top = Math.max(g1, sure ? spentRange[0] : 0)
  const perMs = left > 0 ? (top - spent) / countedMs(now, w.resetsAt) : 0
  const runsOutAt = perMs > 0 ? Math.min(afterCounted(now, (limit - spent) / perMs), w.resetsAt) : w.resetsAt
  return { ...out, runsOutAt, sure }
}

export type PaceNow = {
  // Points an hour of the run going on, and the allowance: what is left over
  // the hours left.
  speed: number
  allowance: number
  // Hours of such work until: today's budget is spent (the line's figure);
  // the even line is crossed; the week stops lasting at the usual rate after
  // it; the limit. 0: already; absent: not at this speed, or not before the
  // day or the window ends.
  toBudget?: number
  toEven?: number
  toWeek?: number
  toLimit?: number
  // Such work, nonstop, keeps within today's budget to the day's end; within
  // the limit to the reset (30.11: "15 h more" with 13.5 h of the day left).
  lastsDay?: boolean
  lastsReset?: boolean
}

// The rate that lasts to the reset, in points an hour as use counts now: what is
// left over the hours left, each weighed by how it will count (offers.ts).
export function allowanceOf(f: Forecast, now: number): number {
  return Math.max(0, 100 - f.used) / Math.max(hoursAhead(now, f.resetsAt), 1 / 60)
}

export function paceNow(f: Forecast, speed: number, budget: Budget | undefined, usual: number | undefined, now: number): PaceNow {
  const spanH = (WINDOWS[f.kind]?.ms ?? DAY) / HOUR
  const leftH = Math.max((f.resetsAt - now) / HOUR, 0)
  const rest = Math.max(100 - f.used, 0)
  // Hours of such work to the reset, in points as they count now.
  const workH = hoursAhead(now, f.resetsAt)
  const out: PaceNow = { speed, allowance: leftH > 0 ? rest / workH : 0 }
  if (speed <= 0) return out
  const toLimit = rest / speed
  if (toLimit < workH) out.toLimit = clockHours(now, toLimit)
  else out.lastsReset = true
  if (budget !== undefined) {
    const toBudget = clockHours(now, Math.max(0, (budget.budget - budget.today) / speed))
    if (toBudget < Math.max(0, (budget.end - now) / HOUR)) out.toBudget = toBudget
    else out.lastsDay = true
  }
  const lineRate = (100 + (f.returned ?? 0)) / spanH
  if (f.ahead >= 0) out.toEven = 0
  else if (speed > lineRate && -f.ahead / (speed - lineRate) < leftH) out.toEven = -f.ahead / (speed - lineRate)
  if (usual !== undefined && speed > usual && !out.lastsReset) out.toWeek = clockHours(now, Math.max(0, (rest - usual * workH) / (speed - usual)))
  return out
}

// Everything /pace, the band and the line say about pace now, for one window.
export type PaceView = {
  forecast: Forecast
  usual?: number
  budget?: Budget
  // The run going on: since when, its speed, and how long such work lasts.
  run?: { start: number; speed: number; pace: PaceNow }
  // The run's dollars an hour, while no K is known to turn them into points.
  runUsd?: { start: number; perHour: number }
  // Points used now less last week's at the same point of its window.
  vsLastWeek?: { diff: number; then: number }
}

export function paceViewOf(
  w: LimitWindow,
  prev: LimitWindow | undefined,
  spends: readonly Spend[],
  // Dollars a point at the usual count (kOf).
  k: number | undefined,
  now: number,
  dayStart: number,
  // The extended mode's hours, [hour start, dollars]: where they reach 72 hours
  // back, the usual rate is theirs, in dollars to the cent.
  ledger?: readonly [number, number][],
  // The weeks kept before `prev` (WEEKS_KEEP): the forecast's range reads them.
  weeks?: readonly LimitWindow[],
): PaceView | undefined {
  const since = ledger === undefined ? undefined : ledgerSince(ledger)
  const usual: Usual | undefined =
    ledger !== undefined && since !== undefined && since <= now - USUAL_SPAN && k !== undefined && k > 0
      ? { perHour: (spentBetween(ledger, now - USUAL_SPAN, now) / k / (USUAL_SPAN / HOUR)) * weightAt(now), from: 'usual' }
      : usualRate(w, prev, now)
  const forecast = forecastOf(w, now, usual, { prev, weeks })
  if (forecast === undefined) return undefined
  const view: PaceView = { forecast }
  if (usual !== undefined) view.usual = usual.perHour
  const budget = budgetOf(w, now, dayStart)
  if (budget !== undefined) view.budget = budget
  const run = runOf(spends, now)
  if (run !== undefined && run.usd > 0) {
    if (k !== undefined && k > 0) {
      const speed = speedOf(run, now, k / weightAt(now))
      view.run = { start: run.start, speed, pace: paceNow(forecast, speed, budget, usual?.perHour, now) }
    } else {
      view.runUsd = { start: run.start, perHour: run.usd / (Math.max(now - run.start, RUN_MIN) / HOUR) }
    }
  }
  const span = WINDOWS[w.kind]?.ms
  if (prev !== undefined && span !== undefined && Math.abs(prev.resetsAt - (w.resetsAt - span)) < HOUR) {
    const at = usedAt(prev, now - span, now)
    const then = at === undefined ? undefined : at + returnedOf(prev)
    if (then !== undefined) view.vsLastWeek = { diff: w.used + returnedOf(w) - then, then }
  }
  return view
}

// --- Charts: one row of block characters each --------------------------------

const BLOCKS = '▁▂▃▄▅▆▇█'

// 'mark': the day's share in the week by day, where the spend stops short of it.
export type ChartCell = { char: string; tone: 'above' | 'below' | 'none' | 'mark' }

function blockOf(share: number) {
  return BLOCKS[Math.min(BLOCKS.length - 1, Math.max(0, Math.round(share * (BLOCKS.length - 1))))]!
}

// The window so far, `cells` columns over its whole length: each column the use
// at its end, against 100; above the even line or not. Columns yet to come are
// blank.
export function weekChart(w: LimitWindow, now: number, cells: number): ChartCell[] {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined || cells <= 0) return []
  const start = w.resetsAt - span
  const returned = returnedOf(w)
  const out: ChartCell[] = []
  for (let i = 1; i <= cells; i++) {
    const end = start + (span * i) / cells
    if (end - span / cells >= now) {
      out.push({ char: ' ', tone: 'none' })
      continue
    }
    // Spent so far against all the window gave, a reset key's return included.
    const used = (usedAt(w, Math.min(end, now), now) ?? 0) + returned
    out.push({ char: blockOf(used / (100 + returned)), tone: used > ((100 + returned) * i) / cells ? 'above' : 'below' })
  }
  return out
}

// The last `hours` hours by the hour: points spent in each, scaled to the
// busiest (at least twice the allowance, so a quiet day stays low); above the
// allowance or not. From the window's readings, whole points: an hour shows
// its share of the points that rose around it.
// `ledger` and `k`: the extended mode's hours, in points to the cent.
export function hourChart(w: LimitWindow, now: number, hours: number, allowance: number, ledger?: readonly [number, number][], k?: number): { cells: ChartCell[]; top: number } {
  const per: number[] = []
  for (let i = hours; i >= 1; i--) {
    const from = now - i * HOUR
    const to = now - (i - 1) * HOUR
    if (ledger !== undefined && k !== undefined && k > 0 && (ledgerSince(ledger) ?? Infinity) <= from) {
      per.push((spentBetween(ledger, from, to) / k) * (countedMs(from, to) / HOUR))
      continue
    }
    const a = usedAt(w, from, now) ?? 0
    const b = usedAt(w, to, now) ?? 0
    per.push(Math.max(0, b - a))
  }
  const top = Math.max(allowance * 2, ...per)
  const cells = per.map((v): ChartCell => (v <= 0 ? { char: ' ', tone: 'none' } : { char: blockOf(v / top), tone: v > allowance ? 'above' : 'below' }))
  return { cells, top }
}

// --- The week by day ----------------------------------------------------------
// Owner 18.12: the limit's spend day by day between two weekly resets, a day
// in the owner's time zone running from 9 in the morning to 4 at night; and a
// mark of the share left for each day that, kept every day, lasts to the reset
// with no block. A day ends at DAY_HOUR local: the night's work, to 4 o'clock,
// counts to the day it began, and the hours from 4 to 9 belong to the day that
// starts at 4, so no spend falls between two days.
//
// A day's share is its working hours (WORK_FROM to DAY_HOUR) out of the
// working hours left to the reset, of what is left of the limit: the hours of
// sleep take none, a day cut by the reset takes only its own hours.

export const DAY_HOUR = 4
export const WORK_FROM = 9

// The start of the owner's day that `t` falls in: DAY_HOUR local, that day or
// the one before.
export function workdayStartOf(t: number, hour = DAY_HOUR): number {
  const d = new Date(t)
  d.setHours(hour, 0, 0, 0)
  if (d.getTime() > t) d.setDate(d.getDate() - 1)
  return d.getTime()
}

// One day of a window, from `start` to `end`, both inside the window.
// `spent`: points of the limit spent in it, undefined for a day to come or one
// the history does not reach; `partial`: the history began inside the day, so
// `spent` counts only from its first reading. `share`: the points the day may
// spend to last to the reset at an even rate — for a day gone and today, what
// was left at its start over the working hours then left; for a day to come,
// what is left now, today's share kept, over the days to come. `open`: today.
export type DaySpend = { start: number; end: number; open: boolean; spent?: number; partial?: boolean; share?: number; future?: boolean }

// Working hours between `from` and `to`: those from WORK_FROM to the next
// DAY_HOUR of each day they cross.
export function workHours(from: number, to: number, dayStartOf: (t: number) => number): number {
  let ms = 0
  let day = dayStartOf(from)
  while (day < to) {
    const next = dayStartOf(day + DAY + 2 * HOUR)
    const workFrom = day + (WORK_FROM - DAY_HOUR) * HOUR
    ms += Math.max(0, Math.min(next, to) - Math.max(workFrom, from))
    day = next
  }
  return ms
}

// The window cut at each day's start, from its start to its reset.
// A reset key's return shifts the whole history down, so a day's difference
// stays its spend and what is left is 100 less use. `dayStartOf`: the caller's
// day (workdayStartOf; a test passes its own, free of the machine's zone).
export function daySpends(w: LimitWindow, now: number, dayStartOf: (t: number) => number = workdayStartOf): DaySpend[] {
  const span = WINDOWS[w.kind]?.ms
  if (span === undefined || w.points.length === 0) return []
  const start = w.resetsAt - span
  if (now <= start || now >= w.resetsAt) return []
  const first = firstSightings(w, now)[0]
  // The history began well after the window did: before it nothing is known.
  const blind = first !== undefined && first.t - start > HOUR ? first : undefined
  const days: DaySpend[] = []
  for (let from = start; from < w.resetsAt; ) {
    // The next day's start, found from a moment past it, so a clock change of
    // an hour cannot make a day repeat.
    const end = Math.min(dayStartOf(dayStartOf(from) + DAY + 2 * HOUR), w.resetsAt)
    days.push({ start: from, end, open: from <= now && now < end })
    from = end
  }
  for (const day of days) {
    if (day.start > now) {
      day.future = true
      continue
    }
    const to = Math.min(day.end, now)
    const b = usedAt(w, to, now)
    if (blind === undefined || day.start >= blind.t) {
      const a = usedAt(w, day.start, now)
      if (a !== undefined && b !== undefined) day.spent = Math.max(0, b - a)
    } else if (to > blind.t && b !== undefined) {
      day.spent = Math.max(0, b - blind.used)
      day.partial = true
    }
    // What was left at the day's start, over the working hours then left.
    const left = blind !== undefined && day.start < blind.t ? undefined : usedAt(w, day.start, now)
    const hours = workHours(day.start, w.resetsAt, dayStartOf)
    if (left !== undefined && hours > 0) day.share = (Math.max(0, 100 - left) * workHours(day.start, day.end, dayStartOf)) / hours
  }
  // The days to come: what is left now, less what today may still spend.
  const today = days.find(d => d.open)
  const todayRest = today?.share !== undefined && today.spent !== undefined ? Math.max(0, today.share - today.spent) : 0
  const after = today?.end ?? now
  const hoursAfter = workHours(after, w.resetsAt, dayStartOf)
  const leftAfter = Math.max(0, 100 - w.used - todayRest)
  for (const day of days) {
    if (day.future && hoursAfter > 0) day.share = (leftAfter * workHours(day.start, day.end, dayStartOf)) / hoursAfter
  }
  return days
}

// A bar `cells` wide at `top`: the day's spend in eighths, the part past its
// share as 'above'; where the spend stops short of the share, the share's
// place marked by a thin line ('mark').
const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉']

export function dayCells(spent: number, share: number | undefined, top: number, cells: number): ChartCell[] {
  const out: ChartCell[] = []
  if (top <= 0 || cells <= 0) return out
  const step = top / cells
  const markAt = share === undefined || share <= 0 ? -1 : Math.min(cells - 1, Math.floor(share / step))
  for (let i = 0; i < cells; i++) {
    const from = i * step
    const fill = Math.max(0, Math.min(1, (spent - from) / step))
    const eighths = Math.round(fill * 8)
    const over = share !== undefined && from + step / 2 > share
    if (eighths >= 8) out.push({ char: '█', tone: over ? 'above' : 'below' })
    else if (eighths > 0) out.push({ char: EIGHTHS[eighths]!, tone: over ? 'above' : 'below' })
    else out.push(i === markAt ? { char: '┊', tone: 'mark' } : { char: ' ', tone: 'none' })
  }
  return out
}

// --- Formatting -------------------------------------------------------------

// Russian writes a decimal comma here too (owner 2162 А): 1,2M, 45,3k.
export function fmtTokens(n: number, w: Pick<Words, 'decimal'> = WORDS.en) {
  const s =
    n >= 1_000_000
      ? `${+(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
      : n >= 1_000
        ? `${+(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`
        : `${n}`
  return s.replace('.', w.decimal)
}

// Russian writes a decimal comma.
export function fmtPct(n: number, w: Pick<Words, 'decimal'> = WORDS.en) {
  const r = Math.round(n * 10) / 10
  return (Number.isInteger(r) || Math.abs(r) >= 10 ? `${Math.round(r)}` : r.toFixed(1)).replace('.', w.decimal)
}

// Dollars as the pane writes them: the language's decimal mark, the sign where
// the language puts it (owner 1732 А).
export function fmtMoney(usd: number, digits: number, w: Pick<Words, 'decimal' | 'money'> = WORDS.en) {
  return w.money(usd.toFixed(digits).replace('.', w.decimal))
}

// Points an hour: two decimals under one, one under ten, whole above.
export function fmtRate(n: number, w: Pick<Words, 'decimal'> = WORDS.en) {
  const digits = n < 1 ? 2 : n < 10 ? 1 : 0
  return `${+n.toFixed(digits)}`.replace('.', w.decimal)
}

// Minutes only under two hours; longer spans round to the hour.
export function fmtSpan(ms: number, w: Pick<Words, 'd' | 'h' | 'm'> = WORDS.en) {
  const m = Math.max(0, Math.round(ms / MINUTE))
  if (m < 120) return m >= 60 ? `1${w.h}${m > 60 ? ` ${m - 60}${w.m}` : ''}` : `${m}${w.m}`
  const hours = Math.round(m / 60)
  const d = Math.floor(hours / 24)
  const h = hours % 24
  if (d === 0) return `${h}${w.h}`
  return h === 0 ? `${d}${w.d}` : `${d}${w.d} ${h}${w.h}`
}

// Local clock time; with the weekday once it is not today.
export function fmtClock(at: number, now: number, w: Pick<Words, 'days'> = WORDS.en) {
  const a = new Date(at)
  const hm = `${String(a.getHours()).padStart(2, '0')}:${String(a.getMinutes()).padStart(2, '0')}`
  return new Date(now).toDateString() === a.toDateString() ? hm : `${w.days[a.getDay()]} ${hm}`
}

// --- The limit bar ----------------------------------------------------------

// Two palettes per window, chosen by the fact, not the forecast: a window
// spent slower than its time is in reserve, one spent faster is short. A
// forecast that runs out while the window is still in reserve is a caution
// (amber), not a shortage: red stays for limits already spent beyond their time.
export type Mood = 'spare' | 'short'

type Rgb = readonly [number, number, number]

// `reserve`: between the fill and the time mark, the reserve itself.
export type Palette = { ramp: readonly Rgb[]; word: string; reserve: string }

// Each window has its own hues, so the two bars tell apart without reading
// their labels: the 5-hour one green to cyan in reserve and amber to orange
// when short, the weekly one blue to violet and pink.
const PALETTES: Readonly<Record<string, Readonly<Record<Mood, Palette>>>> = {
  five_hour: {
    spare: { ramp: [[16, 185, 129], [20, 184, 166], [34, 211, 238]], word: 'rgb(52,211,153)', reserve: 'rgb(31,82,72)' },
    short: { ramp: [[245, 158, 11], [249, 115, 22]], word: 'rgb(251,146,60)', reserve: 'rgb(31,82,72)' },
  },
  seven_day: {
    spare: { ramp: [[56, 189, 248], [129, 140, 248], [167, 139, 250]], word: 'rgb(129,140,248)', reserve: 'rgb(42,46,92)' },
    short: { ramp: [[244, 114, 182], [236, 72, 153]], word: 'rgb(244,114,182)', reserve: 'rgb(42,46,92)' },
  },
}

export const PACE_COLORS = {
  caution: 'rgb(227,179,65)',
  out: 'rgb(248,113,113)',
  // Used beyond the share of time gone, in either window.
  over: 'rgb(239,68,68)',
  track: 'rgb(58,63,75)',
  mark: 'rgb(201,209,217)',
} as const

export function moodOf(f: Forecast): Mood {
  return f.ahead >= 1 ? 'short' : 'spare'
}

export function paletteOf(f: Forecast): Palette {
  return (PALETTES[f.kind] ?? PALETTES.five_hour!)[moodOf(f)]
}

function ramp(stops: readonly Rgb[], t: number) {
  const x = Math.min(Math.max(t, 0), 1) * (stops.length - 1)
  const i = Math.min(Math.floor(x), stops.length - 2)
  const a = stops[i]!
  const b = stops[i + 1]!
  const c = a.map((v, k) => Math.round(v + (b[k]! - v) * (x - i)))
  return `rgb(${c.join(',')})`
}

export type Cell = { char: string; color: string }

// A thin rule with a ┃ at the share of time gone: the fill in the window's
// ramp, then (in reserve) the reserve up to the mark, then the bare track.
export function limitBar(f: Forecast, width: number): Cell[] {
  const mood = moodOf(f)
  const palette = paletteOf(f)
  const filled = Math.round((Math.min(Math.max(f.used, 0), 100) / 100) * width)
  const mark = Math.min(width - 1, Math.round((f.elapsed / 100) * width))
  return Array.from({ length: width }, (_, i) => {
    if (i === mark) return { char: '┃', color: PACE_COLORS.mark }
    if (i < filled) return { char: '━', color: mood === 'short' && i > mark ? PACE_COLORS.over : ramp(palette.ramp, i / Math.max(1, width - 1)) }
    return { char: '━', color: mood === 'spare' && i < mark ? palette.reserve : PACE_COLORS.track }
  })
}

// --- The context bar --------------------------------------------------------

export type Segment = { color?: string; dim: boolean; cells: number; char: string }

// Splits `width` cells among the breakdown's rows by their share of the window:
// each used row gets at least one cell, the free space takes what is left.
export function layoutBar(slices: readonly ContextSlice[], max: number, width: number): Segment[] {
  if (max <= 0 || width <= 0) return []
  const used = slices.filter(s => s.kind === 'used' && s.tokens > 0)
  const buffer = slices.filter(s => s.kind === 'buffer').reduce((n, s) => n + s.tokens, 0)
  const segs: Segment[] = used.map(s => ({ color: s.color, dim: false, cells: Math.max(1, Math.round((s.tokens / max) * width)), char: '█' }))
  const bufferCells = buffer > 0 ? Math.max(1, Math.round((buffer / max) * width)) : 0
  let taken = segs.reduce((n, s) => n + s.cells, 0) + bufferCells
  // Over the width (many one-cell minimums): take the excess from the largest rows.
  while (taken > width) {
    const big = segs.reduce((a, s) => (s.cells > a.cells ? s : a), segs[0] ?? { cells: 0 } as Segment)
    if (big.cells <= 1) break
    big.cells -= 1
    taken -= 1
  }
  // Still over (more rows than cells): the smallest one-cell rows give way.
  while (taken > width && segs.length > 0) {
    let i = 0
    for (let j = 1; j < segs.length; j++) if (segs[j]!.cells < segs[i]!.cells) i = j
    taken -= segs[i]!.cells
    segs.splice(i, 1)
  }
  const free = Math.max(0, width - taken)
  if (free > 0) segs.push({ dim: true, cells: free, char: '█' })
  if (bufferCells > 0) segs.push({ dim: true, cells: bufferCells, char: '░' })
  return segs
}
