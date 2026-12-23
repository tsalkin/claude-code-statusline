# Pace Band

A [Claude Code mod](https://code.claude.com/docs/en/plugins/mods/): companion to the [pace-statusline](../../README.md) status line. It shows what a status line cannot.

## `/pace`

A pane, opened and closed by `/pace` (`/pace line` explains the status line on screen part by part; `/pace en|ru|auto` sets the language, see [Language](#language); `/pace <seconds>` the refresh, see [Refresh](#refresh); both at once in either order, `/pace en 20` or `/pace 20 en`; a parameter, once it is set, opens the pane too when it is closed, and never closes it):

![The /pace pane: usage against elapsed time for each limit, the week by day, the fleet, and context by category](../../docs/screenshots/pace-pane.png)

Sample figures. The same pane as text:

```
5h ━━━━━━━━━━━━━━━━━━━━━━━━┃━━━━━━━━━━━━━━━  45% used · 60% elapsed · 15% under schedule
   → at 16%/h (last 1h) lasts to reset 18:01, ~77% used by then
7d ━━━━━━━━━━━━━━━━━┃━━━━━━━━━━━━━━━━━━━━━━  32% used · 42% elapsed · 9.7% under schedule
   → 0.46%/h (average): lasts until reset Sat 18:00, forecast ~77% used by then
   now 1.9%/h (2.7× the 0.69%/h allowance), working since 13:05
   used 11% today out of a 17% daily budget · 3h more at this pace
   even line after 8h at this pace
   16h more at this pace, then usual pace to reset
   1d 12h nonstop at this pace uses up the weekly limit

   week    ▁▁▁▁▁▂▂▂▂▂▂▂▂▂▂▃▃▃▃▃
   24      ▂▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▅▅▄▄▄▅█  hourly over the last 24h, peak 2.5%

   by day, from 04:00 · ┊ daily share at an even pace until reset: 17.5%
   Sat 05.12 ███▉  ┊         4.8% of 7.5%
   Sun 06.12 ███▎       ┊    4.1% of 14.7%
   Mon 07.12 ██████████▏  ┊  12.7% of 16.6%
   Tue 08.12 ████████▎    ┊  10.3% of 17.5% · 7.2% left
   Wed 09.12              ┊  share 17.5%
   Thu 10.12              ┊  share 17.5%
   Fri 11.12              ┊  share 17.5%
   Sat 12.12       ┊         share 8.3%

fleet  3 sessions · last hour $10.40 · 5h window $19.70
  Fix the login flow    $6.20 60%    $12.30   4m ago   cache warm
▸ myproject             $4.20 40%     $4.20   now
  docs-site             $0.00 0%      $3.20   1h 35m ago   cache cold, 118k to re-cache

context  80k of 200k · 40%
██████████████████████████████████████████████████████████████████████████████████░░░░░░░░░░░░░░░░
■ system prompt 3.7k 1.9%   ■ system tools 12.9k 6.5%   ■ memory files 4.8k 2.4%
■ skills 5.2k 2.6%   ■ messages 53.4k 27%   ■ free 87k 44%   ■ compact buffer 33k 17%
```

- **Each limit window against its time.** The bar's fill is the share of the limit used, the `┃` is the share of the window's time gone. `under schedule` means the limit is spent slower than its time, by that many percent of the limit; `over schedule` means faster.
- **Two palettes per window, by the fact.** In reserve: the 5-hour bar green to cyan, the weekly one blue to violet, and the stretch up to `┃` tinted: that is the reserve. Short: amber or pink up to `┃`, red beyond it: that is the overshoot.
- **The forecast, its condition first.** At the recent rate, from the change in the last 10–90 minutes or, when the readings in whole percents did not move there, from the last change before it (`last 8h`); or the window's average when there is nothing to measure yet (`average`). Spans keep their minutes under two hours and round to the hour above. The weekly forecast estimates how much of your limit you'll use by reset. It gives equal weight to the usage rate over the last 3 days and last week's usage pattern. Once the plugin has stored 2 full weeks, it shows a likely range based on the 5th and 95th percentiles of past forecast errors at the same point in the week. The status says "runs out" if even the low end of the range reaches the limit. It says "may run out" if the forecast reaches the limit and the low end stays below it. During the first 24 hours of the week, `/pace` shows when the forecast will appear. Quiet when the limit lasts to its reset; amber when it runs out while still in reserve; red when it runs out and is already short.
- **The fleet.** Every session on this machine spends the same 5-hour window. With two or more sessions in the window, `/pace` lists them, the one that spent most in the last hour first: what each spent in the last hour (its share of all of them) and in the window, when it last moved, and its prompt cache (warm until when, or cold and how many tokens its next request re-caches). `▸` is this session; the top spender is red when it took half the hour or more, a cold cache amber. A session waiting on you says so in its row, in red: `waiting for permission 12m` (a permission prompt or a sandbox request) or `waiting for an answer 3m` (a question, a dialog or a proposed goal). Such a session is listed even when it spent nothing in the window. Needs Claude Code 2.1.333 or later. The amounts are the sessions' own costs at list price, as `/cost` counts them, so the split is exact even when sessions run at once; the window's limit points are account-wide and cannot be split. The name and the cache come from the [pace-statusline](../../README.md) line; without it a session shows under its project's folder and with no cache.
- **The week by project.** Every session on this machine, including background sessions, adds to its project's weekly spend; worktrees under `.claude/worktrees/` count toward their parent project. With two or more projects, `/pace` lists them, highest spend first. It shows each project's spend at list price and estimates its share of the weekly limit from the limit points recorded since counting began. Until enough points have accumulated, it shows each project's share of the counted spend. With more than six projects, the top five get their own rows and the rest share one. Counting starts with this version: until the next weekly reset, the head shows when counting began. The previous week's totals are kept as well.
- **The week by day** shows each day's spend against its share of the weekly limit. It appears below the 24-hour chart. A day's share is its portion of the limit left at the start of that day, spread evenly over the working hours (09:00 to 04:00 local time) until the reset. A day runs from 04:00 to 04:00, so night work counts toward the day it began. On days that stay under their share, `┊` marks the share. Spend above the share is yellow. Each row also shows the spend from the same day a week earlier once that week is in the history.
- **API credits**, once you enter a balance with `/pace credits`: what is left of your prepaid API credits, see [API credits](#api-credits).
- **Other subscriptions** appears below Claude's own windows when you set `limitsFile` to the path of a JSON file another tool writes. It shows usage limits for plans such as a ChatGPT plan you use with Codex. Each window has its own row with the plan, window, and reset time. `agy` is Google Antigravity's CLI name and labels its quota. `Gem` labels chat in the Gemini app. The percentage shows how much of the limit is left, just as it does in the provider's own interface. The bar shows the share used and marks how much of the window has elapsed. Weekly rows also show the daily share and how much of it you've used today. A row reports when the limit is reached or when there's been no reading since the reset. If a reading is more than 6 hours old, `/pace` dims the row, hides the bar, and shows the reading's age first. When a weekly limit is used up, the 5-hour row for that quota says `inactive until weekly reset`. `/pace` reads the file at most once a minute and never writes to it.
- **The agents of the last turn.** Every agent the last turn started, with the model it runs on, where it stands and, once it has ended, the tokens it used (`ispolnitel · opus · done · 1.2M tok  build the parser`). A press on a row opens that agent's transcript in the main view.
- **The context by category**, as `/context` counts it, estimated locally.

Readings are kept in the mod's store, shared by every session on the machine: they all spend one account's limits, so the forecast counts all of them.

## The last turn, and the band

**What the last turn cost** goes to the end of the [pace-statusline](../../README.md) line's second line, dim, replaced after each turn: `last turn 12s · $+0.42 · ctx +3% · 5h +1`. The status line cannot tell where a turn ends; the mod can. On Claude Code 2.1.332 or later, in a terminal, the mod places that text itself, on the same row after the line's last block; when the row is too narrow, this text is dropped first. Without the pace-statusline line, the text fills the row on its own. On older versions, and outside a terminal, the mod writes the text after each turn to `pace-band-turn-<session>.txt` in the temporary directory (`$TMPDIR`), where the line reads it. Either way, `STATUSLINE_SHOW_TURN=0` hides it, set in the environment or in the line's config file. Only sessions with a screen show it: a headless run (`claude -p`, a scripted session) shows no line. The limit figure is the account's: other sessions spending at the same time count in it. A turn that started agents ends with their share of its tokens, `agents 61% tok`: every kind of token together (input, output, cache read and written), the agents' against theirs plus the main loop's own; rewritten when an agent ends after the turn. Tokens, not dollars: the engine reports an agent's work in tokens, and tokens of different models cost differently, so the share in tokens is not the share in money. On versions before 2.1.332, nothing shows the last turn without the pace-statusline line: a status line drawn by the mod itself would be a second line under the prompt.

![The last turn at the end of the line](../../docs/screenshots/pace-last-turn.png)

**The band** above the prompt shows only when there is something to act on, and stays away otherwise:
- a `compact` button past 80 % context;
- a limit window that runs out before its reset at this rate: `5h ⇡+12 → out Mon 02:15` in red when it is already spent ahead of schedule, `7d 30% under schedule → out Mon 22:52` in yellow when it is still in reserve and only the rate is too fast. A window spent ahead of schedule that still lasts to its reset gets no band: the status line's `⇡` already says it.

The warning is one press away from `/pace`: click it, or `p` once the band holds the focus (ctrl+x tab). `×` hides the band for the session.

**A quiet word under the prompt.** At the end of the hint line (`? for shortcuts`), dim, for each window spent ahead of schedule or running out before its reset: `5h ⇡6 · ~94% at reset · /pace` when it still lasts, `5h out 14:20 · /pace` when it does not. Terminal only. It asks nothing of you; the band is for what does.

When a session's prompt cache expires, the same place says what your next message costs before you send it: `cache cold: next message re-caches 346k ≈ 0.2% of the week, /clear costs less`. In a narrow terminal it gets shorter, down to `cache cold 346k, /clear`. Whatever you send, the whole conversation is written to the cache again. A command that summarizes the session is a message too and pays the same price; `/clear` does not. Shown when there are at least 100k tokens to re-cache, on Claude Code 2.1.333 or later. The share of the weekly limit is an estimate from list prices and your own measured cost of 1%. It is left out until that cost is measured, when it rounds to 0, and for models before Claude 5.

**A notification** goes with the band's warning when a limit window starts to run out before its reset: one native notification per window and reset, through your own notification channel (`preferredNotifChannel`), for a terminal out of sight. Every session on the machine shares it, so two sessions do not say it twice. Turned off with Claude Code's notifications.

**An agent below its definition.** When an agent starts on a smaller model family than its definition names (`~/.claude/agents/`, or the project's `.claude/agents/`, which wins), a toast says so: `agent ispolnitel starts on sonnet, its definition names opus`. The spawn goes on as asked: the mod never changes it. The [pace-statusline](../../README.md) subagent rows show the same while the agent runs.

**The agent rows.** Where no `subagentStatusLine` command draws them (Claude Code 2.1.323 dropped the setting; 2.1.326 brought it back, deprecated "in favor of mods"), the mod draws the agent rows under the prompt itself (`AgentRow`, Claude Code 2.1.326+), as the line's `subagent-statusline.sh` does: `ispolnitel · opus-5-5 ⚡high · ▰▱▱▱ 34% 68K ▁▂▃▅▆▇██ · 3m12s · what it is doing`, held to its definition, with the effort its last request carried. With the setting on (a command that is not empty), the script's row stands; an empty command in a project's `.claude/settings.local.json` hands that project's rows to the mod. On Claude Code 2.1.325 and older the hook never runs.

**The line without setup.** Where your settings name no `statusLine` command (Claude Code 2.1.332+, in a terminal), the mod draws the [pace-statusline](../../README.md) line itself. It runs the installed `statusline.sh` at session start, after each turn and on the [refresh timer](#refresh), passing what it can read of the session: model, effort, context, limits, folder. Before its first request a session has no limit figures of its own, so the mod uses the last reading any session on this machine stored, as long as that reading's window lasts. The blocks a mod gets no data for are left out: the prompt cache, the session name, the PR, `✦`. It needs bash and jq, as the line does. A `statusLine` command in your settings or in managed settings draws instead.

## API credits

Claude API calls use prepaid credits separate from your subscription. Claude Code doesn't see those credits. `/pace credits 500 09.01` records the balance from the Billing page in Claude Console ($500) and the date the credits expire (January 9). Enter the balance in dollars first, followed by the date in `DD.MM`, `DD.MM.YYYY`, or `YYYY-MM-DD` format. `/pace` uses 00:00 UTC for that date. The mod stores the balance so it appears in every session. `/pace credits` shows the balance in one line. `/pace credits off` removes it.

```
API credits  ≈ $462.50 left
   Console showed $500.00 3d ago · $37.50 spent since (from journals)
   expire Jan 9 (in 22d 10h) · ≈ $20.63/day to use them all
```

`/pace` counts spend after you enter the balance using journals from your own API runs. In `creditJournals` (`/config` → `pace-band.creditJournals`), list JSON Lines files or folders containing `*.jsonl` files. Each line needs `at` (an ISO time with its offset, or epoch seconds or milliseconds) and `cost_usd`. `~/` is your home folder. With no journals listed, `/pace` shows the balance as entered and says so. `/pace` skips files over 4 MiB and lines that don't match the format above. When the credits expire, `/pace` replaces the countdown with a prompt for a new balance.

## Refresh

Claude Code draws the band, the hint under the prompt and `/pace` again only on its own events: a turn, a measurement, a press. A session left idle would keep a forecast measured against an old time and miss what other sessions spent. So the mod refreshes them on a timer, every 30 seconds by default: it reads the readings every session stored, the fleet when `/pace` is open, and asks for a redraw. `/pace 10` sets the period (5 to 3600 seconds), `/pace 0` turns it off, as does `/config` → `pace-band.refresh`. Only sessions with a screen run the timer. The [pace-statusline](../../README.md) line has its own timer, set in `settings.json` (`"refreshInterval": 30` under `statusLine`): a mod cannot change that file.

## Language

English or Russian, for `/pace` and the [pace-statusline](../../README.md) line together, independent of the language Claude answers in. `/pace en`, `/pace ru` or `/pace auto` sets it, as does `/config` → `pace-band.language`, the plugin's `language` option: `auto` (the default) follows Claude Code's own `language` setting. The status line reads the same option from `settings.json`; its own `STATUSLINE_LANG=en|ru` still pins the line alone. In Russian the forecast reads `при 1,2%/ч (за 1ч 30м) кончится Вт 21:06, на 15ч раньше сброса`, with a decimal comma.

## Install

```
/plugin marketplace add tsalkin/claude-code-statusline
/plugin install pace-band@tsalkin
```

On Claude Code 2.1.331 or later, installing the [pace-statusline](../../README.md) line brings this mod too, switched on. `/plugin disable pace-band@tsalkin` turns the mod off and `/plugin uninstall pace-band@tsalkin` removes it; either way the line stays.

Needs Claude Code 2.1.318 or later, in the terminal or the Desktop app's Code tab (mods draw nothing in VS Code, `claude -p` or cloud sessions). Limit windows come with a Claude subscription; on an API key `/pace` shows the context only.

Mods are not sandboxed and run with your permissions. `claude plugin validate` lists every hook and call this one makes. It reads the session's usage figures and the agent definitions (`~/.claude/agents/`, the project's `.claude/agents/`), and writes its own store (the limit history and the week by project) and three small files per interactive session in the temporary directory: the last turn, for the line; the session's cost over the last five hours, `pace-band-fleet-<session>.json`, for the fleet; and, from Claude Code 2.1.326, the model and effort each agent's last request carried, `pace-band-agents-<session>.json`, for the line's subagent rows. `/pace` reads those of every session, and the line's `pace-band-line-<session>.json` (name and cache). It makes no network requests of its own (the `compact` button runs Claude Code's own compaction).

## Code Mode

[Code Mode](https://code.claude.com/docs/en/code-mode) (experimental, opt-in) stays off in a session whose loaded mods hook any of fifteen events: `tool.call`, `tool.check`, `agent.offer`, `agent.spawn`, `session.send` and ten `classic.*` ones. Up to 0.15.1 pace-band hooked `agent.spawn` to see the agents a turn starts, so with it installed Code Mode could not start. Since 0.16.0 it hooks none of them: an agent is listed when its loop's turn starts (`turn.start` with `agentId`, its type and task from `$.agent.list()`), and its model is read from its first request (`turn.step`), which the mod passes on untouched. The warning about an agent below its definition comes at that first request, once per agent. From Claude Code 2.1.326 the roster itself carries what each agent's last request was sent with and what it cost: a row in `/pace` reads `ispolnitel · opus ⚡high · done · $0.42`, and after each request of an agent the mod leaves those facts for the subagent rows of the line. `tests/run.sh` (case `mod-code-mode`) fails if a hook on the list comes back.

## Tests

```
cd experiments/statusline-band && claude plugin test
```
