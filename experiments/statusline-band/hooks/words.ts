// The mod's own words, in English or Russian. The `language` option picks them:
// auto (the default) follows Claude Code's `language` setting, en or ru pins one.
// `Words` is one type for both tables, so a word added to one and not the other
// fails the type check; pace.test.ts also checks that none is empty.

import type { LegendKey } from './legend'

export type Lang = 'en' | 'ru'

// Claude Code takes any language name or code ("Russian", "ru", "ru-RU"); anything
// but Russian gets the English words.
export function langFrom(language: unknown): Lang {
  return typeof language === 'string' && /^(ru|rus|russian|русский)([-_].*)?$/iu.test(language.trim()) ? 'ru' : 'en'
}

// The Russian form of a noun after a whole count: 1 токен, 2 токена, 5 токенов,
// 21 токен. A count in k or M (3,4k, 1,2M) is read as many: токенов.
function ruForm(count: string, one: string, few: string, many: string) {
  if (!/^\d+$/.test(count)) return many
  const n = Number(count) % 100
  if (n >= 11 && n <= 14) return many
  const last = n % 10
  return last === 1 ? one : last >= 2 && last <= 4 ? few : many
}

export type Words = {
  // Units of a span, and the weekdays from Sunday.
  d: string
  h: string
  m: string
  s: string
  // The decimal mark.
  decimal: string
  days: readonly string[]
  // Limit windows by the kind the engine names them.
  windows: Readonly<Record<string, string>>
  // A window against its time: used, the share of its time gone, and how far
  // the use is under or over that share, the ┃ on the bar.
  usedOfTime: (used: string, elapsed: string) => string
  toSpare: (pct: string) => string
  ahead: (pct: string) => string
  onPace: string
  limitReached: string
  noForecast: string
  // The forecast puts its condition first: at this rate (measured over the
  // last span, or the window's average), runs out or lasts.
  rateRecent: (span: string) => string
  rateWindow: string
  runsOut: (rate: string, from: string, at: string, before: string) => string
  // The week's forecast says the limit runs out, its range's low edge does not
  // (pace-band 0.24, Sl-I3): likely, not certain.
  runsOutMaybe: (rate: string, from: string, at: string, before: string) => string
  // The week's certain one: the rate a label, not a condition (editors, 15.12).
  runsOutWeek: (rate: string, from: string, at: string, before: string) => string
  lasts: (rate: string, from: string, at: string, pct: string) => string
  // The week's: its figure is the forecast's (pace-band 0.24), not rate times time.
  lastsForecast: (rate: string, from: string, at: string, pct: string) => string
  // The usual rate's source, the 72 hours (docs/PACE-SPEED-DESIGN.md), and where
  // use at the reset most likely falls: between two figures, or from one to the limit.
  rateUsual: string
  range: (lo: string, hi: string) => string
  rangeToLimit: (lo: string) => string
  // The week's first day: when the forecast comes.
  forecastSoon: (span: string) => string
  // Pace now, in /pace: the run's speed against the allowance; before K is
  // known, its dollars an hour; no run.
  speedNow: (rate: string, ratio: string, allowance: string, since: string) => string
  speedUsd: (usd: string, since: string) => string
  idle: (allowance: string) => string
  // Today against the daily budget, and how much more such work it holds.
  today: (today: string, budget: string) => string
  todayLeft: (span: string) => string
  todayOver: string
  // Such work, nonstop, keeps within today's budget to the day's end.
  todayLasts: string
  // How long such work lasts: to the even line, the week, the limit.
  evenIn: (span: string) => string
  evenPast: string
  weekIn: (span: string) => string
  limitIn: (span: string) => string
  // Such work, nonstop, keeps within the limit to the reset.
  limitLasts: string
  vsLastWeek: (diff: string, then: string) => string
  // The two charts' labels.
  weekChart: string
  hourChart: (top: string) => string
  // The week by day (owner 18.12): the heading with the hour a day starts and,
  // while days are to come, the even share of a whole working day; a day's
  // spend against its share, or alone; what today may still spend, or that it
  // went past its share; a day to come; the same day last week; a day the
  // history reaches only part of. Today is told by its colour, not a word (owner 18.12).
  byDay: (hour: string, level?: string) => string
  dayOf: (spent: string, share: string) => string
  dayPct: (n: string) => string
  dayLeft: (n: string) => string
  dayOver: string
  dayShare: (n: string) => string
  dayLastWeek: (n: string) => string
  dayPartial: string
  // Other subscriptions (owner 18.12, «3204 А»): the heading with the file's
  // age; a window's kind; what is left of it, as the provider's own window
  // says it (owner 19.12, «3258 А»), and its reset; today's share and spend
  // for a weekly window; the reading's age; a window reset since its reading;
  // a limit reached.
  othersHead: (ago: string | undefined) => string
  otherKind: (kind: string) => string
  otherLeft: (left: string, reset: string) => string
  otherShare: (spent: string | undefined, share: string) => string
  otherAt: (ago: string) => string
  otherStale: (when: string) => string
  otherReached: (reset: string) => string
  // A reading older than six hours: its age («… ago»), what was left then, the
  // reset; a quota's 5 hours while its week is used up, and the week's reset
  // (owner 20.12, «3352 В»).
  otherOld: (ago: string, left: string, reset: string) => string
  otherPaused: (reset: string) => string
  // The line's ⚡ (statusline.sh reads it from the mod's file): the run's
  // speed and its share of the allowance; how long today's budget holds.
  lineSpeed: (rate: string, ratio: string) => string
  lineLeft: (span: string) => string
  lineOver: string
  lineLasts: string
  // The band, while a run is on and today's budget is near.
  bandBudget: (span: string) => string
  bandOver: string
  noLimits: string
  context: string
  contextOf: (total: string, max: string, pct: string) => string
  noContext: string
  free: string
  compactBuffer: string
  // /context's category names, lowercased; a name not listed is shown as it comes.
  categories: Readonly<Record<string, string>>
  lastTurn: (seconds: string) => string
  // The fleet section of /pace: sessions, then what they spent in the last hour
  // and in the 5-hour window, when each last moved, and its prompt cache.
  fleetHead: (sessions: string, hour: string, window: string) => string
  justNow: string
  ago: (span: string) => string
  waitsPermission: (span: string) => string
  waitsAnswer: (span: string) => string
  cacheWarm: (until?: string) => string
  cacheCold: (tokens?: string) => string
  // The week by project in /pace (owner 1726 Б): the dollars counted this weekly
  // window, what the row percents are of, and since when when not the window's start.
  projectsHead: (usd: string) => string
  projectsOfLimit: (pct: string) => string
  projectsOfSpend: string
  projectsSince: (at: string) => string
  projectsOthers: (count: string) => string
  // The percent sign after a row's number: Russian puts a no-break space before it.
  percentSign: string
  // Dollars in the pane: English `$0.12`, Russian `0,12 $` (Redaktsiya 03.12, Я-85; owner 1732 А).
  money: (amount: string) => string
  // The agents the last main turn started, in /pace; a press opens one's transcript.
  agentsHead: (count: string) => string
  agentStatus: Readonly<Record<string, string>>
  // Said when an agent starts on a smaller model family than its definition names.
  agentBelow: (agent: string, is: string, want: string) => string
  // The agents' share of the turn's tokens, on the turn line; an agent's own, in /pace.
  agentsShare: (pct: string) => string
  // An agent row's effort when the agent takes the session's (⚡inh), as on the line.
  inherit: string
  tokens: (n: string) => string
  // The quiet word at the end of the hint line under the prompt.
  hintOut: (window: string, at: string) => string
  hintOutMaybe: (window: string, at: string) => string
  hintAhead: (window: string, pct: string, atReset?: string) => string
  // The same place, in a session whose prompt cache expired: what the next message costs (cold.ts).
  hintCold: (tokens: string, ofWeek?: string) => string
  // The same for a narrow terminal: without the share, then the size and the way out alone.
  hintColdShort: (tokens: string) => string
  hintColdLeast: (tokens: string) => string
  // The same place, in the first session after the install.
  hintFirst: string
  // /pace line: a phrase for each sign of the status line (legend.ts); no line
  // on screen; a line another tool draws.
  legend: Readonly<Record<LegendKey, string>>
  legendNone: string
  legendForeign: string
  ctx: string
  out: string
  outMaybe: string
  compact: string
  command: string
  commandHint: string
  // /pace en|ru|auto: the kit's language, set for the status line and /pace alike.
  languageNames: Readonly<Record<'auto' | Lang, string>>
  languageSet: (name: string) => string
  languageRefused: (reason: string) => string
  // /pace <seconds>: how often the band, the hint and /pace refresh while idle.
  refreshSet: (seconds: string) => string
  refreshOff: string
  refreshRefused: (reason: string) => string
  // How to use /pace: the pane, the language, the refresh, the credits.
  languageUsage: string
  // API credits in /pace (credits.ts, owner «3154 Г»): what is left, the
  // reading it comes from and its age, the spend after it by the journals, the
  // expiry, and the daily spend that uses them all by then.
  creditsHead: (usd: string) => string
  creditsReading: (usd: string, ago: string) => string
  creditsSpent: (usd: string) => string
  creditsNoJournals: string
  creditsExpires: (date: string, left: string) => string
  creditsPerDay: (usd: string) => string
  creditsExpired: string
  // What /pace credits answers: set, removed, none yet, refused, how to use it.
  creditsSet: (usd: string, date?: string) => string
  creditsOff: string
  creditsNone: string
  creditsRefused: (reason: string) => string
  creditsUsage: string
  // A day of a month (1–12), as the pane writes a date.
  date: (day: number, month: number) => string
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const RU_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

export const WORDS: Readonly<Record<Lang, Words>> = {
  en: {
    d: 'd',
    h: 'h',
    m: 'm',
    s: 's',
    decimal: '.',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    windows: { five_hour: '5h', seven_day: '7d' },
    usedOfTime: (used, elapsed) => `${used}% used · ${elapsed}% elapsed · `,
    toSpare: pct => `${pct}% under schedule`,
    ahead: pct => `${pct}% over schedule`,
    onPace: 'on schedule',
    limitReached: 'limit reached',
    noForecast: 'no forecast yet: too few readings',
    rateRecent: span => `last ${span}`,
    rateWindow: 'average',
    runsOut: (rate, from, at, before) => `at ${rate}%/h (${from}) runs out ${at}, ${before} before reset`,
    runsOutMaybe: (rate, from, at, before) => `${rate}%/h (${from}): may run out ${at}, ${before} before reset`,
    runsOutWeek: (rate, from, at, before) => `${rate}%/h (${from}): runs out ${at}, ${before} before reset`,
    lasts: (rate, from, at, pct) => `at ${rate}%/h (${from}) lasts to reset ${at}, ~${pct}% used by then`,
    lastsForecast: (rate, from, at, pct) => `${rate}%/h (${from}): lasts until reset ${at}, forecast ~${pct}% used by then`,
    rateUsual: 'last 3 days',
    range: (lo, hi) => ` · likely ${lo}–${hi}%`,
    rangeToLimit: lo => ` · likely ${lo}% to the limit`,
    forecastSoon: span => `forecast in ${span}: too early to tell on the week's first day`,
    speedNow: (rate, ratio, allowance, since) => `now ${rate}%/h (${ratio}× the ${allowance}%/h allowance), working since ${since}`,
    speedUsd: (usd, since) => `now $${usd}/h (working since ${since}); switches to %/h once weekly usage rises by two points`,
    idle: allowance => `idle · allowance ${allowance}%/h`,
    today: (today, budget) => `used ${today}% today out of a ${budget}% daily budget`,
    todayLeft: span => ` · ${span} more at this pace`,
    todayOver: " · over today's budget",
    todayLasts: ' · at this pace, the budget lasts all day',
    evenIn: span => `even line after ${span} at this pace`,
    evenPast: 'above the even line',
    weekIn: span => `${span} more at this pace, then usual pace to reset`,
    limitIn: span => `${span} nonstop at this pace uses up the weekly limit`,
    limitLasts: 'even nonstop at this pace, the weekly limit lasts until the reset',
    vsLastWeek: (diff, then) => `${diff} vs the same point last week (was ${then}%)`,
    weekChart: 'week',
    hourChart: top => `hourly over the last 24h, peak ${top}%`,
    byDay: (hour, level) => `by day, from ${hour}${level === undefined ? '' : ` · ┊ daily share at an even pace until reset: ${level}%`}`,
    dayOf: (spent, share) => `${spent}% of ${share}%`,
    dayPct: n => `${n}%`,
    dayLeft: n => ` · ${n}% left`,
    dayOver: ' · over its share',
    dayShare: n => `share ${n}%`,
    dayLastWeek: n => `${n}% a week ago`,
    dayPartial: 'since the first reading',
    othersHead: ago => `other subscriptions${ago === undefined ? '' : ` · file ${ago}`} · ↻ reset · ┊ daily share · ◷ reading`,
    otherKind: kind => ({ week: '7d', '5h': '5h', day: 'day' })[kind] ?? kind,
    otherLeft: (left, reset) => `${left}% left · ↻ ${reset}`,
    otherShare: (spent, share) => (spent === undefined ? ` · ┊ ${share}%` : ` · ┊ ${spent}% of ${share}%`),
    otherAt: ago => ` · ◷ ${ago}`,
    otherStale: when => `↻ ${when} · no reading`,
    otherReached: reset => `reached · ↻ ${reset}`,
    otherOld: (ago, left, reset) => `reading ${ago} · ${left}% left then · ↻ ${reset}`,
    otherPaused: reset => `inactive until weekly reset · ↻ ${reset}`,
    lineSpeed: (rate, ratio) => `⚡${rate}%/h ${ratio}×`,
    lineLeft: span => ` · ${span} left today`,
    lineOver: " · over today's budget",
    lineLasts: ' · budget lasts all day',
    bandBudget: span => `at this pace, today's budget runs out in ${span}`,
    bandOver: "over today's budget",
    noLimits: 'limits: no data yet (subscription plans only)',
    context: 'context',
    contextOf: (total, max, pct) => `${total} of ${max} · ${pct}%`,
    noContext: 'context: no data yet — reopen /pace after a reply',
    free: 'free',
    compactBuffer: 'compact buffer',
    categories: {},
    lastTurn: seconds => `last turn ${seconds}s`,
    fleetHead: (sessions, hour, window) => `fleet  ${sessions} sessions · last hour ${hour} · 5h window ${window}`,
    justNow: 'now',
    ago: span => `${span} ago`,
  waitsPermission: span => `waiting for permission ${span}`,
  waitsAnswer: span => `waiting for an answer ${span}`,
  cacheWarm: until => (until === undefined ? 'cache warm' : `cache → ${until}`),
    cacheCold: tokens => (tokens === undefined ? 'cache cold' : `cache cold, ${tokens} to re-cache`),
    projectsHead: usd => `week by project  ${usd}`,
    projectsOfLimit: pct => `% of weekly limit (${pct}% total)`,
    projectsOfSpend: '% of counted spend',
    projectsSince: at => `counted since ${at}`,
    projectsOthers: count => `${count} more`,
    percentSign: '%',
    money: amount => `$${amount}`,
    agentsHead: count => `agents of the last turn  ${count}`,
    agentStatus: { pending: 'pending', running: 'running', waiting: 'waiting', idle: 'idle', completed: 'done', failed: 'failed', killed: 'stopped' },
    agentBelow: (agent, is, want) => `agent ${agent} starts on ${is}, its definition names ${want}`,
    agentsShare: pct => `agents ${pct}% tok`,
    inherit: 'inh',
    tokens: n => `${n} tok`,
    hintOut: (window, at) => `${window} out ${at}`,
    hintOutMaybe: (window, at) => `${window} may run out ${at}`,
    hintAhead: (window, pct, atReset) => (atReset === undefined ? `${window} ⇡${pct}` : `${window} ⇡${pct} · ~${atReset}% at reset`),
    hintCold: (tokens, ofWeek) => `cache cold: next message re-caches ${tokens}${ofWeek === undefined ? '' : ` ≈ ${ofWeek}% of the week`}, /clear costs less`,
    hintColdShort: tokens => `cache cold: ${tokens} to re-cache, /clear costs less`,
    hintColdLeast: tokens => `cache cold ${tokens}, /clear`,
    hintFirst: '/pace line explains the status line, /pace shows your limits',
    legend: {
      model: 'which model is responding',
      modelCheck: 'your settings name a model from a different family',
      remote: 'you can control the session from a phone or browser (Remote Control)',
      effort: 'the effort level (/effort)',
      thinking: 'extended thinking is on',
      effortCheck: 'your settings ask for this effort level, but the session uses a lower one',
      context: 'how close the conversation is to compaction (tokens now)',
      contextPoint: 'how close the conversation is to compaction (tokens now / tokens at compaction)',
      cacheWarm: 'how much of the prompt came from the cache: the higher, the cheaper the reply',
      cacheCold: 'your next message will write the conversation to the cache again; the number is how many tokens',
      cacheUntil: "when the cache goes cold if you don't send another message",
      idleCompact: "about when Claude Code will compact the conversation if you don't send another message",
      miss: 'last cache miss: tools — tools changed, system — system prompt changed, ttl — cache expired, server — probably a server-side cause; +1 — one more cause',
      fiveUsed: 'how much of the 5-hour limit is used',
      weekUsed: 'how much of the weekly limit is used',
      fiveLeft: 'how much of the 5-hour limit is left',
      weekLeft: 'how much of the weekly limit is left',
      resets: 'time until this limit resets',
      ahead: "how many percentage points usage is ahead of the time elapsed: at this rate, you'll hit the limit before it resets",
      speed: "current pace: % of the weekly limit per hour, how many times the allowed pace that is, whether today's budget will last",
      later: 'Claude Code gets the limits with the first reply, and only with a subscription',
      time: 'how long the session has been running',
      gsdNotice: 'a GSD update is available, or its hooks are out of date',
      gsd: 'GSD plan progress: milestone, status, phase, or current task',
      tasks: 'the most urgent task; + is how many more are urgent, / is how many are open in total',
      name: 'the session name',
      project: 'the project folder',
      branch: 'the Git branch',
      pr: "the branch's pull request: ✓ approved, ✗ changes requested, … awaiting review, draft",
      worktree: "you're in a separate Git worktree",
      turn: 'what the last turn cost: time, money, and what it added to the context and to 5-hour usage',
    },
    legendNone: 'No status line yet: try again after the next reply',
    legendForeign: 'Another tool draws this status line; /pace line explains only the pace-statusline one',
    ctx: 'ctx',
    out: 'out',
    outMaybe: 'may run out',
    compact: 'compact',
    command: 'Limits forecast and context by category (toggles a pane); en, ru or auto sets the language; a number of seconds, the refresh; both at once in either order; line explains the status line',
    commandHint: '[line] [en|ru|auto] [seconds]',
    languageNames: { auto: 'auto, as Claude Code', en: 'English', ru: 'Russian' },
    languageSet: name => `Language of the status line and /pace: ${name}`,
    languageRefused: reason => `Language not changed: ${reason}`,
    refreshSet: seconds => `The band and /pace refresh every ${seconds}s while the session is idle`,
    refreshOff: 'The band and /pace refresh only on Claude Code\'s events',
    refreshRefused: reason => `Refresh not changed: ${reason}`,
    languageUsage:
      '/pace opens or closes the pane; /pace line explains each part of the status line; /pace en, /pace ru or /pace auto sets the language of the status line and /pace; /pace 5 to /pace 3600 refreshes the band and /pace every so many seconds while the session is idle, /pace 0 turns that off; both at once in either order, as /pace en 20; /pace credits <dollars> [DD.MM] records your API credit balance from Claude Console',
    creditsHead: usd => `API credits  ≈ ${usd} left`,
    creditsReading: (usd, ago) => `Console showed ${usd} ${ago}`,
    creditsSpent: usd => `${usd} spent since (from journals)`,
    creditsNoJournals: 'no spend journals set: spend since entry not counted',
    creditsExpires: (date, left) => `expire ${date} (in ${left})`,
    creditsPerDay: usd => `≈ ${usd}/day to use them all`,
    creditsExpired: 'API credits expired. Enter a new balance: /pace credits <dollars> [DD.MM]',
    creditsSet: (usd, date) => `API credits recorded: ${usd}${date === undefined ? '' : `, expiring ${date}`}`,
    creditsOff: 'API credits removed from /pace',
    creditsNone: 'No API credits recorded in /pace. Use /pace credits <dollars> [DD.MM] to record the balance from the Billing page in Claude Console and the date the credits expire.',
    creditsRefused: reason => `API credits not recorded: ${reason}`,
    creditsUsage:
      '/pace credits <dollars> [DD.MM] records the API credit balance from the Billing page in Claude Console and the date the credits expire. /pace credits shows the balance. /pace credits off removes it. /pace uses the journals listed in creditJournals to count spend since you entered the balance.',
    date: (day, month) => `${EN_MONTHS[month - 1]} ${day}`,
  },
  ru: {
    d: 'д',
    h: 'ч',
    m: 'м',
    s: 'с',
    decimal: ',',
    days: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    windows: { five_hour: '5ч', seven_day: '7д' },
    usedOfTime: (used, elapsed) => `расход ${used} % · прошло ${elapsed} % · `,
    toSpare: pct => `ниже графика на ${pct} %`,
    ahead: pct => `выше графика на ${pct} %`,
    onPace: 'по графику',
    limitReached: 'лимит исчерпан',
    noForecast: 'прогноза пока нет: мало замеров',
    rateRecent: span => `за ${span}`,
    rateWindow: 'среднее',
    runsOut: (rate, from, at, before) => `при ${rate} %/ч (${from}) кончится ${at}, на ${before} раньше сброса`,
    runsOutMaybe: (rate, from, at, before) => `${rate} %/ч (${from}): может кончиться ${at}, на ${before} раньше сброса`,
    runsOutWeek: (rate, from, at, before) => `${rate} %/ч (${from}): кончится ${at}, на ${before} раньше сброса`,
    lasts: (rate, from, at, pct) => `при ${rate} %/ч (${from}) хватит до сброса ${at}, будет ~${pct} %`,
    lastsForecast: (rate, from, at, pct) => `${rate} %/ч (${from}): хватит до сброса ${at}, по прогнозу будет ~${pct} %`,
    rateUsual: 'за трое суток',
    range: (lo, hi) => ` · скорее всего ${lo}–${hi} %`,
    rangeToLimit: lo => ` · скорее всего от ${lo} % до лимита`,
    forecastSoon: span => `прогноз появится через ${span}: в первые сутки недели судить рано`,
    speedNow: (rate, ratio, allowance, since) => `сейчас ${rate} %/ч, ×${ratio} от допустимых ${allowance} %/ч (работа с ${since})`,
    speedUsd: (usd, since) => `сейчас ${usd} $/ч (работа с ${since}); проценты появятся, когда неделя сдвинется на 2 пункта`,
    idle: allowance => `сейчас работы нет · допустимо ${allowance} %/ч`,
    today: (today, budget) => `сегодня ${today} % из дневного бюджета ${budget} %`,
    todayLeft: span => ` · в таком темпе ещё на ${span}`,
    todayOver: ' · бюджет превышен',
    todayLasts: ' · в таком темпе хватит до конца дня',
    evenIn: span => `равномерная линия — через ${span} в таком темпе`,
    evenPast: 'выше равномерной линии',
    weekIn: span => `ещё ${span} в таком темпе, дальше обычный — и недели хватит`,
    limitIn: span => `без остановок в таком темпе лимит кончится через ${span}`,
    limitLasts: 'даже без остановок в таком темпе лимита хватит до сброса',
    vsLastWeek: (diff, then) => `${diff} к прошлой неделе на то же время (было ${then} %)`,
    weekChart: 'неделя',
    hourChart: top => `24ч по часам, макс. ${top} %`,
    byDay: (hour, level) => `по дням, день с ${hour}${level === undefined ? '' : ` · ┊ доля дня при ровном расходе до сброса: ${level} %`}`,
    dayOf: (spent, share) => `${spent} % из ${share} %`,
    dayPct: n => `${n} %`,
    dayLeft: n => ` · осталось ${n} %`,
    dayOver: ' · сверх доли',
    dayShare: n => `доля ${n} %`,
    dayLastWeek: n => `неделю назад ${n} %`,
    dayPartial: 'с первого замера',
    othersHead: ago => `другие подписки${ago === undefined ? '' : ` · файл ${ago}`} · ↻ сброс · ┊ доля дня · ◷ замер`,
    otherKind: kind => ({ week: '7д', '5h': '5ч', day: 'день' })[kind] ?? kind,
    otherLeft: (left, reset) => `ост. ${left} % · ↻ ${reset}`,
    otherShare: (spent, share) => (spent === undefined ? ` · ┊ ${share} %` : ` · ┊ ${spent} из ${share} %`),
    otherAt: ago => ` · ◷ ${ago}`,
    otherStale: when => `↻ ${when} · замеров нет`,
    otherReached: reset => `исчерпан · ↻ ${reset}`,
    otherOld: (ago, left, reset) => `замер ${ago} · тогда ост. ${left} % · ↻ ${reset}`,
    otherPaused: reset => `не действует до сброса недели · ↻ ${reset}`,
    lineSpeed: (rate, ratio) => `⚡${rate} %/ч ×${ratio}`,
    lineLeft: span => ` · сегодня хватит на ${span}`,
    lineOver: ' · бюджет дня исчерпан',
    lineLasts: ' · до конца дня хватит',
    bandBudget: span => `в таком темпе дневной бюджет кончится через ${span}`,
    bandOver: 'дневной бюджет превышен',
    noLimits: 'лимиты: данных пока нет (только при подписке)',
    context: 'контекст',
    contextOf: (total, max, pct) => `${total} из ${max} · ${pct} %`,
    noContext: 'контекст: данных пока нет — откройте /pace снова после ответа',
    free: 'свободно',
    compactBuffer: 'резерв сжатия',
    categories: {
      'system prompt': 'системный промпт',
      'system tools': 'системные инструменты',
      'mcp tools': 'инструменты mcp',
      'mcp server instructions': 'инструкции mcp-серверов',
      'custom agents': 'свои агенты',
      'memory files': 'файлы памяти',
      skills: 'навыки',
      messages: 'сообщения',
    },
    lastTurn: seconds => `ход ${seconds}с`,
    fleetHead: (sessions, hour, window) => `флот  сессий: ${sessions} · за час ${hour} · за окно 5ч ${window}`,
    justNow: 'сейчас',
    ago: span => `${span} назад`,
  waitsPermission: span => `ждёт разрешения ${span}`,
  waitsAnswer: span => `ждёт ответа ${span}`,
  cacheWarm: until => (until === undefined ? 'кеш тёплый' : `кеш до ${until}`),
    cacheCold: tokens => (tokens === undefined ? 'кеш остыл' : `кеш остыл, заново ${tokens}`),
    projectsHead: usd => `неделя по проектам  ${usd}`,
    projectsOfLimit: pct => `% от недельного лимита (всего ${pct} %)`,
    projectsOfSpend: '% от расхода',
    projectsSince: at => `считается с ${at}`,
    projectsOthers: count => `ещё ${count}`,
    percentSign: '\u00a0%',
    money: amount => `${amount}\u00a0$`,
    agentsHead: count => `агенты последнего хода  ${count}`,
    agentStatus: { pending: 'ждёт запуска', running: 'работает', waiting: 'ждёт', idle: 'простаивает', completed: 'готов', failed: 'сбой', killed: 'остановлен' },
    agentBelow: (agent, is, want) => `агент ${agent} запущен на ${is}, а в определении — ${want}`,
    agentsShare: pct => `агенты ${pct} % токенов`,
    inherit: 'насл',
    tokens: n => `${n} ${ruForm(n, 'токен', 'токена', 'токенов')}`,
    hintOut: (window, at) => `${window} кончится ${at}`,
    hintOutMaybe: (window, at) => `${window} может кончиться ${at}`,
    hintAhead: (window, pct, atReset) => (atReset === undefined ? `${window} ⇡${pct}` : `${window} ⇡${pct} · к сбросу ~${atReset} %`),
    hintCold: (tokens, ofWeek) => `кеш остыл: ответ запишет заново ${tokens}${ofWeek === undefined ? '' : ` ≈ ${ofWeek} % недели`}, /clear дешевле`,
    hintColdShort: tokens => `кеш остыл: ${tokens} заново, /clear дешевле`,
    hintColdLeast: tokens => `кеш остыл: ${tokens}, /clear`,
    hintFirst: '/pace line — что значат знаки строки, /pace — лимиты',
    legend: {
      model: 'какая модель отвечает',
      modelCheck: 'в настройках задана модель другого семейства',
      remote: 'сессией можно управлять с телефона или из браузера (Remote Control)',
      effort: 'уровень усилий (/effort)',
      thinking: 'включено расширенное мышление',
      effortCheck: 'в настройках задан этот уровень, сессия работает на более низком',
      context: 'насколько разговор близок к сжатию; в скобках — сколько в нём токенов',
      contextPoint: 'насколько разговор близок к сжатию; в скобках — токенов сейчас / при сжатии',
      cacheWarm: 'какая часть запроса взята из кеша: чем больше, тем дешевле ответ',
      cacheCold: 'следующее сообщение запишет разговор в кеш заново; число — сколько это токенов',
      cacheUntil: 'когда кеш остынет, если ничего не отправлять',
      idleCompact: 'когда примерно Claude Code сожмёт разговор, если ничего не отправлять',
      miss: 'почему кеш не сработал в последний раз: инстр — сменились инструменты, сист — системный промпт, срок — кеш остыл, сервер — вероятно, причина на сервере; +1 — ещё одна',
      fiveUsed: 'сколько пятичасового лимита израсходовано',
      weekUsed: 'сколько недельного лимита израсходовано',
      fiveLeft: 'сколько осталось от пятичасового лимита',
      weekLeft: 'сколько осталось от недельного лимита',
      resets: 'время до сброса этого лимита',
      ahead: 'на сколько процентных пунктов расход опережает время: в таком темпе лимит кончится раньше сброса',
      speed: 'нынешний темп: процент недельного лимита за час, во сколько раз это выше допустимого, хватит ли бюджета на сегодня',
      later: 'Claude Code узнаёт лимиты с первым ответом и только при подписке',
      time: 'сколько идёт сессия',
      gsdNotice: 'у GSD есть обновление или устарели хуки',
      gsd: 'на каком этапе план GSD: веха, статус, фаза или текущая задача',
      tasks: 'самая срочная задача; после + — сколько ещё срочных, после / — сколько всего открытых',
      name: 'имя сессии',
      project: 'папка проекта',
      branch: 'ветка git',
      pr: 'пулл-реквест ветки: ✓ одобрен, ✗ просят правок, … ждёт обзора, draft — черновик',
      worktree: 'вы в отдельной рабочей копии git (worktree)',
      turn: 'во что обошёлся последний ход: время, деньги, сколько добавилось к контексту и к расходу пятичасового лимита',
    },
    legendNone: 'Строки статуса на экране пока нет: повторите после следующего ответа',
    legendForeign: 'Эту строку статуса рисует другой инструмент, а /pace line объясняет только строку pace-statusline',
    ctx: 'контекст',
    out: 'кончится',
    outMaybe: 'может кончиться',
    compact: 'сжать',
    command: 'Прогноз лимитов и контекст по категориям (открывает и закрывает панель); en, ru или auto — язык; число секунд — обновление; оба сразу в любом порядке; line — что значат знаки строки статуса',
    commandHint: '[line] [en|ru|auto] [секунды]',
    languageNames: { auto: 'авто, как у Claude Code', en: 'английский', ru: 'русский' },
    languageSet: name => `Язык строки статуса и /pace: ${name}`,
    languageRefused: reason => `Язык не изменён: ${reason}`,
    refreshSet: seconds => `Полоса и /pace обновляются каждые ${seconds}с, пока сессия простаивает`,
    refreshOff: 'Полоса и /pace обновляются только по событиям Claude Code',
    refreshRefused: reason => `Обновление не изменено: ${reason}`,
    languageUsage:
      '/pace открывает и закрывает панель; /pace line объясняет знаки строки статуса; /pace en, /pace ru или /pace auto задаёт язык строки статуса и /pace; /pace 5…3600 — обновлять полосу и /pace каждые столько секунд, пока сессия простаивает, /pace 0 — не обновлять; оба сразу в любом порядке, как /pace ru 20; /pace credits <сумма> [ДД.ММ] — записать остаток кредитов API из Claude Console',
    creditsHead: usd => `кредиты API  осталось ≈ ${usd}`,
    creditsReading: (usd, ago) => `в Console ${ago}: ${usd}`,
    creditsSpent: usd => `потрачено после: ${usd} по журналам`,
    creditsNoJournals: 'журналы трат не заданы — траты после ввода не учтены',
    creditsExpires: (date, left) => `сгорят ${date}, через ${left}`,
    creditsPerDay: usd => `чтобы израсходовать всё — ≈ ${usd} в день`,
    creditsExpired: 'кредиты API: срок прошёл — введите новый остаток: /pace credits <сумма> [ДД.ММ]',
    creditsSet: (usd, date) => `Кредиты API записаны: ${usd}${date === undefined ? '' : `, сгорят ${date}`}`,
    creditsOff: 'Кредиты API убраны из /pace',
    creditsNone: 'Кредитов API в /pace пока нет: /pace credits <сумма> [ДД.ММ] — остаток со страницы Billing в Claude Console и день, когда они сгорят',
    creditsRefused: reason => `Кредиты API не записаны: ${reason}`,
    creditsUsage:
      '/pace credits <сумма> [ДД.ММ] — записать остаток кредитов API со страницы Billing в Claude Console и день, когда они сгорят; /pace credits — показать; /pace credits off — убрать. Траты после ввода считаются по журналам из настройки creditJournals',
    date: (day, month) => `${day} ${RU_MONTHS[month - 1]}`,
  },
}
