import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register, SessionRateLimit, Timer } from 'claude-code'

import type { ContextView, Figures, FleetLine, FleetRecord, FleetWait, LimitWindow, TurnAgent, WeekProjects } from '../types'
import { belowDefinition, factsOf, familyOf, fmtUsd, parseDefinition, tokensOf } from './agents'
import { FLEET_KEEP, FLEET_PREFIX, LINE_PREFIX, fleetOf, fleetText, parseLine, parseRecord, waitOf, withSample, withWait } from './fleet'
import { DAY_HOUR, PACE_COLORS, WINDOWS, allowanceOf, dayCells, daySpends, endedBy, prevOf, fmtClock, fmtPct, fmtRate, fmtSpan, fmtTokens, forecastOf, weeksWith, hourChart, kOf, layoutBar, limitBar, moodOf, paceViewOf, paletteOf, returnedOf, spendsOf, usualRate, weekChart, withReading } from './pace'
import type { ChartCell, Forecast, PaceView } from './pace'
import { agentRow, displayName, drawsRows, knobsFrom, rowLangFrom, settingsFacts } from './rows'
import type { AgentDef } from './rows'
import { LEDGER_DIR, ledgerSince, ledgerSpends, monthBefore, monthOf, parseLedger, sumLedgers, withSpend } from './ledger'
import type { Ledger } from './ledger'
import { weightAt } from './offers'
import { coldHint, coldOf } from './cold'
import { PROJECTS_KEY, parseProjects, prevProjectsOf, projectOf, projectsText, projectsView, spendOf, withProjectSpend } from './projects'
import { OLD_READING, otherRows, parseLimitsFile } from './others'
import type { OtherRow } from './others'
import { CREDITS_KEY, creditsText, creditsView, expandPath, parseCreditArgs, parseJournal, parseReading } from './credits'
import type { CreditReading, SpendRow } from './credits'
import { STORE_CAS_SINCE, engineAtLeast, updateShared } from './shared'
import type { SharedUpdate } from './shared'
import { legendOf } from './legend'
import { WORDS, langFrom } from './words'
import type { Lang, Words } from './words'

// The status line's companion. The bash line shows totals; this mod shows
// what only a mod can:
// - what the last turn cost, handed to the bash line through a file: one
//   line for the person instead of two;
// - a band above the prompt, only when there is something to act on: a
//   compact button past the line's red threshold, or a limit window that runs
//   out before its reset at this rate;
// - /pace, a pane: each limit window against its time, how far ahead of pace
//   it is spent, when it runs out at this rate; the fleet, every session that
//   spent the 5-hour window, by what it spent in the last hour, and whose cache
//   went cold; the agents the last turn started, each opening its transcript
//   on a press; and the context by category, as /context counts it;
// - a quiet word at the end of the hint line under the prompt for a window
//   spent ahead of its time or running out early: softer than the band;
// - a native notification, once per window and reset, when a limit window
//   starts to run out before its reset: the band, carried outside the terminal;
// - a warning when an agent starts on a smaller model than its definition
//   names: said, never corrected;
// - a timer that keeps the band, the hint and /pace current while the session
//   sits idle: Claude Code draws them again only on its own events.

const now = atom({ plugin: 'pace-band', key: 'now' } as const, null)
const base = atom({ plugin: 'pace-band', key: 'base' } as const, null)
const turnSeconds = atom({ plugin: 'pace-band', key: 'turnSeconds' } as const, null)
const isHidden = atom({ plugin: 'pace-band', key: 'isHidden' } as const, false)
const limits = atom({ plugin: 'pace-band', key: 'limits' } as const, [])
// The windows that ended before the stored ones, by kind: the usual rate and
// last week's figure read them. And K, dollars a point of the weekly window.
const previous = atom({ plugin: 'pace-band', key: 'previous' } as const, [])
// The weekly windows kept before (WEEKS_KEEP): the forecast's range reads them.
const weeksKept = atom({ plugin: 'pace-band', key: 'weeksKept' } as const, [])
const paceK = atom({ plugin: 'pace-band', key: 'paceK' } as const, null)
// The extended mode's hours, every session's, [hour start, dollars]: null while off.
const ledgerHours = atom({ plugin: 'pace-band', key: 'ledgerHours' } as const, null)
const context = atom({ plugin: 'pace-band', key: 'context' } as const, null)
const paneOpen = atom({ plugin: 'pace-band', key: 'paneOpen' } as const, false)
// Claude Code's own `language` setting as en or ru: read at session start, kept
// until /config changes it; null before the first read.
const claudeLang = atom({ plugin: 'pace-band', key: 'claudeLang' } as const, null)
const fleet = atom({ plugin: 'pace-band', key: 'fleet' } as const, null)
// The week by project as /pace last read it from $.store (projects.ts).
const weekProjects = atom({ plugin: 'pace-band', key: 'weekProjects' } as const, null)
// API credits as /pace last read them (credits.ts): the reading from $.store,
// and the journals' rows, or none when no journal is named.
const creditsNow = atom({ plugin: 'pace-band', key: 'credits' } as const, null)
// This session's cost when last counted, and the project it counts for: the
// root at its first reading, so a later worktree move keeps the project's name.
// In the session's state, not the module: a reload of the code keeps it, and
// the first reading after one does not count the session's spend again (owner
// 1983 Б, R-Sl1 observation 7).
const counted = atom({ plugin: 'pace-band', key: 'counted' } as const, null)
// The prompt cache as last read (cold.ts): the hint under the prompt says what
// the next message costs once it has expired.
const mainCache = atom({ plugin: 'pace-band', key: 'mainCache' } as const, null)
const turnAgents = atom({ plugin: 'pace-band', key: 'turnAgents' } as const, [])
// The main loop's own tokens in the last turn; its agents' are on each agent.
const turnTokens = atom({ plugin: 'pace-band', key: 'turnTokens' } as const, null)
// The last turn's text, as the line's file has it; null before the first turn.
const turnText = atom({ plugin: 'pace-band', key: 'turnText' } as const, null)
// True once Claude Code asked for the StatusLine row (2.1.332+): the mod then
// puts the last turn on that row itself, and the line's file stays empty.
const rowDrawn = atom({ plugin: 'pace-band', key: 'rowDrawn' } as const, false)
// The line the mod draws itself where no `statusLine` command is set (owner
// «1312 В», «1329 А»): whether it does, settled at session start, and the
// output of the last run of statusline.sh, which the StatusLine hook draws.
const ownLineOn = atom({ plugin: 'pace-band', key: 'ownLineOn' } as const, false)
const ownLineText = atom({ plugin: 'pace-band', key: 'ownLineText' } as const, null as string | null)

const PANE = 'pace'

// Same threshold as the status line's red context colour (STATUSLINE_CTX_RED).
const COMPACT_AT = 80

type Usage = {
  context: { percent?: number }
  rateLimits: readonly SessionRateLimit[]
  cost?: { usd: number }
}

function figuresOf(u: Usage): Figures {
  return {
    ctx: u.context.percent,
    five: u.rateLimits.find(l => l.kind === 'five_hour')?.percentUsed,
    usd: u.cost?.usd,
  }
}

function minus(a?: number, b?: number) {
  return a === undefined || b === undefined ? undefined : a - b
}

// What the last main-loop turn moved: the latest reading less the one at its
// start. Worked out while drawing, so a measurement that lands after the turn
// ended still counts toward it, whichever of the two events came first.
type TurnCost = { usd?: number; ctx?: number; five?: number; seconds: number; agentsShare?: number }

function costOf(start: Figures, current: Figures, seconds: number, agentsShare?: number): TurnCost {
  return {
    usd: minus(current.usd, start.usd),
    ctx: minus(current.ctx, start.ctx),
    five: minus(current.five, start.five),
    seconds,
    agentsShare,
  }
}

// The agents' share of the turn's tokens: what the agents the turn started used,
// against that plus the main loop's own. None until an agent has ended, or while
// the main loop's own count is missing (an interrupted turn).
function agentsShareOf(own: number | null, agents: readonly TurnAgent[]) {
  const theirs = agents.reduce((sum, a) => sum + (a.tokens ?? 0), 0)
  if (own === null || theirs === 0) return undefined
  return (theirs / (theirs + own)) * 100
}

function signed(n: number, digits: number) {
  const s = n.toFixed(digits)
  return n >= 0 ? `+${s}` : s
}

function describe(t: TurnCost, w: Words) {
  const parts = [w.lastTurn(`${t.seconds}`)]
  if (t.usd !== undefined) parts.push(`$${signed(t.usd, 2)}`)
  if (t.ctx !== undefined && t.ctx !== 0) parts.push(`${w.ctx} ${signed(t.ctx, 0)}%`)
  if (t.five !== undefined && t.five !== 0) parts.push(`${w.windows.five_hour} ${signed(t.five, Number.isInteger(t.five) ? 0 : 1)}`)
  if (t.agentsShare !== undefined) parts.push(w.agentsShare(fmtPct(t.agentsShare)))
  return parts.join(' · ')
}

// --- Language: the `language` option, or with auto Claude Code's own setting.

async function readClaudeLang($: EngineInterface): Promise<Lang> {
  try {
    const settings = (await $.settings.read()) as { language?: unknown }
    return langFrom(settings.language)
  } catch {
    return 'en'
  }
}

// Called while drawing, which may not write state: what session.start and
// config.set stored, else a fresh read of the settings.
async function wordsFor($: EngineInterface, option: unknown): Promise<Words> {
  if (option === 'en' || option === 'ru') return WORDS[option]
  return WORDS[(await read($, claudeLang)) ?? (await readClaudeLang($))]
}

// /pace en|ru|auto: the kit's language is this mod's own `language` option, a
// /config row; the status line reads the same value from settings.json. Set as
// the person would in /config, which reloads the module with the new option.
async function setLanguage($: EngineInterface, arg: Lang | 'auto', current: unknown): Promise<{ text: string; isSet?: true }> {
  // The row is `<plugin>.language`, the plugin named as the session loaded it.
  const row = (await $.config.list()).find(r => /^pace-band(@[^.]+)?\.language$/.test(r.key))
  const result = await $.config.set({ key: row?.key ?? 'pace-band.language', value: arg })
  if (result.deny !== undefined) return { text: (await wordsFor($, current)).languageRefused(result.deny) }
  const w = await wordsFor($, arg)
  return { text: w.languageSet(w.languageNames[arg]), isSet: true }
}

// --- Limit history: one key per window kind in $.store, shared by every
// session on the machine, since they all spend the same account's limits.

// Written through updateShared: an unchanged window is not written back, and
// from 2.1.333 on another session's write in between makes this one redo its
// reading over it (owner 1682 Б).
// `fresh`: the readings came with a response just now (`session.measure`); a
// session's start holds what it kept, hours old in a resumed one. Only a fresh
// reading can say a reset key gave the limit back (withReading, owner 1780 А).
async function recordLimits($: EngineInterface, readings: readonly SessionRateLimit[], fresh: boolean) {
  wasEmpty ??= await noWindowKept($).catch(() => false)
  const t = await $.clock.now()
  const cas = await engineAtLeast($, STORE_CAS_SINCE)
  // The session an answer came to, for the key journal (owner 2279 В).
  const by = fresh ? await $.session.id().catch(() => undefined) : undefined
  for (const r of readings) {
    if (WINDOWS[r.kind] === undefined || r.resetsAt === undefined) continue
    const resetsAt = Date.parse(r.resetsAt)
    if (Number.isNaN(resetsAt)) continue
    const key = `pace:${r.kind}`
    const mine = (await read($, limits)).find(w => w.kind === r.kind)
    let res: SharedUpdate<LimitWindow>
    try {
      res = await updateShared<LimitWindow>($, key, saved => withReading(saved, r.kind, r.percentUsed, resetsAt, t, fresh, by), cas)
    } catch {
      // The store refused the write (its lock not taken in time): nobody holds
      // this reading, so this session keeps it on its own copy, and the next
      // reading stores it. The rest of the measurement goes on (owner 1936 В).
      res = { saved: mine, next: withReading(mine, r.kind, r.percentUsed, resetsAt, t, fresh, by), written: false }
    }
    const next = res.next
    // Every try lost to other sessions: they hold the reading, the next one comes.
    if (next === undefined) continue
    // The window this reading ended: the one this session wrote over, or, where
    // another session wrote the new window first, the one this session last held.
    const ended = endedBy(res.saved, next.resetsAt) ?? endedBy(mine, next.resetsAt)
    if (ended !== undefined) {
      let kept = ended
      let before: LimitWindow | undefined
      try {
        const up = await updateShared<LimitWindow>($, `${key}:prev`, p => prevOf(p, ended), cas)
        before = up.saved
        kept = up.next ?? ended
      } catch {
        // Refused: this session still holds the ended window for its forecasts.
      }
      // The weeks kept (BL-27): the window that was the one before, and the one
      // that just ended, so neither is lost when `:prev` moves on.
      if (r.kind === 'seven_day') {
        try {
          const up = await updateShared<LimitWindow[]>($, `${key}:weeks`, saved => weeksWith(saved, [before, ended]), cas)
          if (up.next !== undefined) await update($, weeksKept, () => up.next!)
        } catch {
          // Refused: the next reset adds them again; the range waits for them.
        }
      }
      await update($, previous, (all: LimitWindow[]) => [...all.filter(w => w.kind !== r.kind), kept])
    }
    await update($, limits, (all: LimitWindow[]) => [...all.filter(w => w.kind !== r.kind), next])
  }
}

async function loadLimits($: EngineInterface) {
  const found: LimitWindow[] = []
  for (const kind of Object.keys(WINDOWS)) {
    const saved = (await $.store.get(`pace:${kind}`)) as LimitWindow | undefined
    if (saved !== undefined) found.push(saved)
  }
  await update($, limits, () => found)
  const ended: LimitWindow[] = []
  for (const kind of Object.keys(WINDOWS)) {
    const saved = (await $.store.get(`pace:${kind}:prev`)) as LimitWindow | undefined
    if (saved !== undefined) ended.push(saved)
  }
  await update($, previous, () => ended)
  const weeks = await $.store.get('pace:seven_day:weeks')
  await update($, weeksKept, () => weeksWith(weeks as LimitWindow[] | undefined, []))
  // A K kept before 0.21.2 was measured over records cut to five hours (30.11:
  // $5.81 a point for about $29): not read.
  // The store holds dollars a point as use counted when it was measured (`at`),
  // as every version of the mod has written it; the session keeps K at the usual
  // count (offers.ts), so one kept across an offer's edge stays right.
  const k = (await $.store.get('pace:k')) as { k?: unknown; v?: unknown; at?: unknown } | undefined
  await update($, paceK, () => (k?.v === K_VERSION && typeof k.k === 'number' && k.k > 0 ? k.k * (typeof k.at === 'number' ? weightAt(k.at) : 1) : null))
}

// K, dollars a point of the weekly window, from the fleet's records against the
// window's ticks; kept in the store for every session and for the next start.
// The extended mode (option `ledger`) measures it from the ledger once that
// covers the whole window; until then, and with the mode off, from the fleet's
// records over their last five hours, the stretch every record still holds.
const K_VERSION = 2

async function measureK($: EngineInterface) {
  const view = await read($, fleet)
  const week = (await read($, limits)).find(w => w.kind === 'seven_day')
  if (week === undefined) return
  const t = await $.clock.now()
  // The ledger, where it covers the window: a week of ticks, not five hours.
  const hours = await read($, ledgerHours)
  const span = WINDOWS[week.kind]!.ms
  const fromLedger = hours !== null && (ledgerSince(hours) ?? Infinity) <= week.resetsAt - span ? kOf(week, ledgerSpends(hours, t), t) : undefined
  if (fromLedger === undefined && view === null) return
  const k = fromLedger ?? kOf(week, spendsOf(view!.records), t, t - FLEET_KEEP)
  if (k === undefined) return
  try {
    await $.store.set('pace:k', { v: K_VERSION, k: k / weightAt(t), from: fromLedger === undefined ? 'fleet' : 'ledger', resetsAt: week.resetsAt, at: t })
  } catch {
    // Refused: this session keeps its K, the next measurement stores one.
  }
  await update($, paceK, () => k)
}

// The line's ⚡: while the fleet works faster than the week allows, one line
// for statusline.sh in <tmp>/pace-band-speed.txt, "<epoch s>|<fast|over>|<text>";
// the line shows it while it is under 2 minutes old. One file for every
// session (they all spend the same week): the last to measure writes it, and
// its language need not be the reader's. So a second line has the same as
// figures, "<%/h>|<times the allowance>|<over|lasts|minutes left today|>", and
// the line says them in its own words (BL-49); a line older than that reads the
// first and shows its text. An interactive session only, as with the turn's file.
export const SPEED_FILE = 'pace-band-speed.txt'
let speedShown = false
// Whether this session is interactive, for writers outside register's closure.
let interactive_ = false
let speedFor: { interactive: boolean; language: unknown } = { interactive: false, language: undefined }

export function speedLineOf(v: PaceView | undefined, t: number, w: Words): { tone: 'fast' | 'over'; text: string; figures: string } | undefined {
  const run = v?.run
  if (v === undefined || run === undefined) return undefined
  const allowance = allowanceOf(v.forecast, t)
  if (allowance <= 0 || run.speed <= allowance) return undefined
  const over = v.budget !== undefined && v.budget.today >= v.budget.budget
  const tail = over ? w.lineOver : run.pace.lastsDay ? w.lineLasts : run.pace.toBudget !== undefined ? w.lineLeft(fmtSpan(run.pace.toBudget * 3_600_000, w)) : ''
  const left = over ? 'over' : run.pace.lastsDay ? 'lasts' : run.pace.toBudget !== undefined ? `${Math.max(0, Math.round(run.pace.toBudget * 60))}` : ''
  return {
    tone: over ? 'over' : 'fast',
    text: `${w.lineSpeed(fmtRate(run.speed, w), fmtRate(run.speed / allowance, w))}${tail}`,
    figures: `${fmtRate(run.speed)}|${fmtRate(run.speed / allowance)}|${left}`,
  }
}

async function writeSpeed($: EngineInterface) {
  if (!speedFor.interactive) return
  try {
    const t = await $.clock.now()
    const line = speedLineOf(await weekView($, t), t, await wordsFor($, speedFor.language))
    if (line === undefined && !speedShown) return
    const path = `${await tmpDir($)}/${SPEED_FILE}`
    await $.fs.write(path, line === undefined ? '\n' : `${Math.floor(t / 1000)}|${line.tone}|${line.text}\n${line.figures}\n`)
    speedShown = line !== undefined
  } catch {
    // A temporary directory that refuses the write: the line shows no ⚡.
  }
}

// The line's W:/Н: from the fleet's freshest reading (owner 1534 А, 28.11): the
// payload holds a session's last answer, hours old when it idles (45 % shown
// while the week stood at 49). In <tmp>/pace-band-week.txt, one line,
// "<epoch s of the reading>|<used %>|<resets at, epoch s>"; statusline.sh takes
// the higher figure in the same window. Read from the store, not this session's
// atom: the store holds every session's readings, higher wins (withReading), so
// a session that has not heard of the latest reading cannot write it back down.
// Written only when it changes; an interactive session only, as the speed.
// After a reset key the line gets a fourth field, the points the key returned
// (owner 1780 А): then a payload far above the file's figure in the same
// window is that session's answer from before the key, and the file wins.
export const WEEK_FILE = 'pace-band-week.txt'
let weekWritten = ''

export function weekLineOf(w: LimitWindow | undefined): string | undefined {
  if (w === undefined || !Number.isFinite(w.used) || w.used < 0 || !Number.isFinite(w.resetsAt)) return undefined
  const at = w.points[w.points.length - 1]?.t
  if (at === undefined) return undefined
  const returned = returnedOf(w)
  return `${Math.floor(at / 1000)}|${w.used}|${Math.round(w.resetsAt / 1000)}${returned > 0 ? `|${Math.round(returned)}` : ''}\n`
}

async function writeWeek($: EngineInterface) {
  if (!speedFor.interactive) return
  try {
    const text = weekLineOf((await $.store.get('pace:seven_day')) as LimitWindow | undefined)
    if (text === undefined || text === weekWritten) return
    await $.fs.write(`${await tmpDir($)}/${WEEK_FILE}`, text)
    weekWritten = text
  } catch {
    // A temporary directory that refuses the write: the line keeps its own figure.
  }
}

// Local midnight of the day `t` falls on.
function dayStartOf(t: number) {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// Pace now for the weekly window (docs/PACE-SPEED-DESIGN.md): undefined while
// the window is not known or past its reset.
async function weekView($: EngineInterface, t: number): Promise<PaceView | undefined> {
  const week = (await read($, limits)).find(w => w.kind === 'seven_day')
  if (week === undefined || week.resetsAt <= t) return undefined
  const prev = (await read($, previous)).find(w => w.kind === 'seven_day')
  const view = await read($, fleet)
  const k = await read($, paceK)
  const hours = await read($, ledgerHours)
  const weeks = await read($, weeksKept)
  return paceViewOf(week, prev, spendsOf(view?.records ?? []), k ?? undefined, t, dayStartOf(t), hours ?? undefined, weeks)
}

// --- The ledger, the extended mode (ledger.ts) ------------------------------

async function claudeDirOf($: EngineInterface) {
  const home = await $.env.get('HOME')
  return (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home === undefined || home === null ? undefined : `${home}/.claude`)
}

let ownLedger: { month: string; ledger: Ledger } | undefined
let ledgerStartedAt: number | undefined

// This session's cost into its own file, by the hour: an interactive session
// with the option on.
async function recordLedger($: EngineInterface, on: boolean) {
  if (!on || !interactive_) return
  const current = await read($, now)
  if (current?.usd === undefined) return
  try {
    const id = await $.session.id()
    if (!/^[\w-]+$/.test(id)) return
    const dir = await claudeDirOf($)
    if (dir === undefined) return
    const t = await $.clock.now()
    const month = monthOf(t)
    const path = `${dir}/${LEDGER_DIR}/${month}/${id}.json`
    let saved = ownLedger?.ledger.id === id ? ownLedger : undefined
    // A reload forgets the module's copy: the file still has it.
    if (saved === undefined && (await $.fs.exists(path))) {
      const l = parseLedger(await $.fs.read(path))
      if (l !== undefined) saved = { month, ledger: l }
    }
    // A new month starts a new file: the last month's hours stay in their own.
    const base = saved === undefined ? undefined : saved.month === month ? saved.ledger : { ...saved.ledger, hours: {} }
    ledgerStartedAt ??= (await $.session.usage()).startedAt
    const next = withSpend(base, id, current.usd, ledgerStartedAt ?? t, t)
    ownLedger = { month, ledger: next }
    await $.fs.write(path, `${JSON.stringify(next)}\n`)
  } catch {
    // A config folder that refuses the write: no ledger, base mode goes on.
  }
}

// Every session's hours, this month's folder and the last one's: at most every
// 5 minutes, or when forced (the session's start, /pace opening).
const LEDGER_EVERY = 5 * 60_000
let ledgerAt = -Infinity

async function loadLedger($: EngineInterface, on: boolean, force = false) {
  if (!on) {
    if ((await read($, ledgerHours)) !== null) await update($, ledgerHours, () => null)
    return
  }
  const t = await $.clock.now()
  if (!force && t - ledgerAt < LEDGER_EVERY) return
  ledgerAt = t
  try {
    const dir = await claudeDirOf($)
    if (dir === undefined) return
    const ledgers: Ledger[] = []
    for (const month of [monthBefore(t), monthOf(t)]) {
      const folder = `${dir}/${LEDGER_DIR}/${month}`
      if (!(await $.fs.exists(folder))) continue
      for (const e of await $.fs.list(folder)) {
        if (e.kind !== 'file' || !e.name.endsWith('.json')) continue
        const l = parseLedger(await $.fs.read(`${folder}/${e.name}`))
        if (l !== undefined) ledgers.push(l)
      }
    }
    const hours = sumLedgers(ledgers).filter(([h]) => h >= t - 35 * 24 * 3_600_000)
    await update($, ledgerHours, () => hours)
  } catch {
    // No listing: pace now goes on from the fleet and the readings.
  }
}

function ledgerOn(option: unknown) {
  return option === true || option === 'true'
}

async function loadContext($: EngineInterface, columns: number) {
  try {
    const u = await $.session.usage({ breakdown: 'summary', columns })
    const b = u.context.breakdown
    if (b === undefined) return
    const view: ContextView = {
      total: b.totalTokens,
      max: b.rawMaxTokens,
      percent: b.percentage,
      slices: b.categories.map(c => ({ name: c.name, tokens: c.tokens, color: c.color, kind: c.kind })),
    }
    await update($, context, () => view)
  } catch {
    // No breakdown (no session bound, a thin client): the section says so.
  }
}

// --- Words for a forecast ---------------------------------------------------

function paceWords(f: Forecast, w: Words) {
  if (f.ahead >= 1) return w.ahead(fmtPct(f.ahead, w))
  if (f.ahead <= -1) return w.toSpare(fmtPct(-f.ahead, w))
  return w.onPace
}

function forecastWords(f: Forecast, t: number, w: Words) {
  if (f.runsOutAt !== undefined && f.runsOutAt <= t) return w.limitReached
  if (f.soonAt !== undefined) return w.forecastSoon(fmtSpan(Math.max(f.soonAt - t, 0), w))
  if (f.ratePerHour === undefined) return w.noForecast
  const from = f.rateFrom === 'recent' ? w.rateRecent(fmtSpan(t - (f.rateSince ?? t), w)) : f.rateFrom === 'usual' ? w.rateUsual : w.rateWindow
  const rate = fmtRate(f.ratePerHour, w)
  // No range once even its low edge is past the limit: «runs out» says it all.
  const range = f.range === undefined || f.range[0] >= 100 ? '' : f.range[1] >= 100 ? w.rangeToLimit(fmtPct(f.range[0], w)) : w.range(fmtPct(f.range[0], w), fmtPct(f.range[1], w))
  if (f.runsOutAt !== undefined) {
    const out = f.g1 !== true ? w.runsOut : f.sure === false ? w.runsOutMaybe : w.runsOutWeek
    return `${out(rate, from, fmtClock(f.runsOutAt, t, w), fmtSpan(f.resetsAt - f.runsOutAt, w))}${range}`
  }
  const lasts = f.g1 === true ? w.lastsForecast : w.lasts
  return `${lasts(rate, from, fmtClock(f.resetsAt, t, w), fmtPct(f.atReset ?? f.used, w))}${range}`
}

function labelOf(f: Forecast, w: Words) {
  return w.windows[f.kind] ?? f.label
}

// The forecast line: quiet when the limit lasts, amber when it runs out while
// the window is still in reserve, red when it is already short.
function forecastColor(f: Forecast) {
  if (f.runsOutAt === undefined) return undefined
  return moodOf(f) === 'spare' ? PACE_COLORS.caution : PACE_COLORS.out
}

// The band warns only for a window that runs out before its reset at this rate:
// red when it is already spent ahead of its time, yellow when it is still in
// reserve (or on pace) and only the rate is too fast.
function runsOutEarly(f: Forecast): f is Forecast & { runsOutAt: number } {
  return f.runsOutAt !== undefined && f.runsOutAt < f.resetsAt
}

function toneOf(f: Forecast) {
  return moodOf(f) === 'short' ? 'red' : 'yellow'
}

function warningOf(f: Forecast & { runsOutAt: number }, t: number, w: Words) {
  const standing = f.ahead >= 1 ? `⇡+${fmtPct(f.ahead, w)}` : f.ahead <= -1 ? w.toSpare(fmtPct(-f.ahead, w)) : w.onPace
  return `${labelOf(f, w)} ${standing} → ${f.sure === false ? w.outMaybe : w.out} ${fmtClock(f.runsOutAt, t, w)}`
}

// The last turn's cost goes to the pace-statusline line, which prints it at the
// end of its second line: one line of text in a file per session, in the
// temporary directory the line also sees (both run under Claude Code's
// environment), rewritten when the next turn's figures are in. A mod's own
// status line would be a second line under the prompt, with a ⚠ and the mod's
// name Claude Code puts in front of it.
async function tmpDir($: EngineInterface) {
  const dir = (await $.env.get('TMPDIR')) ?? (await $.env.get('TEMP')) ?? '/tmp'
  return dir.replace(/[\\/]+$/, '')
}

async function turnFile($: EngineInterface) {
  const id = await $.session.id()
  if (!/^[\w-]+$/.test(id)) return undefined
  return `${await tmpDir($)}/pace-band-turn-${id}.txt`
}

// --- The agents' facts, for the bash line's subagent rows. ------------------

// The rows (subagent-statusline.sh) get each agent's effort as set, and nothing
// when it takes the session's; what its requests actually carry only the engine
// knows. Written to <tmp>/pace-band-agents-<session>.json after each request of
// an agent, by agent id, which is the rows' task id (Claude Code 2.1.326).
// Kept by the module, like `interactive`: the text last written, so an
// unchanged roster writes nothing.
let agentsWritten = ''

// What Claude Code 2.1.326 added to an agent on the roster, read through this
// type: the types file is written by whichever Claude Code loaded the mod
// last, and a session on an older one must still type-check the module.
type RosterExtras = { lastRequest?: { model: string; effort?: string | number }; cost?: { usd: number } }

async function recordAgents($: EngineInterface, interactive: boolean) {
  if (!interactive) return
  const id = await $.session.id()
  if (!/^[\w-]+$/.test(id)) return
  const text = JSON.stringify(factsOf(await $.agent.list()))
  if (text === agentsWritten || (text === '{}' && agentsWritten === '')) return
  await $.fs.write(`${await tmpDir($)}/pace-band-agents-${id}.json`, `${text}\n`)
  agentsWritten = text
}

// --- The week by project (projects.ts; owner 1726 Б) -------------------------

// Every session counts, background ones too: their spend is in the week as
// much as anyone's. Nothing is counted without a weekly window to put it in.
async function recordProjects($: EngineInterface) {
  const current = await read($, now)
  const week = (await read($, limits)).find(w => w.kind === 'seven_day')
  if (current?.usd === undefined || week === undefined) return
  try {
    const id = await $.session.id()
    const t = await $.clock.now()
    const kept = (await read($, counted)) ?? undefined
    const own = kept?.id === id ? kept : undefined
    const { spent, tracker } = spendOf(own, id, current.usd, (await $.session.usage()).startedAt, t)
    const project = own?.project ?? projectOf(await $.session.root())
    if (!(spent > 0)) {
      if (own?.last !== tracker.last) await update($, counted, () => ({ ...tracker, project }))
      return
    }
    const cas = await engineAtLeast($, STORE_CAS_SINCE)
    let ended: WeekProjects | undefined
    const res = await updateShared<WeekProjects>(
      $,
      PROJECTS_KEY,
      saved => {
        const r = withProjectSpend(parseProjects(saved), project, spent, week.resetsAt, t)
        ended = r.ended
        return r.next
      },
      cas,
    )
    // Every try lost to other sessions: the spend waits for the next reading.
    if (res.next === undefined && res.saved === undefined && !res.written && cas) return
    await update($, counted, () => ({ ...tracker, project }))
    const gone = ended
    if (res.written && gone !== undefined) await updateShared<WeekProjects>($, `${PROJECTS_KEY}:prev`, p => prevProjectsOf(parseProjects(p), gone), cas)
    const shown = parseProjects(res.next)
    if (shown !== undefined) await update($, weekProjects, () => shown)
  } catch {
    // A store that refuses: /pace goes without the section.
  }
}

async function loadProjects($: EngineInterface) {
  try {
    const saved = parseProjects(await $.store.get(PROJECTS_KEY)) ?? null
    await update($, weekProjects, () => saved)
  } catch {
    // Nothing to show.
  }
}

// --- Other subscriptions (others.ts) -----------------------------------------

// The file the option `limitsFile` names (owner 18.12, «3204 А»); read at most
// once a minute while /pace is drawn. Set by register.
let limitsPath = ''
let limitsText: { at: number; text: string | undefined } | undefined
const LIMITS_EVERY = 60_000

async function readLimits($: EngineInterface, t: number): Promise<string | undefined> {
  if (limitsPath === '') return undefined
  if (limitsText !== undefined && t - limitsText.at < LIMITS_EVERY) return limitsText.text
  let text: string | undefined
  try {
    const path = expandPath(limitsPath, (await $.env.get('HOME')) ?? undefined)
    text = path === undefined ? undefined : await $.fs.read(path)
  } catch {
    // No file yet, or one that refuses a read: no block.
  }
  limitsText = { at: t, text }
  return text
}

// Short names (owner 18.12: «GPT · tm · 5ч»): the provider, its plan, the window.
// Antigravity is «agy», not «Gem»: the Gemini app's chat has a quota of its own
// (owner 20.12, «3352 В»; the hub writes it as provider `gemini-app`).
const PROVIDER_NAMES: Readonly<Record<string, string>> = { codex: 'GPT', antigravity: 'agy', 'gemini-app': 'Gem' }
const PLAN_NAMES: Readonly<Record<string, string>> = { team: 'tm', plus: 'pl', pro: 'pro', business: 'biz', enterprise: 'ent', free: 'free', go: 'go', 'google ai pro': 'pro', 'google ai ultra': 'ultra', 'google ai plus': 'plus' }
// A provider's buckets apart: Antigravity's Gemini quota and its quota for the
// other models it runs (Claude, GPT: bucket `3p-…`), by the key's middle part.
const providerName = (provider: string, key: string) => {
  const base = PROVIDER_NAMES[provider] ?? provider
  return provider === 'antigravity' && (key.split('/')[1] ?? '').startsWith('3p') ? `${base}·3p` : base
}

// --- API credits (credits.ts) ------------------------------------------------

// The journals the option `creditJournals` names: files of JSON lines, or
// folders whose *.jsonl files are read. Set by register.
let creditPaths: readonly string[] = []
const CREDITS_EVERY = 5 * 60_000
let creditsAt = -Infinity

function creditPathsOf(option: unknown): readonly string[] {
  if (Array.isArray(option)) return option.filter((p): p is string => typeof p === 'string' && p.trim() !== '')
  return typeof option === 'string' && option.trim() !== '' ? [option] : []
}

// Every row of the named journals; a path that is missing or refuses a read is
// left out alone. Undefined when none is named.
async function readJournals($: EngineInterface): Promise<SpendRow[] | undefined> {
  if (creditPaths.length === 0) return undefined
  const home = (await $.env.get('HOME')) ?? undefined
  const rows: SpendRow[] = []
  for (const given of creditPaths) {
    const path = expandPath(given, home)
    if (path === undefined) continue
    try {
      const kind = (await $.fs.stat(path)).kind
      const files =
        kind === 'dir'
          ? (await $.fs.list(path)).filter(e => e.kind === 'file' && e.name.endsWith('.jsonl')).map(e => `${path.replace(/[\\/]+$/, '')}/${e.name}`)
          : kind === 'file'
            ? [path]
            : []
      for (const file of files) {
        try {
          rows.push(...parseJournal(await $.fs.read(file)))
        } catch {
          // Over 4 MiB or unreadable: this file is left out.
        }
      }
    } catch {
      // No such path.
    }
  }
  return rows
}

// The reading, at every call (one $.store read); the journals at most every
// 5 minutes, or when forced (/pace opening, a new reading).
async function loadCredits($: EngineInterface, force = false) {
  try {
    const reading = parseReading(await $.store.get(CREDITS_KEY))
    if (reading === undefined) {
      if ((await read($, creditsNow)) !== null) await update($, creditsNow, () => null)
      return
    }
    const t = await $.clock.now()
    const kept = await read($, creditsNow)
    let rows = kept?.rows
    if (force || kept === null || t - creditsAt >= CREDITS_EVERY) {
      creditsAt = t
      rows = await readJournals($)
    }
    await update($, creditsNow, () => (rows === undefined ? { reading } : { reading, rows }))
  } catch {
    // A store that refuses: /pace goes without the section.
  }
}

// /pace credits …: record, remove or show the reading. Its answer as text.
async function creditsCommand($: EngineInterface, words: readonly string[], w: Words): Promise<string> {
  const t = await $.clock.now()
  const args = parseCreditArgs(words, t)
  if (args === undefined) return w.creditsUsage
  try {
    if ('off' in args) {
      await $.store.delete(CREDITS_KEY)
      await update($, creditsNow, () => null)
      return w.creditsOff
    }
    if ('usd' in args) {
      const reading: CreditReading = args.expires === undefined ? { v: 1, usd: args.usd, at: t } : { v: 1, usd: args.usd, at: t, expires: args.expires }
      await $.store.set(CREDITS_KEY, reading)
      await loadCredits($, true)
      const e = args.expires === undefined ? undefined : new Date(args.expires)
      return w.creditsSet(fmtUsd(args.usd, w), e === undefined ? undefined : w.date(e.getUTCDate(), e.getUTCMonth() + 1))
    }
    await loadCredits($, true)
    const kept = await read($, creditsNow)
    if (kept === null) return w.creditsNone
    const text = creditsText(creditsView(kept.reading, kept.rows, t), t, w, n => fmtUsd(n, w), ms => fmtSpan(ms, w))
    return [text.head.replace(/\s{2,}/, ': '), ...text.rows].join(' · ')
  } catch (err) {
    return w.creditsRefused(err instanceof Error ? err.message : String(err))
  }
}

// --- The fleet: this session's record, and every session's for /pace. -------

// This session's record as last written; kept by the module, like `interactive`.
let ownRecord: FleetRecord | undefined
// What this session waits on now (session.state, Claude Code 2.1.333+). A
// reload forgets it, and rightly: a plugin loads into an idle session unless the
// engine raises the state again.
let waitingNow: FleetWait | undefined

async function ownRecordPath($: EngineInterface) {
  const id = await $.session.id()
  if (!/^[\w-]+$/.test(id)) return undefined
  return { id, path: `${await tmpDir($)}/${FLEET_PREFIX}${id}.json` }
}

async function savedRecord($: EngineInterface, id: string, path: string) {
  if (ownRecord?.id === id) return ownRecord
  // A reload forgets the module's copy: the file still has it.
  return (await $.fs.exists(path)) ? parseRecord(await $.fs.read(path)) : undefined
}

async function recordStart($: EngineInterface, saved: FleetRecord | undefined) {
  const startedAt = saved?.startedAt ?? (await $.session.usage()).startedAt
  const project = (await $.session.root()).replace(/[\\/]+$/, '').split(/[\\/]/).pop() || '?'
  return { startedAt, project }
}

async function recordFleet($: EngineInterface, interactive: boolean) {
  const current = await read($, now)
  if (!interactive || current?.usd === undefined) return
  const own = await ownRecordPath($)
  if (own === undefined) return
  try {
    const saved = await savedRecord($, own.id, own.path)
    const { startedAt, project } = await recordStart($, saved)
    ownRecord = withWait(withSample(saved, own.id, project, startedAt, await $.clock.now(), current.usd), waitingNow)
    await $.fs.write(own.path, `${JSON.stringify(ownRecord)}\n`)
  } catch {
    // A temporary directory that refuses the write: /pace shows no fleet.
  }
}

// The session started or stopped waiting on the person: its record says so at
// once, for every other session's /pace (owner 1683 Б). A session that has
// spent nothing yet gets a record with no samples. Interactive sessions only,
// as the record itself.
async function recordWait($: EngineInterface, interactive: boolean, state: { status?: unknown; waitingFor?: unknown }) {
  if (!interactive) return
  const t = await $.clock.now()
  const next = waitOf(state, t, waitingNow)
  if (next === waitingNow) return
  waitingNow = next
  const own = await ownRecordPath($)
  if (own === undefined) return
  try {
    const saved = await savedRecord($, own.id, own.path)
    if (saved === undefined && next === undefined) return
    const base = saved ?? { v: 1 as const, id: own.id, ...(await recordStart($, saved)), at: t, samples: [] }
    ownRecord = withWait(base, next)
    await $.fs.write(own.path, `${JSON.stringify(ownRecord)}\n`)
  } catch {
    // A refused write: the fleet shows no wait for this session.
  }
}

// The 5-hour window as the limits last had it, else the last five hours.
function windowStartOf(windows: readonly LimitWindow[], t: number) {
  const five = windows.find(w => w.kind === 'five_hour')
  return five !== undefined && five.resetsAt > t ? five.resetsAt - FLEET_KEEP : t - FLEET_KEEP
}

// The fleet's records, for pace now while /pace is closed: at most every 30
// seconds. The temporary directory holds more than the mod's files (27.11:
// 1,432 entries), and every session measures after every turn.
const FLEET_EVERY = 30_000
let fleetAt = -Infinity

async function freshFleet($: EngineInterface) {
  const t = await $.clock.now()
  if (!(await read($, paneOpen)) && t - fleetAt < FLEET_EVERY) return
  fleetAt = t
  await loadFleet($)
}

async function loadFleet($: EngineInterface) {
  try {
    const dir = await tmpDir($)
    const t = await $.clock.now()
    const entries = await $.fs.list(dir)
    const names = new Set(entries.map(e => e.name))
    const records: FleetRecord[] = []
    const lines: Record<string, FleetLine> = {}
    for (const e of entries) {
      if (e.kind !== 'file' || !e.name.startsWith(FLEET_PREFIX) || !e.name.endsWith('.json')) continue
      if (e.mtimeMs < t - FLEET_KEEP) continue
      const r = parseRecord(await $.fs.read(`${dir}/${e.name}`))
      if (r === undefined) continue
      records.push(r)
      const lineName = `${LINE_PREFIX}${r.id}.json`
      if (names.has(lineName)) {
        const l = parseLine(await $.fs.read(`${dir}/${lineName}`))
        if (l !== undefined) lines[r.id] = l
      }
    }
    const windowStart = windowStartOf(await read($, limits), t)
    await update($, fleet, () => ({ at: t, windowStart, records, lines }))
  } catch {
    // No listing (a thin client): the section stays out.
  }
}

async function showTurn($: EngineInterface, option: unknown, interactive: boolean) {
  const current = await read($, now)
  const start = await read($, base)
  const seconds = await read($, turnSeconds)
  if (!interactive || start === null || current === null || seconds === null) return
  const path = await turnFile($)
  if (path === undefined) return
  const share = agentsShareOf(await read($, turnTokens), await read($, turnAgents))
  const text = describe(costOf(start, current, seconds, share), await wordsFor($, option))
  const before = await read($, turnText)
  await update($, turnText, () => text)
  const onRow = await read($, rowDrawn)
  if (onRow && before !== text) $.ui.invalidate('ui.render')
  try {
    // On the row, the file stays as the line's sign that the mod is here (its
    // fleet record depends on it) and carries no turn: the line would print it twice.
    await $.fs.write(path, `${onRow ? '' : text}\n`)
  } catch {
    // A temporary directory that refuses the write: the line just has no turn.
  }
}

// Claude Code asks for the StatusLine row from 2.1.332 on; before, the line's
// file is the only way. The version the engine spells as a release (`base`).
const STATUS_ROW_SINCE = [2, 1, 332]

function drawsStatusRow($: EngineInterface) {
  return engineAtLeast($, STATUS_ROW_SINCE)
}

// The line's STATUSLINE_SHOW_TURN, as the line reads it: its config file
// (STATUSLINE_CONFIG, else XDG_CONFIG_HOME or ~/.config, then
// claude-code-statusline/config.sh) assigns over the environment, and anything
// but 1 hides the turn. Off, the turn stays in the file the line then hides.
async function turnShown($: EngineInterface) {
  let value = await $.env.get('STATUSLINE_SHOW_TURN')
  try {
    const home = await $.env.get('HOME')
    const xdg = await $.env.get('XDG_CONFIG_HOME')
    const path = (await $.env.get('STATUSLINE_CONFIG')) ?? `${xdg ?? `${home}/.config`}/claude-code-statusline/config.sh`
    if (await $.fs.exists(path)) {
      for (const line of (await $.fs.read(path)).split('\n')) {
        const m = /^\s*(?:export\s+)?STATUSLINE_SHOW_TURN=["']?([^"'\s#;]*)/.exec(line)
        if (m) value = m[1]
      }
    }
  } catch {
    // No config file to read: the environment's value stands.
  }
  return (value ?? '1') === '1'
}

// What the row's text takes up: escape sequences draw nothing.
function widthOf(s: string) {
  return [...s.replace(/\x1b\[[0-9;]*m/g, '').replace(/\x1b\]8;[^\x07\x1b]*(\x07|\x1b\\)/g, '')].length
}

// The status line row with the last turn: at the end of the command's last
// line after " | ", as the line drew it, and dropped first, as the line did,
// when it does not fit; the row itself where no command draws.
function withTurn(text: string | null, turn: string, columns: number) {
  const dim = `\x1b[2m${turn}\x1b[0m`
  if (text === null || text.trim() === '') return dim
  const lines = text.replace(/\n+$/, '').split('\n')
  const last = lines[lines.length - 1]!
  if (widthOf(last) + 3 + widthOf(turn) > columns) return text
  lines[lines.length - 1] = `${last} | ${dim}`
  return lines.join('\n')
}

// --- The line drawn by the mod: statusline.sh run with the mod's own reads. --

// The main loop's model id and effort, as its last request carried them: the
// mod has no getter for either. Kept by the module, like `interactive`.
let mainModelId: string | undefined
let mainEffort: string | undefined
// The row's width as last drawn; a render may not write state, a module may.
let rowColumns = 100
// The hint row's own columns, against the footer's (seen at 150, 110, 80 and 50,
// 24.12): " · " between its parts, one spare at the end, and the permission
// mode's pill, which the engine draws and leaves out of `hint`. No component or
// getter tells which pill it is, so the widest is counted, `⏵⏵ bypass
// permissions on `; the default mode, whose line opens with "?", has none.
const HINT_SEP = 3
const HINT_EDGE = 1
const HINT_PILL = 25
// The row's text as last drawn, without the last turn: what /pace line explains.
let rowText: string | null = null
// The first session after the mod was installed: the hint line names /pace and
// /pace line until one of them is run.
let isFirst = false

// The limit windows alone tell an old install from a new one. The first
// measurement often stores them before the session start gets here (24.12, live:
// five starts of eight), so it notes first whether the store held any.
let wasEmpty: boolean | undefined
async function noWindowKept($: EngineInterface): Promise<boolean> {
  for (const key of ['pace:five_hour', 'pace:seven_day']) if ((await $.store.get(key)) !== undefined) return false
  return true
}

// Nothing kept by the mod yet and never greeted: a new install. Someone who had
// the mod before has a limit window stored; an API key never gets one, hence the
// mark. A store that refuses says nothing: better no word than one every time.
async function firstSession($: EngineInterface): Promise<boolean> {
  try {
    if ((await $.store.get('pace:hello')) !== undefined) return false
    const isEmpty = await noWindowKept($)
    if (!(wasEmpty ?? isEmpty)) return false
    await $.store.set('pace:hello', await $.clock.now())
    return true
  } catch {
    return false
  }
}

// What /pace line answers: each sign of the row on screen with its phrase.
async function legendText($: EngineInterface, w: Words): Promise<string> {
  const text = (await read($, ownLineOn)) ? ((await read($, ownLineText)) ?? rowText) : rowText
  if (text === null || text.trim() === '') return w.legendNone
  const folder = (await $.session.cwd()).replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
  const turn = (await read($, rowDrawn)) ? await read($, turnText) : null
  const { rows } = legendOf(turn === null ? text : `${text}\n${turn}`, folder)
  if (rows.length === 0) return w.legendForeign
  return rows.map(r => `${r.sign} — ${w.legend[r.key]}`).join('\n')
}

// A `statusLine` command in the settings draws the row itself: then the mod
// draws no line of its own, never two.
function namesCommand(v: unknown) {
  return typeof v === 'object' && v !== null && typeof (v as { command?: unknown }).command === 'string' && (v as { command: string }).command.trim() !== ''
}

// The line's script: the installed pace-statusline plugin first (a user-scope
// install first, as scripts/launch.sh looks), else the clone this mod sits in
// (experiments/statusline-band → the repository's root).
async function lineScript($: EngineInterface): Promise<string | undefined> {
  const env = await $.process.hookEnv()
  const home = await $.env.get('HOME')
  const claudeDir = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home === undefined || home === null ? undefined : `${home}/.claude`)
  const candidates: string[] = []
  try {
    const registry = claudeDir === undefined ? undefined : `${claudeDir}/plugins/installed_plugins.json`
    if (registry !== undefined && (await $.fs.exists(registry))) {
      const reg = JSON.parse(await $.fs.read(registry)) as { plugins?: Record<string, { scope?: string; installPath?: string }[]> }
      for (const [key, installs] of Object.entries(reg.plugins ?? {})) {
        if (!key.startsWith('pace-statusline@')) continue
        const sorted = [...installs].sort((a, b) => (a.scope === 'user' ? 0 : 1) - (b.scope === 'user' ? 0 : 1))
        for (const i of sorted) if (i.installPath !== undefined) candidates.push(`${i.installPath}/statusline.sh`)
      }
    }
  } catch {
    // No registry: the clone, if any.
  }
  const root = env.CLAUDE_PLUGIN_ROOT
  // experiments/statusline-band → the clone's root, two folders up.
  const clone = root?.replace(/[\/]+$/, '').split(/[\/]/).slice(0, -2).join('/')
  if (clone !== undefined && clone !== '') candidates.push(`${clone}/statusline.sh`)
  for (const c of candidates) {
    try {
      if (await $.fs.exists(c)) return c
    } catch {
      // Refused: the next one.
    }
  }
  return undefined
}

// The payload a `statusLine` command gets, from what the mod can read. The
// prompt cache, the session's name, the PR and thinking are not in the mod's
// API: left out, the line leaves their blocks out.
async function linePayload($: EngineInterface) {
  const u = await $.session.usage()
  const info = await $.session.info()
  const cwd = await $.session.cwd()
  const root = await $.session.root()
  // Before its first request a session has no limits of its own: the last
  // reading any session on the machine stored stands in, while its window runs.
  const stored = await read($, limits)
  const t = await $.clock.now()
  const limit = (kind: string) => {
    const l = u.rateLimits.find(r => r.kind === kind)
    if (l !== undefined) return { used_percentage: l.percentUsed, resets_at: l.resetsAt }
    const s = stored.find(w => w.kind === kind)
    return s === undefined || s.resetsAt <= t ? undefined : { used_percentage: s.used, resets_at: new Date(s.resetsAt).toISOString() }
  }
  const ctx = u.context as { percent?: number; window?: number }
  const model = await $.session.model()
  return {
    session_id: await $.session.id(),
    transcript_path: info.transcriptPath,
    workspace: { current_dir: cwd, project_dir: root },
    model: { display_name: displayName(model), id: mainModelId ?? (/^claude-/i.test(model) ? model : undefined) },
    context_window: ctx.percent === undefined ? { context_window_size: ctx.window } : { used_percentage: ctx.percent, remaining_percentage: 100 - ctx.percent, context_window_size: ctx.window },
    effort: mainEffort === undefined ? undefined : { level: mainEffort },
    rate_limits: { five_hour: limit('five_hour'), seven_day: limit('seven_day') },
  }
}

// One run of the line. Two at once do no harm: the later output stands.
async function runOwnLine($: EngineInterface) {
  if (!(await read($, ownLineOn))) return
  try {
    const script = await lineScript($)
    if (script === undefined) return
    const payload = JSON.stringify(await linePayload($))
    const r = await $.process.run(['bash', script], {
      stdin: payload,
      env: { COLUMNS: `${rowColumns}` },
      timeoutMs: 10_000,
    })
    const text = r.exitCode === 0 && r.stdout.trim() !== '' ? r.stdout.replace(/\n+$/, '') : null
    const before = await read($, ownLineText)
    await update($, ownLineText, () => text)
    if (before !== text) $.ui.invalidate('ui.render')
  } catch {
    // No bash, a refused run, a timeout: the row stays as the engine has it.
  }
}

// A window that starts to run out before its reset gets one native notification
// per reset, machine-wide (the store is shared): the band's warning for a
// terminal out of sight. A headless run has nobody to tell, and takes no turn.
async function notifyEarly($: EngineInterface, option: unknown, interactive: boolean) {
  if (!interactive) return
  const t = await $.clock.now()
  const early = forecasts(await read($, limits), t, await read($, previous), await read($, weeksKept)).filter(runsOutEarly)
  if (early.length === 0) return
  const w = await wordsFor($, option)
  const cas = await engineAtLeast($, STORE_CAS_SINCE)
  for (const f of early) {
    // The session whose write claims the reset notifies; from 2.1.333 on, two
    // sessions at the same tick cannot both claim it.
    // A reset key starts the window over: its return is part of the claim, so
    // running out early before the same reset is told again (owner 1780 А).
    const mark = f.resetsAt + (f.returned ?? 0)
    let claimed = false
    try {
      claimed = (await updateShared<number>($, `notified:${f.kind}`, saved => (saved === mark ? undefined : mark), cas)).written
    } catch {
      // A refused claim tells nobody: another session, or the next reading, claims it.
    }
    if (!claimed) continue
    try {
      await $.ui.notify(warningOf(f, t, w), { title: 'pace' })
    } catch {
      // Refused by a hook above, or a failed write: the band still says it.
    }
  }
}

// The model a subagent type's definition names: the user's definitions, then
// the project's, which win, by `name:` or else the file name (as the line reads them).
async function definitionModel($: EngineInterface, type: string) {
  const home = await $.env.get('HOME')
  const claudeDir = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home === undefined ? undefined : `${home}/.claude`)
  const root = (await $.session.root()).replace(/[\/]+$/, '')
  let found: { name: string; model?: string } | undefined
  for (const dir of [claudeDir === undefined ? undefined : `${claudeDir}/agents`, `${root}/.claude/agents`]) {
    if (dir === undefined || !(await $.fs.exists(dir))) continue
    for (const e of await $.fs.list(dir)) {
      if (e.kind !== 'file' || !e.name.endsWith('.md')) continue
      const d = parseDefinition(await $.fs.read(`${dir}/${e.name}`), e.name)
      if (d?.name === type) found = d
    }
  }
  return found?.model
}

// --- Refresh: the surfaces of an idle session, on a timer. -------------------

// Seconds between refreshes when the `refresh` option is not set; 0 turns it off.
const REFRESH_DEFAULT = 30
const REFRESH_MIN = 5
const REFRESH_MAX = 3600

// The option as /config or /pace stored it: a number, or digits in a string.
// Anything else, or a period out of range, is the default.
function refreshSecondsOf(option: unknown): number {
  const n = typeof option === 'number' ? option : typeof option === 'string' && /^\d+$/.test(option.trim()) ? Number(option) : NaN
  if (n === 0) return 0
  return Number.isInteger(n) && n >= REFRESH_MIN && n <= REFRESH_MAX ? n : REFRESH_DEFAULT
}

// The running timer; kept by the module, like `interactive`, so a restart
// cancels the one before it instead of adding a second.
let refreshTimer: Timer | undefined

// Restarted at session.start and at each main-loop turn: a /clear starts the
// session's state over with no session.start, and the next turn's `$` is the
// one that writes to it. A headless run draws nothing and gets no timer.
function startRefresh($: EngineInterface, seconds: number, interactive: boolean) {
  refreshTimer?.cancel()
  refreshTimer = undefined
  if (!interactive || seconds === 0) return
  refreshTimer = $.clock.every(seconds * 1000, () => {
    refreshNow($).catch(() => {
      // A failed read: the next tick tries again.
    })
  })
}

// The session's prompt cache, for the hint: from a measurement, or read where
// none came (a reload, a timer's tick). An engine before 2.1.333 has no such
// figure: nothing is kept, nothing is said.
async function noteCache($: EngineInterface, u?: { promptCache?: Parameters<typeof coldOf>[0] }) {
  const cache = (u ?? (await $.session.usage())).promptCache
  const next = coldOf(cache, cache === undefined ? undefined : (mainModelId ?? (await $.session.model())))
  await update($, mainCache, () => next)
}

// What changes while nobody types: the readings other sessions stored, the
// fleet in an open /pace, and the time every forecast is measured against.
async function refreshNow($: EngineInterface) {
  await keepPane($)
  await noteCache($)
  await loadLimits($)
  await freshFleet($)
  if (await read($, paneOpen)) await loadCredits($)
  await measureK($)
  await writeSpeed($)
  await writeWeek($)
  await runOwnLine($)
  $.ui.invalidate('ui.render')
}

// /pace <seconds>: the mod's own `refresh` row in /config, set as the language is.
async function setRefresh($: EngineInterface, seconds: number, option: unknown): Promise<{ text: string; seconds?: number }> {
  const w = await wordsFor($, option)
  const row = (await $.config.list()).find(r => /^pace-band(@[^.]+)?\.refresh$/.test(r.key))
  const result = await $.config.set({ key: row?.key ?? 'pace-band.refresh', value: seconds })
  if (result.deny !== undefined) return { text: w.refreshRefused(result.deny) }
  return { text: seconds === 0 ? w.refreshOff : w.refreshSet(`${seconds}`), seconds }
}

// /pace's parameters: a language, a number of seconds, or both, in either order
// (`/pace 20 en`, `/pace en 20`). Undefined for anything else, a second word of
// a kind or a period out of range: then nothing is set.
function paceArgs(arg: string): { lang?: Lang | 'auto'; seconds?: number } | undefined {
  const parsed: { lang?: Lang | 'auto'; seconds?: number } = {}
  for (const word of arg.split(/\s+/)) {
    if (/^\d+$/.test(word) && parsed.seconds === undefined) {
      const seconds = Number(word)
      if (seconds !== 0 && (seconds < REFRESH_MIN || seconds > REFRESH_MAX)) return undefined
      parsed.seconds = seconds
    } else if ((word === 'en' || word === 'ru' || word === 'auto') && parsed.lang === undefined) {
      parsed.lang = word
    } else {
      return undefined
    }
  }
  return parsed
}

// Whether the person has /pace open, and at what width: kept by the module, not
// in $.state. A /clear starts the session's state over (`paneOpen` and every
// figure with it) under a new id, while the pane stays on screen: it read «no
// data yet» until /pace was typed twice (owner 12.12).
let paneShown = false
let paneColumns = 100

async function openPane($: EngineInterface, columns: number) {
  await loadLimits($)
  await loadContext($, columns)
  await loadFleet($)
  await loadProjects($)
  await loadCredits($, true)
  await $.ui.open({ id: PANE, title: 'pace' })
  await update($, paneOpen, () => true)
  paneShown = true
  paneColumns = columns
}

// The pane on screen, the session's state empty of it: a /clear came between.
// Opened again, which loads its figures into the state as it is now. Called at
// the swap itself, and at each tick and turn after it, whichever comes first.
async function keepPane($: EngineInterface) {
  if (paneShown && !(await read($, paneOpen))) await openPane($, paneColumns)
}

type StatusLineProps = { text: string | null; isManaged: boolean; isWorking: boolean; maxRows: number; columns: number }
type StatusLineEvent = { props: StatusLineProps }

// The hint line's word for one window: when it runs out, for one that runs out
// before its reset; how far ahead and how much is used by the reset, for one
// spent ahead of its time that still lasts; nothing for the rest.
function hintOf(f: Forecast, t: number, w: Words) {
  if (runsOutEarly(f)) return (f.sure === false ? w.hintOutMaybe : w.hintOut)(labelOf(f, w), fmtClock(f.runsOutAt, t, w))
  if (f.ahead >= 1) return w.hintAhead(labelOf(f, w), fmtPct(f.ahead, w), f.atReset === undefined ? undefined : fmtPct(f.atReset, w))
  return undefined
}

// A window past its reset is left out: its figures are of a window that ended.
// An account with no 5-hour limit (verified Ultra) gets no new five_hour reading,
// so its last one stays in the store with a reset long gone; a window that does
// reset comes back with the next reading.
// The weekly window runs on its usual rate, over 72 hours (27.11: the recent
// one made a run of work read as the whole week's pace).
function forecasts(windows: readonly LimitWindow[], t: number, ended: readonly LimitWindow[] = [], weeks: readonly LimitWindow[] = []) {
  return Object.keys(WINDOWS)
    .map(kind => windows.find(w => w.kind === kind))
    .filter((w): w is LimitWindow => w !== undefined && w.resetsAt > t)
    .map(w => {
      const prev = ended.find(p => p.kind === w.kind)
      return w.kind === 'seven_day' ? forecastOf(w, t, usualRate(w, prev, t), { prev, weeks }) : forecastOf(w, t)
    })
    .filter((f): f is Forecast => f !== undefined)
}

// Pace now in /pace, under the weekly window: the run's speed, today against
// the daily budget, how long such work lasts, last week; then the two charts.
function paceLines(v: PaceView, t: number, w: Words) {
  const f = v.forecast
  const lines: { key: string; text: string; tone?: string }[] = []
  const allowance = allowanceOf(f, t)
  if (v.run !== undefined) {
    const ratio = allowance > 0 ? v.run.speed / allowance : 0
    lines.push({ key: 'speed', text: w.speedNow(fmtRate(v.run.speed, w), fmtRate(ratio, w), fmtRate(allowance, w), fmtClock(v.run.start, t, w)), tone: ratio > 1 ? PACE_COLORS.caution : undefined })
  } else if (v.runUsd !== undefined) {
    lines.push({ key: 'speed', text: w.speedUsd(fmtRate(v.runUsd.perHour, w), fmtClock(v.runUsd.start, t, w)) })
  } else {
    lines.push({ key: 'speed', text: w.idle(fmtRate(allowance, w)) })
  }
  if (v.budget !== undefined) {
    const p = v.run?.pace
    const tail = v.budget.today >= v.budget.budget ? w.todayOver : p?.lastsDay ? w.todayLasts : p?.toBudget !== undefined ? w.todayLeft(fmtSpan(p.toBudget * 3_600_000, w)) : ''
    lines.push({ key: 'today', text: `${w.today(fmtPct(v.budget.today, w), fmtPct(v.budget.budget, w))}${tail}`, tone: v.budget.today >= v.budget.budget ? PACE_COLORS.out : undefined })
  }
  // One row each: joined, they outgrew the pane (27.11, live: cut at «then
  // usual pace…», the limit never shown).
  const p = v.run?.pace
  if (p !== undefined) {
    const even = p.toEven === 0 ? w.evenPast : p.toEven !== undefined ? w.evenIn(fmtSpan(p.toEven * 3_600_000, w)) : undefined
    if (even !== undefined) lines.push({ key: 'even', text: even })
    if (p.toWeek !== undefined) lines.push({ key: 'week', text: w.weekIn(fmtSpan(p.toWeek * 3_600_000, w)) })
    if (p.toLimit !== undefined) lines.push({ key: 'limit', text: w.limitIn(fmtSpan(p.toLimit * 3_600_000, w)) })
    else if (p.lastsReset) lines.push({ key: 'limit', text: w.limitLasts })
  }
  if (v.vsLastWeek !== undefined) {
    const d = v.vsLastWeek.diff
    lines.push({ key: 'last-week', text: w.vsLastWeek(`${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtPct(Math.abs(d), w)}`, fmtPct(v.vsLastWeek.then, w)) })
  }
  return { lines, allowance }
}

// Today's row in the week by day (owner 18.12): the weekly window's own hue.
const TODAY_TONE = 'rgb(129,140,248)'
const CHART_TONE: Record<ChartCell['tone'], string | undefined> = { above: PACE_COLORS.caution, below: undefined, none: undefined, mark: 'rgb(129,140,248)' }

// An agent loop's turn started: list it among the turn's agents, as the
// engine's roster names it. Its model comes with its first request.
async function noteAgent($: EngineInterface, id: string) {
  if ((await read($, turnAgents) ?? []).some(a => a.id === id)) return
  const info = (await $.agent.list()).find(a => a.id === id)
  if (info === undefined) return
  const agent: TurnAgent = { id, type: info.type, description: info.description, ...(info.name === undefined ? {} : { name: info.name }) }
  await update($, turnAgents, (prev: TurnAgent[]) => (prev.some(a => a.id === id) ? prev : [...prev, agent]))
}

// An agent's first request: its model on its row in /pace, and a warning when
// that is a smaller family than its definition names. Once per agent of this
// load (`announced`): a resumed one, or a teammate's next turn, is not warned
// about again.
async function noteModel($: EngineInterface, id: string, model: string, announced: Set<string>, warn: { interactive: boolean; language: unknown }) {
  if (announced.has(id)) return
  announced.add(id)
  await noteAgent($, id)
  await update($, turnAgents, (prev: TurnAgent[]) => prev.map(a => (a.id === id ? { ...a, model } : a)))
  const agent = ((await read($, turnAgents)) ?? []).find(a => a.id === id)
  // A fork runs on its parent's model, whatever its type's definition says.
  if (agent === undefined || agent.type === 'fork' || !warn.interactive) return
  try {
    const below = belowDefinition(model, await definitionModel($, agent.type))
    if (below !== undefined) {
      const w = await wordsFor($, warn.language)
      $.ui.toast(w.agentBelow(agent.name ?? agent.type, below.is, below.want), { timeoutMs: 10_000 })
    }
  } catch {
    // A definition that cannot be read: nothing to hold the agent to.
  }
}

export const register: Register = (on, options) => {
  creditPaths = creditPathsOf(options.creditJournals)
  limitsPath = typeof options.limitsFile === 'string' ? options.limitsFile.trim() : ''
  // A headless run (claude -p, a scripted session) shows no line, so it writes
  // no file for one. Kept by the module, not in $.state: a /clear starts the
  // session's state over under a new id and raises no session.start, while the
  // module and the process it runs in go on; a reload raises session.start again.
  let interactive = false
  // Agents whose model this load has seen, by id: a resumed one, or a
  // teammate's next turn, is not warned about again.
  const announced = new Set<string>()


  // Claude Code 2.1.333 raises session.state (busy, waiting, idle). Heard through
  // the glob: an engine before it refuses the whole module when `on` names an
  // event it lacks (20.11, agent.report), but takes the glob and never raises
  // the event. A session ending clears its wait.
  on('session.*', async ($, e, next) => {
    const event = (next as { event?: unknown }).event
    // A /clear, a resume, a branch: the conversation swapped, its state new.
    // The timer starts again on it, and an open /pace gets its figures back.
    if (event === 'session.load') {
      const result = await next(e)
      if (typeof (result as { id?: unknown }).id === 'string') {
        try {
          startRefresh($, refreshSecondsOf(options.refresh), interactive)
          await keepPane($)
        } catch {
          // The tick or the turn after it fills the pane.
        }
      }
      return result
    }
    if (event === 'session.state') await recordWait($, interactive, e as { status?: unknown; waitingFor?: unknown })
    else if (event === 'session.end' && waitingNow !== undefined) await recordWait($, interactive, { status: 'idle' })
    return next(e)
  })

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    // Versions before 0.8.0 kept the last turn on the mod's own status line.
    $.ui.status(undefined)
    interactive = e.isInteractive
    fleetAt = -Infinity
    speedFor = { interactive: e.isInteractive, language: options.language }
    interactive_ = e.isInteractive
    ledgerAt = -Infinity
    await loadLedger($, ledgerOn(options.ledger), true)
    const rowAsked = e.isInteractive && e.surface === 'terminal' && (await drawsStatusRow($))
    const onRow = rowAsked && (await turnShown($))
    await update($, rowDrawn, () => onRow)
    const own = rowAsked && !namesCommand(((await $.settings.read()) as Record<string, unknown>).statusLine)
    await update($, ownLineOn, () => own)
    const fresh = await readClaudeLang($)
    await update($, claudeLang, () => fresh)
    const w = await wordsFor($, options.language)
    await $.command.register({ name: 'pace', description: w.command, argumentHint: w.commandHint })
    isFirst = rowAsked && (await firstSession($))
    await loadLimits($)
    const u = await $.session.usage()
    const current = figuresOf(u)
    await update($, now, () => current)
    await noteCache($, u)
    await recordLimits($, u.rateLimits, false)
    await writeWeek($)
    // A reload (a new language, say) keeps the state: show the last turn again.
    await showTurn($, options.language, interactive)
    startRefresh($, refreshSecondsOf(options.refresh), interactive)
    await runOwnLine($)
    return result
  })

  // turn.start fires for a subagent's or teammate's run too (Claude Code 2.1.299);
  // one started mid-turn must not restart the main loop's count.
  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) {
      const r = await next(e)
      try {
        await noteAgent($, e.agentId)
      } catch {
        // The mod only watches: an agent it cannot list is left out of /pace.
      }
      return r
    }
    // Nothing measured yet in this session's state (the first turn after a
    // /clear): the engine's own figures are the turn's start.
    const current = (await read($, now)) ?? figuresOf(await $.session.usage())
    await update($, now, () => current)
    await update($, base, () => current)
    await update($, turnSeconds, () => null)
    await update($, turnAgents, () => [])
    await update($, turnTokens, () => null)
    // The record gets a sample as the turn starts, its cost as the last turn
    // left it: a lull between turns is no spend, and the first turn after it
    // is spent from its own start, not over the lull (R-Sl1, 05.12).
    await recordFleet($, interactive)
    startRefresh($, refreshSecondsOf(options.refresh), interactive)
    await keepPane($)
    return next(e)
  })

  // An agent's first request: the model it runs on, for /pace, and a warning
  // when that is a smaller family than its definition names. Read here, not
  // at agent.spawn: a mod on agent.spawn keeps Code Mode off in the session
  // (Claude Code 2.1.323). The step itself goes on untouched.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId === undefined) {
      mainModelId = e.model
      mainEffort = typeof e.effort === 'string' ? e.effort : undefined
    }
    if (e.agentId !== undefined && e.index === 0) {
      try {
        await noteModel($, e.agentId, e.model, announced, { interactive, language: options.language })
      } catch {
        // The mod only watches: whatever fails in it, the request goes as it was.
      }
    }
    const result = yield* next(e)
    // The request has been answered: the roster now holds what it carried.
    if (e.agentId !== undefined) {
      try {
        await recordAgents($, interactive)
      } catch {
        // No file: the rows keep the effort as set.
      }
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const used = tokensOf(e.usage)
    if (e.agentId === undefined) {
      const seconds = Math.round(e.durationMs / 1000)
      await update($, turnSeconds, () => seconds)
      await update($, turnTokens, () => used ?? null)
      await showTurn($, options.language, interactive)
      await recordFleet($, interactive)
      await runOwnLine($)
    } else if (used !== undefined) {
      // An agent of this turn ended (a teammate, a turn of its own): its tokens
      // count toward the turn, also when it ends after the main loop did.
      const agentId = e.agentId
      const agents = await read($, turnAgents)
      if (agents.some(a => a.id === agentId)) {
        await update($, turnAgents, (prev: TurnAgent[]) => prev.map(a => (a.id === agentId ? { ...a, tokens: (a.tokens ?? 0) + used } : a)))
        await showTurn($, options.language, interactive)
      }
    }
    return next(e)
  })

  // Pushed after each main-loop turn and when a limit window moves a point.
  on('session.measure', async ($, e, next) => {
    const current = figuresOf(e)
    await update($, now, () => current)
    await noteCache($, e)
    if (e.changed.includes('rateLimits')) {
      await recordLimits($, e.rateLimits, true)
      await writeWeek($)
      await notifyEarly($, options.language, interactive)
    }
    if (e.changed.includes('context') && (await read($, paneOpen))) await loadContext($, 100)
    // A measurement after the turn ended still counts toward it.
    await showTurn($, options.language, interactive)
    if (e.changed.includes('cost')) {
      await recordFleet($, interactive)
      await recordLedger($, ledgerOn(options.ledger))
      await recordProjects($)
    }
    // Other sessions' spend too, while /pace is open.
    if (await read($, paneOpen)) {
      await loadProjects($)
      await loadCredits($)
    }
    await loadLedger($, ledgerOn(options.ledger))
    await freshFleet($)
    if (e.changed.includes('rateLimits')) await measureK($)
    await writeSpeed($)
    // The context and the limits are measured after the turn ends: the line again.
    if (e.changed.includes('context') || e.changed.includes('rateLimits')) await runOwnLine($)
    return next(e)
  })

  on('command.run', { command: 'pace' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const columns = e.presentation.columns ?? 100
    // /pace credits …: the API credits, a command of its own (credits.ts).
    const words = arg.split(/\s+/)
    // /pace line: an answer in the transcript, the pane left as it is. No line on
    // the screen yet: nothing was explained, the first session's hint stays.
    if (arg === 'line') {
      const w = await wordsFor($, options.language)
      const text = await legendText($, w)
      if (text !== w.legendNone) isFirst = false
      return { text }
    }
    isFirst = false
    if (words[0] === 'credits') {
      const text = await creditsCommand($, words.slice(1), await wordsFor($, options.language))
      if (!(await read($, paneOpen))) await openPane($, columns)
      return { text }
    }
    if (arg !== '') {
      const parsed = paceArgs(arg)
      if (parsed === undefined) return { text: (await wordsFor($, options.language)).languageUsage }
      const texts: string[] = []
      let isSet = false
      // The language first, so the refresh answers in the one just set.
      let lang: unknown = options.language
      if (parsed.lang !== undefined) {
        const set = await setLanguage($, parsed.lang, options.language)
        texts.push(set.text)
        if (set.isSet) {
          isSet = true
          lang = parsed.lang
        }
      }
      if (parsed.seconds !== undefined) {
        const set = await setRefresh($, parsed.seconds, lang)
        texts.push(set.text)
        // Started now; the reload the change brings starts it again the same way.
        if (set.seconds !== undefined) {
          startRefresh($, set.seconds, interactive)
          isSet = true
        }
      }
      // A parameter that took also opens the pane, if closed; it never closes it.
      if (isSet && !(await read($, paneOpen))) await openPane($, columns)
      return { text: texts.join(' · ') }
    }
    if (await read($, paneOpen)) {
      paneShown = false
      await $.ui.close({ id: PANE })
      await update($, paneOpen, () => false)
      return {}
    }
    await openPane($, columns)
    return {}
  })

  // Claude Code's language changed in /config: the words follow at the next draw.
  on('config.set', { key: 'language' }, async ($, e, next) => {
    const result = await next(e)
    if ('value' in result) await update($, claudeLang, () => langFrom(result.value))
    return result
  })

  // Closed by the person (Esc, ctrl+x x): the next /pace opens it again.
  on('ui.close', async ($, e, next) => {
    if (e.id === PANE) {
      paneShown = false
      await update($, paneOpen, () => false)
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const t = await $.clock.now()
    const width = Math.max(30, e.props.bodyColumns)
    const fs = forecasts(await read($, limits), t, await read($, previous), await read($, weeksKept))
    const weekly = await weekView($, t)
    const ledger = await read($, ledgerHours)
    const kNow = await read($, paceK)
    const weekWindow = (await read($, limits)).find(x => x.kind === 'seven_day')
    const weekBefore = (await read($, previous)).find(x => x.kind === 'seven_day')
    const ctx = await read($, context)
    const fleetView = await read($, fleet)
    const selfId = fleetView === null ? undefined : await $.session.id().catch(() => undefined)
    const w = await wordsFor($, options.language)
    // The bar takes what the longest row's words leave, so no row wraps: a
    // wrapped row squeezes cells out of the bar (23.10: the weekly ┃ and a
    // lone · on a line of their own).
    const rowText = (f: Forecast) => `${labelOf(f, w)}   ${w.usedOfTime(fmtPct(f.used, w), fmtPct(f.elapsed, w))}${paceWords(f, w)}`.length
    const barWidth = Math.min(40, Math.max(10, width - Math.max(0, ...fs.map(rowText)) - 1))

    // Pace now and the two charts, under the weekly window.
    const chartWidth = Math.max(10, Math.min(48, width - 16))
    const chartRow = (key: string, label: string, cells: readonly ChartCell[], note: string) => (
      <Box key={key}>
        <Text dimColor>{`   ${label.padEnd(8)}`}</Text>
        {cells.map((c, i) => (
          <Text key={`${key}-${i}`} color={CHART_TONE[c.tone]}>
            {c.char}
          </Text>
        ))}
        <Text dimColor wrap="truncate-end">{`  ${note}`}</Text>
      </Box>
    )
    const paceRows = (v: PaceView, win: LimitWindow) => {
      const { lines, allowance } = paceLines(v, t, w)
      const hours = hourChart(win, t, Math.min(24, chartWidth), allowance, ledger ?? undefined, kNow ?? undefined)
      return [
        ...lines.map(l => (
          <Text key={`pace-${l.key}`} color={l.tone} wrap="truncate-end">
            {`   ${l.text}`}
          </Text>
        )),
        // A blank row between the pace lines, the charts and the week by day
        // (owner 18.12).
        <Text key="gap-charts"> </Text>,
        chartRow('chart-week', w.weekChart, weekChart(win, t, chartWidth), ''),
        chartRow('chart-hours', '24', hours.cells, w.hourChart(fmtRate(hours.top, w))),
        <Text key="gap-days"> </Text>,
        ...dayRows(win),
      ]
    }

    // The week by day (owner 18.12): each day's spend against its even share,
    // the share marked ┊ where the spend stops short; the same day last week.
    const dayRows = (win: LimitWindow) => {
      const days = daySpends(win, t)
      if (days.length === 0) return []
      const span = WINDOWS[win.kind]!.ms
      const before = weekBefore !== undefined && weekBefore.resetsAt > win.resetsAt - span - span ? daySpends(weekBefore, weekBefore.resetsAt - 1) : []
      const lastWeek = (start: number) => before.find(d => Math.abs(d.start + span - start) < 60 * 60_000)?.spent
      // The bar's scale is this week's alone: last week's busiest day (53 on
      // 14.12) left this week's bars a sliver in a wide empty field (owner 18.12).
      const top = Math.max(1, ...days.flatMap(d => [d.spent ?? 0, d.share ?? 0]))
      const shares = days.filter(d => d.future && d.share !== undefined).map(d => d.share!)
      const level = shares.length === 0 ? undefined : Math.max(...shares).toFixed(1).replace('.', w.decimal)
      const head = (
        <Text key="days-head" dimColor wrap="truncate-end">
          {`   ${w.byDay(`${String(DAY_HOUR).padStart(2, '0')}:00`, level)}`}
        </Text>
      )
      const rows = days.map(d => {
          const at = new Date(d.start)
          const label = `${w.days[at.getDay()]} ${String(at.getDate()).padStart(2, '0')}.${String(at.getMonth() + 1).padStart(2, '0')}`
          // One decimal everywhere in the block (owner 18.12: «13 %» hid 12.5).
          const pct = (n: number) => n.toFixed(1).replace('.', w.decimal)
          let note = ''
          if (d.spent !== undefined) {
            note = d.share !== undefined ? w.dayOf(pct(d.spent), pct(d.share)) : w.dayPct(pct(d.spent))
            if (d.partial) note += ` (${w.dayPartial})`
            if (d.share !== undefined && d.spent > d.share) note += w.dayOver
            else if (d.open && d.share !== undefined) note += w.dayLeft(pct(d.share - d.spent))
          } else if (d.future && d.share !== undefined) note = w.dayShare(pct(d.share))
          const was = lastWeek(d.start)
          if (was !== undefined) note += ` · ${w.dayLastWeek(pct(was))}`
          return { d, label, note }
        })
      // The bar takes what the longest row's words leave, 6 to 14 cells, so no
      // row wraps (18.12: today's row wrapped into a blank line under it).
      const cells = Math.max(6, Math.min(14, width - 13 - 2 - Math.max(0, ...rows.map(r => r.note.length)) - 1))
      // Runs of one tone as one Text each: fewer pieces for the layout to place.
      const runs = (list: readonly ChartCell[]) => {
        const out: { text: string; tone: ChartCell['tone'] }[] = []
        for (const c of list) {
          const last = out[out.length - 1]
          if (last !== undefined && last.tone === c.tone) last.text += c.char
          else out.push({ text: c.char, tone: c.tone })
        }
        return out
      }
      return [
        head,
        ...rows.map(({ d, label, note }) => (
          <Box key={`day-${d.start}`}>
            <Text dimColor={d.future} color={d.open ? TODAY_TONE : undefined} weight={d.open ? 'semibold' : undefined}>{`   ${label.padEnd(10)}`}</Text>
            {runs(dayCells(d.spent ?? 0, d.share, top, cells)).map((r, i) => (
              <Text key={`day-${d.start}-${i}`} color={CHART_TONE[r.tone]}>
                {r.text}
              </Text>
            ))}
            <Text dimColor={d.future} color={d.open ? TODAY_TONE : undefined} wrap="truncate-end">{`  ${note}`}</Text>
          </Box>
        )),
      ]
    }

    const limitRows = fs.map(f => {
      const forecastTone = forecastColor(f)
      return (
        <Box key={f.kind} flexDirection="column">
          <Box>
            <Text weight="semibold">{`${labelOf(f, w)} `}</Text>
            {limitBar(f, barWidth).map((c, i) => (
              <Text key={`cell-${i}`} color={c.color}>
                {c.char}
              </Text>
            ))}
            <Text>{`  ${w.usedOfTime(fmtPct(f.used, w), fmtPct(f.elapsed, w))}`}</Text>
            <Text color={paletteOf(f).word} weight="semibold">
              {paceWords(f, w)}
            </Text>
          </Box>
          <Text color={forecastTone} dimColor={forecastTone === undefined} wrap="truncate-end">
            {`   → ${forecastWords(f, t, w)}`}
          </Text>
          {f.kind === 'seven_day' && weekly !== undefined && weekWindow !== undefined ? paceRows(weekly, weekWindow) : null}
        </Box>
      )
    })

    const contextRows =
      ctx === null
        ? [<Text key="ctx-none" dimColor>{w.noContext}</Text>]
        : [
            <Box key="ctx-head">
              <Text weight="semibold">{`${w.context}  `}</Text>
              <Text>{w.contextOf(fmtTokens(ctx.total, w), fmtTokens(ctx.max, w), `${ctx.percent}`)}</Text>
            </Box>,
            <Box key="ctx-bar">
              {layoutBar(ctx.slices, ctx.max, width - 2).map((s, i) =>
                s.dim ? (
                  <Text key={`seg-${i}`} dimColor>
                    {s.char.repeat(s.cells)}
                  </Text>
                ) : (
                  <Text key={`seg-${i}`} color={s.color}>
                    {s.char.repeat(s.cells)}
                  </Text>
                ),
              )}
            </Box>,
            ...legendLines(ctx, width, w).map((line, i) => (
              <Box key={`legend-${i}`}>
                {line.map(item => (
                  <Box key={item.name}>
                    {item.color === undefined ? <Text dimColor>■ </Text> : <Text color={item.color}>■ </Text>}
                    <Text>{`${item.name} `}</Text>
                    <Text weight="semibold">{fmtTokens(item.tokens, w)}</Text>
                    <Text dimColor>{` ${fmtPct((item.tokens / ctx.max) * 100, w)}%   `}</Text>
                  </Box>
                ))}
              </Box>
            )),
          ]

    // The fleet: read when /pace opened and after each measurement since.
    const fleetLines =
      fleetView === null
        ? undefined
        : fleetText(fleetOf(fleetView.records, new Map(Object.entries(fleetView.lines)), t, fleetView.windowStart, selfId), t, w)
    const fleetRows =
      fleetLines === undefined
        ? []
        : [
            <Text key="fleet-head" weight="semibold" wrap="truncate-end">
              {fleetLines.head}
            </Text>,
            ...fleetLines.rows.map((r, i) => (
              <Text
                key={`fleet-${i}`}
                weight={r.self || r.top || r.waits ? 'semibold' : undefined}
                color={r.waits ? PACE_COLORS.out : r.cold ? PACE_COLORS.caution : r.top ? PACE_COLORS.out : undefined}
                wrap="truncate-end"
              >
                {r.text}
              </Text>
            )),
            <Text key="fleet-gap"> </Text>,
          ]

    // The agents the last turn started, each a press away from its transcript.
    const agents = await read($, turnAgents)
    let infos = new Map<string, AgentInfo & RosterExtras>()
    if (agents.length > 0) {
      try {
        infos = new Map((await $.agent.list()).map(a => [a.id, a as AgentInfo & RosterExtras]))
      } catch {
        // No list (a thin client): the rows go without a status.
      }
    }
    // An agent's row: its type, the model and effort its last request carried
    // (the first request's model before Claude Code 2.1.326), its status, and
    // what it cost as /cost counts it, else the tokens of its ended turns.
    const agentText = (a: TurnAgent) => {
      const info = infos.get(a.id)
      const model = info?.lastRequest?.model ?? a.model
      const effort = info?.lastRequest?.effort
      const status = info?.status
      const usd = info?.cost?.usd
      return [
        a.type,
        model === undefined
          ? undefined
          : `${familyOf(model) ?? model}${effort === undefined ? '' : ` ⚡${typeof effort === 'number' ? fmtTokens(effort, w) : effort}`}`,
        status === undefined ? undefined : (w.agentStatus[status] ?? status),
        usd !== undefined ? fmtUsd(usd, w) : a.tokens === undefined ? undefined : w.tokens(fmtTokens(a.tokens, w)),
      ]
        .filter(p => p !== undefined)
        .join(' · ')
    }
    const agentRows =
      agents.length === 0
        ? []
        : [
            <Text key="agents-head" weight="semibold" wrap="truncate-end">
              {w.agentsHead(`${agents.length}`)}
            </Text>,
            ...agents.map(a => (
              <Button key={`agent-${a.id}`} plain onPress={() => $.ui.view({ agentId: a.id })}>
                <Text>{agentText(a)}</Text>
                <Text dimColor>{`  ${a.description}`}</Text>
              </Button>
            )),
            <Text key="agents-gap"> </Text>,
          ]

    // The week by project: who used the limit up (owner 1726 Б).
    const projectsNow = projectsView((await read($, weekProjects)) ?? undefined, weekWindow, t)
    const projectLines =
      projectsNow === undefined
        ? undefined
        : projectsText(
            projectsNow,
            t,
            w,
            n => fmtPct(n, w),
            (at, from) => fmtClock(at, from, w),
          )
    const projectRows =
      projectLines === undefined
        ? []
        : [
            <Text key="projects-head" weight="semibold" wrap="truncate-end">
              {projectLines.head}
            </Text>,
            ...projectLines.rows.map((r, i) => (
              <Text key={`project-${i}`} wrap="truncate-end">
                {r}
              </Text>
            )),
            <Text key="projects-gap"> </Text>,
          ]

    // API credits (owner «3154 Г»): only once a reading was typed.
    const credits = await read($, creditsNow)
    const creditLines =
      credits === null ? undefined : creditsText(creditsView(credits.reading, credits.rows, t), t, w, n => fmtUsd(n, w), ms => fmtSpan(ms, w))
    const creditRows =
      creditLines === undefined
        ? []
        : [
            <Text key="credits-head" weight="semibold" wrap="truncate-end">
              {creditLines.head}
            </Text>,
            ...creditLines.rows.map((r, i) => (
              <Text key={`credits-${i}`} dimColor wrap="truncate-end">
                {`   ${r}`}
              </Text>
            )),
            <Text key="credits-gap"> </Text>,
          ]

    // Other subscriptions (owner 18.12, «3204 А»): only with the option set
    // and its file there.
    const limitsRaw = await readLimits($, t)
    const limitsFile = limitsRaw === undefined ? undefined : parseLimitsFile(limitsRaw)
    const others = limitsFile === undefined ? [] : otherRows(limitsFile.windows, t)
    const pct1 = (n: number) => n.toFixed(1).replace('.', w.decimal)
    const otherNote = (r: OtherRow) => {
      const reset = r.resetsAt === undefined ? '—' : fmtClock(r.resetsAt, t, w)
      if (r.paused !== undefined) return w.otherPaused(fmtClock(r.paused, t, w))
      if (r.stale) return w.otherStale(reset)
      if (r.kind === 'note' || r.used >= 100) return w.otherReached(reset)
      // An old reading: its age first, then what was left (owner 20.12, «3352 В»).
      if (r.old) return w.otherOld(w.ago(fmtSpan(t - r.at, w)), pct1(100 - r.used), reset)
      // What is left, as GPT's and Antigravity's own windows show it; the bar
      // still fills with what is used (owner 19.12, «3258 А»).
      let text = w.otherLeft(pct1(100 - r.used), reset)
      if (r.share !== undefined) text += w.otherShare(r.today === undefined ? undefined : pct1(r.today), pct1(r.share))
      if (t - r.at >= OLD_READING) text += w.otherAt(fmtSpan(t - r.at, w))
      return text
    }
    const otherBlock =
      others.length === 0
        ? []
        : [
            <Text key="others-head" weight="semibold" wrap="truncate-end">
              {w.othersHead(limitsFile?.updated === undefined ? undefined : w.ago(fmtSpan(t - limitsFile.updated, w)))}
            </Text>,
            ...others.map(r => {
              // «Google AI Pro» from agy, «google-ai-pro» from the hub's manual entry (21.12): one plan.
              const planKey = r.plan?.toLowerCase().replace(/[-_]+/g, ' ')
              const plan = planKey === undefined ? undefined : (PLAN_NAMES[planKey] ?? planKey)
              const name = [providerName(r.provider, r.key), plan, w.otherKind(r.kind)].filter(x => x !== undefined && x !== '').join(' · ')
              // Dim and without a bar: no reading since the reset, an old reading
              // (a used-up limit stays used up, so it keeps its bar), a paused window.
              const quiet = r.stale || r.paused !== undefined || (r.old && r.kind !== 'note' && r.used < 100)
              const cells = quiet ? [] : dayCells(Math.min(r.used, 100), r.elapsed, 100, 10)
              return (
                <Box key={`other-${r.key}`}>
                  <Text dimColor={quiet}>{`   ${name.padEnd(16)}`}</Text>
                  {cells.map((c, i) => (
                    <Text key={`other-${r.key}-${i}`} color={CHART_TONE[c.tone]}>
                      {c.char}
                    </Text>
                  ))}
                  <Text dimColor={quiet} wrap="truncate-end">{`${quiet ? '' : '  '}${otherNote(r)}`}</Text>
                </Box>
              )
            }),
            <Text key="others-gap"> </Text>,
          ]

    return (
      <Box flexDirection="column">
        {limitRows.length > 0 ? limitRows : [<Text key="no-limits" dimColor>{w.noLimits}</Text>]}
        <Text key="gap"> </Text>
        {otherBlock}
        {fleetRows}
        {projectRows}
        {creditRows}
        {agentRows}
        {contextRows}
      </Box>
    )
  })

  // The quiet layer: dim at the end of the hint line (`? for shortcuts`), drawn
  // by the terminal only. The band stays for what needs action; this one says
  // what the line's ⇡ says, with the forecast, and where to look. In shell mode
  // (after `!`, Claude Code 2.1.345+) the line is about the command being typed,
  // so the word steps aside; older engines never set the flag.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    if (e.props.isShellMode === true) return next(e)
    const t = await $.clock.now()
    const w = await wordsFor($, options.language)
    const parts = forecasts(await read($, limits), t, await read($, previous), await read($, weeksKept))
      .map(f => hintOf(f, t, w))
      .filter((p): p is string => p !== undefined)
    // A narrow terminal cuts the tail: a newcomer's word goes ahead of the figures.
    if (isFirst) parts.unshift(w.hintFirst)
    else if (parts.length > 0) parts.push('/pace')
    // The price of the message being typed comes first; a turn under way has paid it.
    // What stands before it in the row: the mode's pill, the engine's line, another mod's word.
    // A line not handed counts as empty: a throw here would take every word of the hint down.
    const line = e.props.hint ?? ''
    const pill = line.startsWith('?') ? 0 : HINT_PILL
    const before = [line, e.props.tail ?? ''].filter(s => s !== '').reduce((n, s) => n + widthOf(s) + HINT_SEP, pill)
    const room = rowColumns - HINT_EDGE - before
    const cold = e.props.isWorking ? undefined : coldHint(await read($, mainCache), t, await read($, paceK), weightAt(t), w, room)
    if (cold !== undefined) {
      // The rest only while it fits whole: a longer tail costs the price its last sign, given to "…".
      const rest = parts.splice(0)
      parts.push(cold)
      for (const p of rest) {
        if (widthOf([...parts, p].join(' · ')) > room) break
        parts.push(p)
      }
    }
    if (parts.length === 0) return next(e)
    const mine = parts.join(' · ')
    // Another mod's word stays first.
    const tail = e.props.tail === undefined || e.props.tail === '' ? mine : `${e.props.tail} · ${mine}`
    return next({ ...e, props: { ...e.props, tail } })
  })

  // The status line row, asked by Claude Code 2.1.332+ in a terminal whether or
  // not the settings name a `statusLine` command (owner «1312 В», 25.11): the
  // last turn goes on it here, not through the line's file. Whether it does is
  // settled at session start (`rowDrawn`): drawing is pure, a render hook may
  // not write state. Older engines have no such component and never ask; their
  // types have none either, hence the local type.
  // @ts-ignore StatusLine is new in Claude Code 2.1.332's types
  on('ui.render', { component: 'StatusLine' }, async ($: EngineInterface, e: StatusLineEvent, next: (e: StatusLineEvent) => unknown) => {
    try {
      rowColumns = e.props.columns
      // No command draws the row: the line the mod ran stands in for one.
      const own = e.props.text === null && !e.props.isManaged && (await read($, ownLineOn)) ? await read($, ownLineText) : null
      const text = own ?? e.props.text
      rowText = text
      const turn = await read($, turnText)
      if (turn === null || !(await read($, rowDrawn))) return own === null ? next(e) : next({ ...e, props: { ...e.props, text } })
      return next({ ...e, props: { ...e.props, text: withTurn(text, turn, e.props.columns) } })
    } catch {
      return next(e)
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, now)
    const needsCompact = (current?.ctx ?? 0) >= COMPACT_AT && !e.props.isWorking
    const t = await $.clock.now()
    const warnings = forecasts(await read($, limits), t, await read($, previous), await read($, weeksKept)).filter(runsOutEarly)
    // While a run is on: today's budget spent, or spent within 3 hours of such work.
    const pace = (await weekView($, t))?.run?.pace
    const budgetNear = pace?.toBudget !== undefined && pace.toBudget < 3 ? pace.toBudget : undefined
    if (e.props.hasSurvey || (await read($, isHidden)) || (!needsCompact && warnings.length === 0 && budgetNear === undefined)) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    const w = await wordsFor($, options.language)
    // The band is shared: what the mods after this one draw goes under ours.
    const theirs = await next(e)

    return (
      <Box flexDirection="column">
        <Box>
          {warnings.length > 0 ? (
            <Button
              key="pace"
              hotkey="p"
              plain
              onPress={async () => {
                if (!(await read($, paneOpen))) await openPane($, e.props.bodyColumns)
              }}
            >
              {warnings.map(f => (
                <Text key={`warn-${f.kind}`} color={toneOf(f)}>
                  {`${warningOf(f, t, w)}  `}
                </Text>
              ))}
            </Button>
          ) : null}
          {budgetNear !== undefined ? (
            <Button
              key="budget"
              plain
              onPress={async () => {
                if (!(await read($, paneOpen))) await openPane($, e.props.bodyColumns)
              }}
            >
              <Text color={budgetNear === 0 ? 'red' : 'yellow'}>{`${budgetNear === 0 ? w.bandOver : w.bandBudget(fmtSpan(budgetNear * 3_600_000, w))}  `}</Text>
            </Button>
          ) : null}
          {needsCompact ? (
            <Button
              key="compact"
              label={`${w.compact} (${w.ctx} ${current?.ctx}%)`}
              hotkey="c"
              variant="primary"
              onPress={async () => {
                await $.session.compact()
              }}
            />
          ) : null}
          <Button key="hide" label="×" plain role="dismiss" onPress={() => update($, isHidden, () => true)} />
        </Box>
        {theirs}
      </Box>
    )
  })

  // The agent rows under the prompt, drawn as the line's subagent-statusline.sh
  // draws them, where no `subagentStatusLine` command does: Claude Code 2.1.323
  // dropped that setting, and 2.1.326 brought it back "deprecated in favor of
  // mods". With the setting on, the script's row stands, and the mod draws
  // nothing even before it lands (its first ask comes with no body). The types
  // of 2.1.325 have no AgentRow, and the fleet runs both: the call is checked
  // against 2.1.326+ only (the engine takes `on` only as a literal call), and
  // the props are read through a local type.
  // @ts-ignore AgentRow is new in Claude Code 2.1.326's types
  on('ui.render', { component: 'AgentRow' }, async ($: EngineInterface, e: AgentRowEvent, next: (e: AgentRowEvent) => unknown) => {
    if (e.props.body !== undefined) return next(e)
    try {
      const body = await agentBody($, e.props, options.language)
      return next(body === undefined ? e : { ...e, props: { ...e.props, body } })
    } catch {
      return next(e)
    }
  })
}

// --- Agent rows: the line's subagent rows, drawn by the mod (rows.ts). -------

type AgentRowProps = {
  id: string
  name?: string
  type?: string
  description?: string
  label?: string
  taskStatus?: string
  model?: string
  effort?: string | number
  contextWindowSize?: number
  tokenCount?: number
  tokenSamples?: readonly number[]
  startTime?: number
  lastRequest?: { effort?: string | number }
  columns?: number
  body?: string
  isHidden?: boolean
}
type AgentRowEvent = { props: AgentRowProps }

// Definitions are read again at most every DEFS_TTL ms: a row is asked every
// five seconds for each agent.
const DEFS_TTL = 10_000
let defsCache: { at: number; root: string; defs: Record<string, AgentDef> } | undefined

// Every definition's model and effort by `name:` (else the file name): the
// user's, then the project's, which win, as definitionModel reads them.
async function readDefinitions($: EngineInterface) {
  const t = await $.clock.now()
  const root = (await $.session.root()).replace(/[\/]+$/, '')
  if (defsCache !== undefined && defsCache.root === root && t - defsCache.at < DEFS_TTL) return defsCache.defs
  const home = await $.env.get('HOME')
  const claudeDir = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? (home === undefined || home === null ? undefined : `${home}/.claude`)
  const defs: Record<string, AgentDef> = {}
  for (const dir of [claudeDir === undefined ? undefined : `${claudeDir}/agents`, `${root}/.claude/agents`]) {
    if (dir === undefined || !(await $.fs.exists(dir))) continue
    for (const f of await $.fs.list(dir)) {
      if (f.kind !== 'file' || !f.name.endsWith('.md')) continue
      const d = parseDefinition(await $.fs.read(`${dir}/${f.name}`), f.name)
      if (d !== undefined) defs[d.name] = { model: d.model, effort: d.effort }
    }
  }
  defsCache = { at: t, root, defs }
  return defs
}

async function agentBody($: EngineInterface, p: AgentRowProps, option: unknown) {
  if (typeof p.model !== 'string' || p.model === '') return undefined
  const settings = (await $.settings.read()) as Record<string, unknown>
  if (drawsRows(settings.subagentStatusLine)) return undefined
  // Each name spelled out: the engine lists what a module reads, so `$.env.get`
  // takes literals only. The knobs are rows.ts's ROW_KNOBS.
  const env: Record<string, string | null | undefined> = {
    STATUSLINE_SHOW_EFFORT_CHECK: await $.env.get('STATUSLINE_SHOW_EFFORT_CHECK'),
    STATUSLINE_SHOW_MODEL_CHECK: await $.env.get('STATUSLINE_SHOW_MODEL_CHECK'),
    STATUSLINE_SUBAGENT_BAR_LEN: await $.env.get('STATUSLINE_SUBAGENT_BAR_LEN'),
    STATUSLINE_SUBAGENT_SPARK_LEN: await $.env.get('STATUSLINE_SUBAGENT_SPARK_LEN'),
    STATUSLINE_SUBAGENT_NAME_MAX: await $.env.get('STATUSLINE_SUBAGENT_NAME_MAX'),
    STATUSLINE_CTX_WARN: await $.env.get('STATUSLINE_CTX_WARN'),
    STATUSLINE_CTX_CRIT: await $.env.get('STATUSLINE_CTX_CRIT'),
    STATUSLINE_LANG: await $.env.get('STATUSLINE_LANG'),
    CLAUDE_CODE_SUBAGENT_EFFORT: await $.env.get('CLAUDE_CODE_SUBAGENT_EFFORT'),
  }
  const w = WORDS[rowLangFrom(env.STATUSLINE_LANG, option, settings.language)]
  return agentRow(
    {
      id: p.id,
      name: p.name,
      type: p.type,
      description: p.description,
      label: p.label,
      taskStatus: p.taskStatus,
      model: p.model,
      effort: p.effort,
      sent: p.lastRequest?.effort,
      contextWindowSize: p.contextWindowSize,
      tokenCount: p.tokenCount,
      tokenSamples: p.tokenSamples,
      startTime: p.startTime,
    },
    {
      now: (await $.clock.now()) / 1000,
      cols: p.columns ?? 0,
      units: { h: w.h, m: w.m, s: w.s, inherit: w.inherit },
      defs: await readDefinitions($),
      ...settingsFacts(settings, env.CLAUDE_CODE_SUBAGENT_EFFORT),
      ...knobsFrom(env),
    },
  )
}

type LegendItem = { name: string; tokens: number; color?: string }

// The breakdown's rows as /context lists them, packed into lines that fit.
function legendLines(ctx: ContextView, width: number, w: Words): LegendItem[][] {
  const nameOf = (s: ContextView['slices'][number]) => {
    if (s.kind === 'free') return w.free
    if (s.kind === 'buffer') return w.compactBuffer
    const name = s.name.toLowerCase()
    return w.categories[name] ?? name
  }
  const items: LegendItem[] = ctx.slices
    .filter(s => s.kind !== 'deferred' && s.tokens > 0)
    .map(s => ({ name: nameOf(s), tokens: s.tokens, color: s.kind === 'used' ? s.color : undefined }))
  const lines: LegendItem[][] = [[]]
  let used = 0
  for (const item of items) {
    const len = item.name.length + fmtTokens(item.tokens).length + 12
    const line = lines[lines.length - 1]!
    if (used + len > width && line.length > 0) {
      lines.push([item])
      used = len
    } else {
      line.push(item)
      used += len
    }
  }
  return lines.filter(l => l.length > 0)
}
