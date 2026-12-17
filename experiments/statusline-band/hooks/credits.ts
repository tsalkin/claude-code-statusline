// API credits in /pace (owner «3154 Г», BL-36): what is left of the prepaid
// credits on the Claude Console account, for work run on the API rather than
// the subscription. Claude Code does not see that balance, so the person types
// what Console's Billing page shows: `/pace credits <dollars> [DD.MM]`, the date
// being when the credits expire. The reading is kept in $.store for every
// session (`pace:credits`); the spend after it comes from journals the person
// names in the option `creditJournals` (JSON lines with `at` and `cost_usd`,
// as written by their own API runs). With no journals, /pace shows the reading
// as typed. Where the figure comes from is one function, so a later source (the
// Admin API's cost report) replaces the reading without touching the row.

import type { Words } from './words'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export const CREDITS_KEY = 'pace:credits'

export type CreditReading = {
  v: 1
  // Dollars as Console showed them, and when they were typed.
  usd: number
  at: number
  // When the credits expire: 00:00 UTC of the date given (Console's dates are UTC).
  expires?: number
}

export type SpendRow = { at: number; usd: number }

function isNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n)
}

export function parseReading(value: unknown): CreditReading | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const r = value as Partial<CreditReading>
  if (r.v !== 1 || !isNumber(r.usd) || r.usd < 0 || !isNumber(r.at)) return undefined
  if (r.expires !== undefined && !isNumber(r.expires)) return undefined
  return r.expires === undefined ? { v: 1, usd: r.usd, at: r.at } : { v: 1, usd: r.usd, at: r.at, expires: r.expires }
}

// A date as typed: DD.MM, DD.MM.YYYY or YYYY-MM-DD; without a year, the first
// such date from today on. 00:00 UTC of that day; undefined for no such day.
export function parseExpiry(word: string, now: number): number | undefined {
  let day: number
  let month: number
  let year: number | undefined
  const dm = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(word)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(word)
  if (dm !== null) {
    day = Number(dm[1])
    month = Number(dm[2])
    year = dm[3] === undefined ? undefined : Number(dm[3])
  } else if (iso !== null) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else {
    return undefined
  }
  const at = (y: number) => {
    const t = Date.UTC(y, month - 1, day)
    const d = new Date(t)
    return d.getUTCDate() === day && d.getUTCMonth() === month - 1 ? t : undefined
  }
  if (year !== undefined) return at(year)
  // The day itself still counts until it ends; 29.02 waits for a year with one.
  const thisYear = new Date(now).getUTCFullYear()
  for (let y = thisYear; y <= thisYear + 4; y++) {
    const t = at(y)
    if (t !== undefined && t + DAY > now) return t
  }
  return undefined
}

export type CreditArgs = { off: true } | { usd: number; expires?: number } | { show: true }

// The words after `credits`: nothing (show), `off`, or the dollars and then an
// optional date. The order is fixed: `12.05` reads as dollars and as a date
// alike, so the place says which it is. Undefined for anything else.
export function parseCreditArgs(words: readonly string[], now: number): CreditArgs | undefined {
  if (words.length === 0) return { show: true }
  if (words.length === 1 && words[0] === 'off') return { off: true }
  if (words.length > 2) return undefined
  const money = /^\$?(\d+(?:[.,]\d{1,2})?)\$?$/.exec(words[0]!)
  if (money === null) return undefined
  const usd = Number(money[1]!.replace(',', '.'))
  if (words.length === 1) return { usd }
  const expires = parseExpiry(words[1]!, now)
  return expires === undefined ? undefined : { usd, expires }
}

// A journal's time: ISO text with its offset, or epoch seconds or milliseconds.
function timeOf(at: unknown): number | undefined {
  if (isNumber(at)) return at < 1e12 ? at * 1000 : at
  if (typeof at !== 'string') return undefined
  const t = Date.parse(at)
  return Number.isNaN(t) ? undefined : t
}

// A journal file as read: one JSON object a line with `at` and `cost_usd`; a
// line that is not one is left out alone.
export function parseJournal(text: string): SpendRow[] {
  const rows: SpendRow[] = []
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    try {
      const r = JSON.parse(line) as { at?: unknown; cost_usd?: unknown }
      const at = timeOf(r.at)
      if (at !== undefined && isNumber(r.cost_usd) && r.cost_usd >= 0) rows.push({ at, usd: r.cost_usd })
    } catch {
      // Not a row.
    }
  }
  return rows
}

// A path from the option: `~/` from the home folder; anything else as given.
export function expandPath(path: string, home: string | undefined): string | undefined {
  const p = path.trim()
  if (p === '') return undefined
  if (p === '~' || p.startsWith('~/')) return home === undefined ? undefined : `${home}${p.slice(1)}`
  return p
}

export type CreditsView = {
  reading: CreditReading
  // Spent after the reading by the journals; undefined with no journals named.
  spent?: number
  left: number
  expired: boolean
  // Dollars a day that use up what is left by the expiry.
  perDay?: number
}

export function creditsView(reading: CreditReading, rows: readonly SpendRow[] | undefined, now: number): CreditsView {
  const spent = rows === undefined ? undefined : rows.filter(r => r.at > reading.at && r.at <= now).reduce((s, r) => s + r.usd, 0)
  const left = Math.max(0, reading.usd - (spent ?? 0))
  const expired = reading.expires !== undefined && now >= reading.expires
  const perDay = reading.expires === undefined || expired ? undefined : left / Math.max(1, (reading.expires - now) / DAY)
  return spent === undefined ? { reading, left, expired, perDay } : { reading, spent, left, expired, perDay }
}

type CreditWords = Pick<
  Words,
  | 'creditsHead'
  | 'creditsReading'
  | 'creditsSpent'
  | 'creditsNoJournals'
  | 'creditsExpires'
  | 'creditsPerDay'
  | 'creditsExpired'
  | 'date'
  | 'ago'
  | 'justNow'
  | 'd'
  | 'h'
  | 'm'
>

// The section's lines: the head with what is left, then where the figure
// comes from, then the expiry. A reading past its expiry says only that.
export function creditsText(
  v: CreditsView,
  now: number,
  w: CreditWords,
  usd: (n: number) => string,
  span: (ms: number) => string,
): { head: string; rows: string[] } {
  if (v.expired) return { head: w.creditsExpired, rows: [] }
  const age = now - v.reading.at
  const ago = age < MINUTE ? w.justNow : w.ago(span(age))
  const rows = [
    [w.creditsReading(usd(v.reading.usd), ago), v.spent === undefined ? w.creditsNoJournals : w.creditsSpent(usd(v.spent))].join(' · '),
  ]
  if (v.reading.expires !== undefined) {
    const e = new Date(v.reading.expires)
    const parts = [w.creditsExpires(w.date(e.getUTCDate(), e.getUTCMonth() + 1), span(v.reading.expires - now))]
    if (v.perDay !== undefined && v.left > 0) parts.push(w.creditsPerDay(usd(v.perDay)))
    rows.push(parts.join(' · '))
  }
  return { head: w.creditsHead(usd(v.left)), rows }
}
