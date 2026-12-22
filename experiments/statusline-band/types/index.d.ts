// A reading of the figures the status line also has, kept to diff turns.
export type Figures = {
  ctx?: number
  five?: number
  usd?: number
}

// One reading of a limit window: when, and how much of it was used.
export type Point = { t: number; used: number }

// A limit window as the mod keeps it: the latest reading and its history.
// The history lives in $.store, shared by every session on the machine, since
// they all spend the same account's limits.
export type LimitWindow = {
  kind: string
  used: number
  resetsAt: number
  points: Point[]
  // Points a reset key gave back inside this window (owner 1780 А, 03.12): the
  // key returns the limit to full and leaves the reset time where it was. The
  // history is shifted down by them, so it runs on without a break and starts
  // the window at -returned; absent while no key was pressed.
  returned?: number
  // The key journal (owner 2279 В, 08.12): each key the window took and each
  // fresh answer held after one, its last entries; absent while no key was pressed.
  keys?: KeyMark[]
}

// One entry of the key journal: when, the store's figure and the answer's, the
// session the answer came to (absent where it was not known), and `held` for an
// answer far above the store soon after a key, taken for one formed before it.
export type KeyMark = {
  t: number
  from: number
  to: number
  by?: string
  held?: true
}

// One row of the context breakdown, as /context draws it.
export type ContextSlice = {
  name: string
  tokens: number
  color: string
  kind: 'used' | 'free' | 'buffer' | 'deferred'
}

export type ContextView = {
  total: number
  max: number
  percent: number
  slices: ContextSlice[]
}

// One reading of a session's cost so far, for the fleet section of /pace.
export type FleetSample = { at: number; usd: number }

// A session's record, in a file of its own in the temporary directory.
export type FleetRecord = {
  v: 1
  id: string
  project: string
  startedAt: number
  at: number
  samples: FleetSample[]
  // Present while the session waits on the person (Claude Code 2.1.333+).
  wait?: FleetWait
}

// What a session waits on, and since when: a permission prompt (or a sandbox
// request), or an answer (a question, a dialog, a proposal).
export type FleetWait = { for: 'permission' | 'answer'; since: number }

// What the pace-statusline line adds: the session's name and its prompt cache.
export type FleetLine = { name?: string; warm?: boolean; expiresAt?: number; recache?: number }

// The fleet as /pace last read it.
export type FleetView = { at: number; windowStart: number; records: FleetRecord[]; lines: Record<string, FleetLine> }

// An agent the last main turn started, as its spawn answered: for /pace.
// `tokens`: what its loop's turns used, summed, once one has ended.
// model: the agent's first request names it; absent until then.
export type TurnAgent = { id: string; type: string; description: string; name?: string; model?: string; tokens?: number }

// The week by project (hooks/projects.ts), in $.store under `pace:projects`:
// dollars each project spent in the weekly window that resets at `resetsAt`,
// counted from `since`.
export type WeekProjects = { v: 1; resetsAt: number; since: number; usd: Record<string, number> }

// API credits as /pace last read them (hooks/credits.ts): the reading typed
// with /pace credits, in $.store under `pace:credits`, and the rows of the
// journals the option `creditJournals` names (none when it names none).
export type CreditsNow = {
  reading: { v: 1; usd: number; at: number; expires?: number }
  rows?: { at: number; usd: number }[]
}

// This session's cost when it last counted for the week by project, and the
// project it counts for (hooks/projects.ts, `spendOf`).
export type Counted = { id: string; last: number; project: string }

// The main conversation's prompt cache (hooks/cold.ts): when it expires, and
// what the next message writes again once it has.
export type ColdCache = { expiresAt: number; tokens: number; ttl: '5m' | '1h'; model?: string }

declare module 'claude-code' {
  interface PluginState {
    'pace-band': {
      now: Figures | null
      base: Figures | null
      turnSeconds: number | null
      turnTokens: number | null
      isHidden: boolean
      limits: LimitWindow[]
      previous: LimitWindow[]
      // The weeks kept before `previous`, oldest first (pace-band 0.24, BL-27).
      weeksKept: LimitWindow[]
      paceK: number | null
      ledgerHours: [number, number][] | null
      context: ContextView | null
      paneOpen: boolean
      claudeLang: 'en' | 'ru' | null
      fleet: FleetView | null
      weekProjects: WeekProjects | null
      credits: CreditsNow | null
      counted: Counted | null
      mainCache: ColdCache | null
      turnAgents: TurnAgent[]
      turnText: string | null
      rowDrawn: boolean
      ownLineOn: boolean
      ownLineText: string | null
    }
  }
}
