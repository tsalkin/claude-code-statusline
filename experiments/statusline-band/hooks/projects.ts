// The week by project (owner 1726 Б, 02.12): what each project spent in the
// weekly limit window, so /pace says who used the limit up. 02.12 the week ran
// to 98 % at five times the spend of early November, and only a hand-made pass
// over thirty days of transcripts told whose work it was.
//
// Every session, background ones too, adds what it spent since its last
// reading to one key in $.store, shared by the machine's sessions (as the
// limit history, written through updateShared). The key holds one window,
// named by its reset; the window before is kept under `:prev`. Dollars at the
// engine's own figure; the share of the limit follows from the week's points.

import type { LimitWindow, WeekProjects } from '../types'
import { fmtMoney, returnedOf } from './pace'
import { WORDS } from './words'
import type { Words } from './words'

const HOUR = 3_600_000
export const WEEK = 7 * 24 * HOUR

export const PROJECTS_KEY = 'pace:projects'

// Rows shown before the rest go into one.
export const PROJECTS_TOP = 6
// Points of the week below which the share of the limit is not worth saying:
// one whole percent is the reading's step.
const LIMIT_MIN_POINTS = 2

// The project a session works for, from its root: a worktree under
// `.claude/worktrees/<name>` is its project's.
export function projectOf(root: string): string {
  const parts = root.replace(/[\\/]+$/, '').split(/[\\/]/)
  const i = parts.lastIndexOf('worktrees')
  if (i >= 2 && parts[i - 1] === '.claude' && parts[i - 2] !== '') return parts[i - 2]!
  return parts[parts.length - 1] || '?'
}

// What this session spent since its last reading, as the ledger counts it. A
// session's first reading counts in full when it started within the hour (its
// first turn), else nothing: before, the mod was not counting. A cost lower
// than the last means the engine started the session's cost over.
export type Tracker = { id: string; last: number }

export function spendOf(tr: Tracker | undefined, id: string, usd: number, startedAt: number, now: number): { spent: number; tracker: Tracker } {
  const own = tr?.id === id ? tr : undefined
  const spent = own === undefined ? (now - startedAt <= HOUR ? usd : 0) : usd >= own.last ? usd - own.last : usd
  return { spent: Math.max(0, spent), tracker: { id, last: usd } }
}

function near(a: number, b: number) {
  return Math.abs(a - b) < HOUR
}

// The week's record after `spent` dollars of `project`, spent at `now`, in the
// weekly window this session last read (`resetsAt`). Undefined: nothing to
// write. `ended`: the window this one replaced, for `:prev`.
export function withProjectSpend(
  saved: WeekProjects | undefined,
  project: string,
  spent: number,
  resetsAt: number,
  now: number,
): { next?: WeekProjects; ended?: WeekProjects } {
  if (!(spent > 0)) return {}
  const add = (w: WeekProjects): WeekProjects => ({ ...w, usd: { ...w.usd, [project]: (w.usd[project] ?? 0) + spent } })
  // The stored window is the one under way: the spend is its, whatever this
  // session last read (an idle session's reading may be a window old).
  if (saved !== undefined && now < saved.resetsAt && now >= saved.resetsAt - WEEK) return { next: add(saved) }
  // This session's window is over and none newer is known: nowhere to put it.
  if (now >= resetsAt || now < resetsAt - WEEK) return {}
  if (saved !== undefined && saved.resetsAt > resetsAt) return {}
  // A new window. Counted from its start when the one before was counted to
  // its end; from now when counting starts here.
  const since = saved !== undefined && near(saved.resetsAt, resetsAt - WEEK) ? resetsAt - WEEK : now
  const next: WeekProjects = { v: 1, resetsAt, since, usd: { [project]: spent } }
  return saved === undefined ? { next } : { next, ended: saved }
}

// `:prev` keeps the latest ended window only.
export function prevProjectsOf(saved: WeekProjects | undefined, ended: WeekProjects): WeekProjects | undefined {
  return saved !== undefined && saved.resetsAt >= ended.resetsAt ? undefined : ended
}

function isNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n)
}

// A stored record as read: anything malformed is left out whole.
export function parseProjects(x: unknown): WeekProjects | undefined {
  const r = x as Partial<WeekProjects> | undefined
  if (r?.v !== 1 || !isNumber(r.resetsAt) || !isNumber(r.since) || typeof r.usd !== 'object' || r.usd === null) return undefined
  const usd: Record<string, number> = {}
  for (const [k, v] of Object.entries(r.usd)) if (isNumber(v) && v >= 0) usd[k] = v
  return { v: 1, resetsAt: r.resetsAt, since: r.since, usd }
}

export type ProjectRow = { label: string; usd: number; pct: number; others?: number }

export type ProjectsView = {
  total: number
  rows: ProjectRow[]
  // Counted from here on; the window's start when it was counted whole.
  since: number
  whole: boolean
  // The share of the weekly limit the counted dollars came to, where the
  // window's readings say it: then each row's pct is of the limit, else of
  // the counted dollars.
  limit?: number
}

// The week's points used when counting began: at the window's start, minus
// what reset keys gave back (the history is shifted down by it).
function usedAt(week: LimitWindow, at: number): number | undefined {
  if (near(at, week.resetsAt - WEEK) || at <= week.resetsAt - WEEK) return -returnedOf(week)
  let used: number | undefined
  for (const p of week.points) if (p.t <= at) used = p.used
  return used
}

// The rows for /pace: the projects that spent most first, the rest in one row.
// Shown for two projects or more: one alone is the whole week, which the
// weekly row already says.
export function projectsView(w: WeekProjects | undefined, week: LimitWindow | undefined, now: number): ProjectsView | undefined {
  if (w === undefined || now >= w.resetsAt) return undefined
  const spent = Object.entries(w.usd)
    .filter(([, usd]) => usd >= 0.01)
    .sort((a, b) => b[1] - a[1])
  if (spent.length < 2) return undefined
  const total = spent.reduce((s, [, usd]) => s + usd, 0)
  const whole = near(w.since, w.resetsAt - WEEK) || w.since <= w.resetsAt - WEEK
  let limit: number | undefined
  if (week !== undefined && near(week.resetsAt, w.resetsAt)) {
    const before = usedAt(week, w.since)
    if (before !== undefined && week.used - before >= LIMIT_MIN_POINTS) limit = week.used - before
  }
  const pctOf = (usd: number) => (limit === undefined ? (usd / total) * 100 : (usd / total) * limit)
  const shown = spent.length > PROJECTS_TOP ? spent.slice(0, PROJECTS_TOP - 1) : spent
  const rows: ProjectRow[] = shown.map(([label, usd]) => ({ label, usd, pct: pctOf(usd) }))
  if (shown.length < spent.length) {
    const rest = spent.slice(shown.length)
    const usd = rest.reduce((s, [, v]) => s + v, 0)
    rows.push({ label: '', usd, pct: pctOf(usd), others: rest.length })
  }
  return { total, rows, since: w.since, whole, limit }
}

// Dollars of a week: whole from a hundred on, cents below.
export function fmtWeekUsd(usd: number, w: Pick<Words, 'decimal' | 'money'> = WORDS.en) {
  return usd >= 100 ? fmtMoney(Math.round(usd), 0, w) : fmtMoney(usd, 2, w)
}

// The section's lines as plain text: a head, then a row per project with its
// label padded to one column.
export function projectsText(
  v: ProjectsView,
  t: number,
  w: Pick<Words, 'projectsHead' | 'projectsSince' | 'projectsOfLimit' | 'projectsOfSpend' | 'projectsOthers' | 'percentSign' | 'money' | 'decimal'>,
  fmtPct: (n: number) => string,
  fmtClock: (at: number, now: number) => string,
): { head: string; rows: string[] } {
  const labels = v.rows.map(r => (r.others === undefined ? r.label : w.projectsOthers(`${r.others}`)))
  const labelWidth = Math.min(28, Math.max(...labels.map(l => l.length)))
  const of = v.limit === undefined ? w.projectsOfSpend : w.projectsOfLimit(fmtPct(v.limit))
  const since = v.whole ? '' : ` · ${w.projectsSince(fmtClock(v.since, t))}`
  const head = `${w.projectsHead(fmtWeekUsd(v.total, w))} · ${of}${since}`
  const rows = v.rows.map((r, i) => {
    const l = labels[i]!
    const label = l.length > labelWidth ? `${l.slice(0, labelWidth - 1)}…` : l.padEnd(labelWidth)
    return `  ${label}  ${fmtWeekUsd(r.usd, w).padStart(7)}  ${`${fmtPct(r.pct)}${w.percentSign}`.padStart(4 + w.percentSign.length)}`
  })
  return { head, rows }
}
