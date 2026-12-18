// Other subscriptions in /pace (owner 18.12, «3204 А»): the limits of the
// owner's other LLM subscriptions — Codex for ChatGPT, Antigravity for Gemini —
// read from a file another tool writes (the option `limitsFile`; in the owner's
// fleet the hub's collector, ~/.claude/shared/ops/llm-limits.json). Pure: no $,
// so the tests check it directly. With no file named, /pace shows no block.
//
// The file: { updated, windows: [{ key, provider, plan, kind, used, resetsAt,
// span, points: [[t, used]], source, at, note }] }; `kind` is 5h, week, day or
// note; `used` in percent, above 100 when a limit was overrun; times in ms.

import type { LimitWindow } from '../types'
import { DAY_HOUR, WORK_FROM, daySpends, workHours, workdayStartOf } from './pace'

const HOUR = 3_600_000

export type OtherWindow = {
  key: string
  provider: string
  plan?: string
  kind: string
  used: number
  resetsAt?: number
  span?: number
  points: readonly (readonly [number, number])[]
  source?: string
  at: number
  note?: string
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)

// The windows of the file; a window without a provider, a kind, a use or a
// reading time is left out, and a file that is not JSON gives none.
export function parseLimitsFile(text: string): { updated?: number; windows: OtherWindow[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { windows: [] }
  }
  if (raw === null || typeof raw !== 'object') return { windows: [] }
  const o = raw as Record<string, unknown>
  const list = Array.isArray(o.windows) ? o.windows : []
  const windows: OtherWindow[] = []
  for (const item of list) {
    if (item === null || typeof item !== 'object') continue
    const x = item as Record<string, unknown>
    const provider = str(x.provider)
    const kind = str(x.kind)
    const used = num(x.used)
    const at = num(x.at)
    if (provider === undefined || kind === undefined || used === undefined || at === undefined) continue
    const points = (Array.isArray(x.points) ? x.points : [])
      .filter((p): p is [number, number] => Array.isArray(p) && num(p[0]) !== undefined && num(p[1]) !== undefined)
      .map(p => [p[0], p[1]] as const)
      .sort((a, b) => a[0] - b[0])
    const w: OtherWindow = { key: str(x.key) ?? `${provider}/${kind}`, provider, kind, used, at, points }
    const plan = str(x.plan)
    const resetsAt = num(x.resetsAt)
    const span = num(x.span)
    const source = str(x.source)
    const note = str(x.note)
    if (plan !== undefined) w.plan = plan
    if (resetsAt !== undefined) w.resetsAt = resetsAt
    if (span !== undefined) w.span = span
    if (source !== undefined) w.source = source
    if (note !== undefined) w.note = note
    windows.push(w)
  }
  return { updated: num(o.updated), windows }
}

// One row of the block. `stale`: the window reset after its last reading, so
// what it holds now is not known. `elapsed`: the share of the window's time
// gone, 0 to 100. `share` and `today`: for a weekly window, today's even share
// and today's spend by the readings (the same arithmetic as Claude's week by
// day); `today` is undefined while no reading falls in today.
export type OtherRow = {
  key: string
  provider: string
  plan?: string
  kind: string
  used: number
  at: number
  resetsAt?: number
  stale: boolean
  elapsed?: number
  share?: number
  today?: number
  note?: string
}

// The kinds pace.ts measures, by the file's kind: the week by day needs a
// window the engine names.
const ENGINE_KIND: Readonly<Record<string, string>> = { week: 'seven_day', '5h': 'five_hour' }

export function otherRows(windows: readonly OtherWindow[], now: number, dayStartOf: (t: number) => number = workdayStartOf): OtherRow[] {
  const rows: OtherRow[] = []
  for (const w of windows) {
    // A quota never touched (nothing used, no reset known — Antigravity's 3p
    // buckets on 18.12) says nothing: no row (owner 18.12, «строки повторяются»).
    if (w.used === 0 && w.resetsAt === undefined) continue
    const row: OtherRow = { key: w.key, provider: w.provider, kind: w.kind, used: w.used, at: w.at, stale: false }
    if (w.plan !== undefined) row.plan = w.plan
    if (w.note !== undefined) row.note = w.note
    if (w.resetsAt !== undefined) {
      row.resetsAt = w.resetsAt
      row.stale = w.resetsAt <= now
      if (!row.stale && w.span !== undefined && w.span > 0) {
        row.elapsed = Math.max(0, Math.min(100, (100 * (now - (w.resetsAt - w.span))) / w.span))
      }
    }
    const kind = ENGINE_KIND[w.kind]
    if (kind === 'seven_day' && !row.stale && w.resetsAt !== undefined && w.points.length > 0) {
      const lw: LimitWindow = { kind, used: w.used, resetsAt: w.resetsAt, points: w.points.map(([t, used]) => ({ t, used })) }
      const today = daySpends(lw, now, dayStartOf).find(d => d.open)
      if (today?.share !== undefined) row.share = today.share
      // History that began today (a window read only when its tool runs: one
      // reading of Antigravity on 18.12): the even share of a whole working day
      // from what is left now over the working hours to the reset.
      else {
        const hours = workHours(now, w.resetsAt, dayStartOf)
        if (hours > 0) row.share = (Math.max(0, 100 - w.used) * (24 - WORK_FROM + DAY_HOUR) * HOUR) / hours
      }
      // Today's spend only once a reading falls inside today: before it the
      // last reading says nothing about today.
      // And only while the history reaches the day's start: a first reading today
      // gave «0,0 из 20,2 %» on 18.12 — not known, not zero.
      if (today?.share !== undefined && today.partial !== true && w.points.some(([t]) => t >= today.start && t <= now) && today.spent !== undefined) row.today = today.spent
    }
    rows.push(row)
  }
  // A quota's windows together (owner 18.12: Gem and Gem·3p took turns): the
  // provider, then its bucket — the main one before 3p —, then the week before
  // the 5 hours, notes last.
  const order = (k: string) => ({ week: 0, '5h': 1, day: 2 })[k] ?? 3
  const bucket = (key: string) => key.split('/')[1] ?? ''
  const third = (key: string) => (bucket(key).startsWith('3p') ? 1 : 0)
  return rows.sort(
    (a, b) =>
      a.provider.localeCompare(b.provider) ||
      third(a.key) - third(b.key) ||
      bucket(a.key).replace(/-(5h|weekly|week|daily|day)$/, '').localeCompare(bucket(b.key).replace(/-(5h|weekly|week|daily|day)$/, '')) ||
      order(a.kind) - order(b.kind) ||
      a.key.localeCompare(b.key),
  )
}

// A reading older than this is said with its age in the row.
export const OLD_READING = HOUR
