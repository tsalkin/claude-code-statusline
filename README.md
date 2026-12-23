# pace-statusline

**A two-line status line for Claude Code that shows what a long session is costing you: model, reasoning effort, context, prompt cache, usage limits and the pace you spend them at — and where you are in the repo. Plus rows for subagents.**

Bash scripts, `bash` + `jq`, MIT-licensed. Installs as a Claude Code plugin or from a clone. Every block can be switched off, every threshold changed.

*Russian: [README.ru.md](README.ru.md)*

## Quick start

Run one command in your shell:

```bash
claude plugin install pace-statusline --marketplace tsalkin/claude-code-statusline
```

You'll need `jq` (`brew install jq`, `sudo apt install jq`, or `winget install jqlang.jq`). On Claude Code 2.1.332 or later, the line appears by itself in your next session if you don't already have a status line:

```
[Opus 5.6] | ⚡high | ctx ▰▰▱▱▱▱ 30% (60K/200K) | 5h used 30% 2h10m · 7d 12% | ⏱ 25m
myproject | git:(main)
```

- `[Opus 5.6]`, `⚡high` — which model is responding and its reasoning effort.
- `ctx … 30% (60K/200K)` — the conversation has 60K tokens, 30% of the 200K at which Claude Code compacts it.
- `5h used 30% 2h10m` — you've used 30% of the 5-hour limit; it resets in 2 hours and 10 minutes.
- `7d 12%` — 12% of the weekly limit is used.
- Before the first reply in a session, Claude Code doesn't know your limits yet, and the line says `limits after the first reply`.
- `⏱ 25m` — how long the session has been running.
- `myproject`, `git:(main)` — the project and the branch.

The install also adds `/pace`, a pane that shows whether your limits will last until they reset. `/pace line` explains each part of your status line inside Claude Code. To add the prompt cache, the session name, and the PR to the line, run `/pace-statusline:setup`. Before Claude Code 2.1.332, the line won't appear until you run that command. More in [Install](#install).

## About the name

The plugin is called **pace-statusline**; the repository keeps its first name, `claude-code-statusline`. Claude Code reserves plugin names that start with `claude-` for Anthropic's own.

> Sibling repos: **[claude-code-playbook](https://github.com/tsalkin/claude-code-playbook)** — operating conventions for the agent · **[claude-memory-hygiene](https://github.com/tsalkin/claude-memory-hygiene)** — keeps the memory index under budget.

---

## What it looks like

The script's own output using sample figures. Top: early in a session. Bottom: later, when 5-hour usage is 35 percentage points ahead of the time elapsed (the red `⇡35%`).

![The status line twice: early in a session, and later, with 5-hour usage over schedule](docs/screenshots/line.png)

A screenshot of an older version running on Windows 11 (Git Bash). `H:` and `W:` show how much of the 5-hour and weekly limits is left, respectively. Claude Code displays the third line.

![Status line on Windows 11, Git Bash](docs/screenshots/windows.png)

Every block, with all optional modules on:

```
[Opus 5 (1M context)] | ⚡high✦(≠xhigh) | ctx ▰▰▰▱▱▱ 42% (165K/390K) | cache 95% →14:32 ✗tools | 5h used 80% 3h0m ⇡40% · 7d 75% 2d0h | ⏱ 1h 20m
⬆ /gsd-update | v1.2 Auth rewrite · executing · session tokens (3/7) | ⚑ #12 fix login +1 /5 | ✎ Fix the login flow | myproject | git:(main) | PR #1234 ✓ | ⑂ feature-x
```

Without the optional modules (no GSD, no task tracker) the second line is simply:

```
myproject | git:(main) | ⑂ feature-x
```

And with the optional subagent rows, each running agent in Claude Code's agent panel gets its own row:

```
ispolnitel · opus-5-5 ⚡high · ▰▱▱▱ 34% 68K ▁▂▃▅▆▇██ · 3m12s · Writing tests for the pace block
mekhanik · sonnet-5 ⚡low · ▰▰▰▱ 85% 170K · 50s · Bump version
ispolnitel · sonnet-5-5(≠opus) ⚡high · ▱▱▱▱ 5% 9K · 1m40s · Build the fleet section
```

In the terminal every block is colored (green → yellow → red as things get expensive).

### Line 1 — model, cost, context

| Block | Source (payload field) | Meaning |
|---|---|---|
| `[Opus 5 (1M context)]` | `model.display_name` | Which model is answering. |
| `📡 RC` | `~/.claude/sessions/*.json` (not the payload) | This session is currently reachable via Remote Control (claude.ai / phone). See below. |
| `⚡high` | `effort.level` | Current reasoning effort. Green `low`, cyan `medium`, yellow `high`, magenta `xhigh`/`max`. Hidden when Claude Code reports no effort level: on the first screen, or when the model has no effort levels. |
| `✦` | `thinking.enabled` | Extended thinking is on. |
| `(≠xhigh)` | `effort.level` vs the level saved for the model (`modelSettings`), else `effortLevel` in the settings | You are running **below** the effort configured (for example a per-model override lowered it). Shown in red. |
| `[Sonnet 5.5](≠opus)` | `model.id` vs `model` in the settings | The session runs on another model family than the one configured: a fallback, a stray `--model`, a `/model` you forgot. Red when it is a smaller one (haiku < sonnet < opus), yellow otherwise. `opusplan` and `default` are not checked. |
| `ctx ▰▰▰▱▱▱ 42% (165K/390K)` | `context_window.*` | How close the conversation is to auto-compaction. Since Claude Code 2.1.336, the percentage uses the auto-compact window, like `/context`: at 100%, Claude Code compacts the conversation. With auto-compact off, it shows the share of the whole context window. Bar — filled ▰ bright, empty ▱ dim (green <50%, yellow <80%, red ≥80%). After the percentage: tokens in context / the point the percentage is measured against. That is where Claude Code compacts the conversation, or the whole window if auto-compact is off. The script divides the tokens by the percentage (165K ÷ 0.42) and rounds to the nearest 10K. Below 20%, Claude Code's whole-number percentage makes this too rough; at 100%, the tokens may already be past that point. In both cases, only the token count is shown. Older versions do not send the percentage, so the script estimates it. |
| `cache 95%` / `cache cold 175K` | `prompt_cache.*` | Warm cache and its hit ratio — or a cold cache and how many tokens the next request will re-cache. That number is the price of "continue this session vs start fresh". |
| `→14:32` | `prompt_cache.expires_at` | When the warm cache goes cold: step away past this time and the next request pays for the whole context again. A clock time, not a countdown — the line is not redrawn while you are away. |
| `compact ~14:26` | `prompt_cache.ttl`, the context, the settings | Instead of `→`, for a session Claude Code compacts when idle (2.1.290+): 200K tokens or more (`CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`) on a one-hour cache is compacted about six minutes before the cache would go cold, so it never does. Worked out from that rule, hence the `~`: the payload says nothing of it. `"idleCompaction": false` in the settings brings `→` back, and so does auto-compact turned off (`/config`, `DISABLE_AUTO_COMPACT`). Since 2.1.314 Claude Code compacts every session on a one-hour cache this way; before that it turned idle compaction on account by account, and the line cannot see whether it was on for yours: if on an older Claude Code your sessions are not compacted when idle, set `STATUSLINE_SHOW_IDLE_COMPACT=0`. Near a usage limit Claude Code skips the compaction, and the payload does not say that either. |
| `✗tools` | `prompt_cache.last_miss_cause` | Why the last cache miss happened, for 15 minutes after it: `tools` (the tool list changed — an MCP server came or went), `system` (system prompt changed), `ttl` (the cache expired), `server`. `+1` = one more cause. |
| `5h used 30% 2h10m` | `rate_limits.five_hour.*` | How much of the 5-hour limit is **used** and how long until it resets. The word `used` appears once, before the first percentage. `STATUSLINE_LIMITS=left` shows how much is left instead: `H:70% 2h10m W:88%`. Absent on an account with no 5-hour limit (verified Ultra): the weekly block shows alone. Before the first reply in a session, Claude Code doesn't know your limits yet, and the line says `limits after the first reply`. With an API key, there are no subscription limits to show. |
| `⇡40%` | `rate_limits.*` | **Pace**: you have used 40 points more of the window than the share of its time that has passed — at this rate the limit runs out before the reset. Shown from 5 points up, in red. Idea from [claude-pace](https://github.com/Astro-Han/claude-pace). |
| `7d 12%` / `7d 75% 2d0h` | `rate_limits.seven_day.*` | How much of the weekly limit is used. The time until it resets appears once the percentage is no longer green. |
| `⏱ 1h 20m` | transcript file age | How long this session has been running; shown from the first minute. |

**Remote-control badge.** A green `📡 RC` right after the model means this session is currently reachable via Remote Control (claude.ai or the phone app). The status-line payload has no remote-control field, so the script looks for this session's `session_id` in Claude Code's session registry, `~/.claude/sessions/*.json` (or `$CLAUDE_CONFIG_DIR/sessions` if you set that variable), and shows the badge when that record has a non-empty `bridgeSessionId`. That field is **undocumented**: a future Claude Code version may rename or drop it, and then the badge simply stays silent — nothing breaks. Switching Remote Control on and off was checked live on Claude Code 2.1.278 (22.09.2026): the badge goes out on disconnect and comes back on reconnect. To hide the badge, set `STATUSLINE_SHOW_RC=0`.

### Line 2 — where you are

| Block | Source | Meaning |
|---|---|---|
| `⬆ /gsd-update`, `⚠ stale hooks` | GSD update cache | *Optional, GSD only.* An update is available or hooks are stale. |
| `v1.2 Auth rewrite · executing · session tokens (3/7)` | `.planning/STATE.md` | *Optional, GSD only.* Milestone · status · phase. Replaced by the in-progress task (bold) when there is one. |
| `⚑ #12 fix login +1 /5` | your command (see [Tasks module](#tasks-module)) | *Optional.* Most urgent task, how many more urgent ones, total open. |
| `✎ Fix the login flow` | `session_name` | The session's name — set with `--name` or `/rename`, otherwise Claude Code's own title for it. Tells parallel sessions apart. Cut at 32 characters. |
| `myproject` | current directory | Project. |
| `git:(main)` | `git` | Branch. |
| `PR #1234 ✓` | `pr.*` | Open pull request of the branch (`MR !12` on GitLab), coloured by review: `✓` approved, `✗` changes requested, `…` pending, `draft`. A clickable link in terminals that support OSC 8. |
| `⑂ feature-x` | `workspace.git_worktree` | You are inside a git worktree. |
| `last turn 43s · $+0.30 · ctx +1%` | the [pace-band](#companion-pace-pace-band) mod | *Optional, with the mod.* What the last turn cost: time, money, and what it added to the context and to 5-hour usage. Dim. |

The optional modules render **only** when their files exist (GSD) or a command is configured (tasks). Without them there are no empty blocks and no dangling separators.

### Narrow terminals

Claude Code tells the script the terminal width (`$COLUMNS`). When a line does not fit, blocks are dropped, least important first, until it does: line 1 loses the session time, then the word `ctx`, the cache, the model, the effort, the RC badge, the word `used`, the limits; line 2 loses the last turn, the GSD update notice, the worktree, the GSD state, the tasks, the project, the session name, the PR. The context bar and the branch stay. A dropped block comes back if a later drop left room for it. A GSD state too long for the line is not dropped whole: it is cut with `…` to the room left, when that is at least 16 columns, and less important blocks (the last turn, the worktree) give way to it. `STATUSLINE_FIT=0` switches this off.

### Subagent rows

Claude Code's agent panel shows a row per running subagent. `subagent-statusline.sh` (the `subagentStatusLine` setting) replaces the body of each agent's row with: name · model ⚡effort · context bar, tokens and a sparkline of how fast the agent is filling its context · time running · what it is doing. An agent without a name of its own shows its type instead (`Explore`, or your own agent's, Claude Code 2.1.293 or later), else its description.

- **Each agent is held to its own definition** (`~/.claude/agents/<type>.md`, or the project's `.claude/agents/`, which wins): `sonnet-5-5(≠opus)` when it runs on another model family than its `model:` (red when smaller, yellow otherwise), `⚡medium(≠high)` in red when its effort is below its `effort:`. A `mekhanik` defined with `effort: low` is not flagged for being low. An agent with no `effort:` in its definition is held to `CLAUDE_CODE_SUBAGENT_EFFORT` when that is set (Claude Code 2.1.316 or later: the level such an agent runs at), else to the level saved for its model (`modelSettings.<model>.effortLevel`; in Claude Code 2.1.317 or later, such an agent runs at that level), else, on an older model that still takes it, to `effortLevel`. A current model with no saved level (Sonnet 5.5, Haiku 5.5…) runs at its own default, which the row cannot know, so it is not checked.
- `⚡inh`: the agent inherits the session's effort. `⚡8K`: a numeric token budget. With the [pace-band](experiments/statusline-band/) mod (0.17.0+, Claude Code 2.1.326+) the row shows the effort the agent's last request actually carried, an inherited one included, and holds that to the definition.
- Rows that are not agents (shell tasks, workflows) keep Claude Code's own rendering.
- An agent started by the Agent tool usually has no name in the row data; its description stands in, cut at 32 characters (`STATUSLINE_SUBAGENT_NAME_MAX`).
- **Without `subagentStatusLine`.** Claude Code 2.1.323–2.1.325 do not run the setting at all, and 2.1.326 brought it back as deprecated "in favor of mods". The [pace-band](experiments/statusline-band/) mod (0.18.0+, Claude Code 2.1.326+) draws the same rows where no `subagentStatusLine` is set: same words, same checks, the same `STATUSLINE_*` variables from the environment (not from `config.sh`), and the effort each agent's last request carried. Where the setting is set, the script's row stands and the mod draws nothing. To hand one project's rows to the mod while keeping the script elsewhere, give that project an empty command in `.claude/settings.local.json`: `{"subagentStatusLine": {"type": "command", "command": ""}}`. A `null` there does not unset the user's command (Claude Code 2.1.327 keeps the lower layer's value). A test (`rows-parity` in `tests/run.sh`, the parity cases in `hooks/rows.test.ts`) holds the two to the same bytes.

## Install

### As a Claude Code plugin

From your shell, with one command:

```bash
claude plugin install pace-statusline --marketplace tsalkin/claude-code-statusline
```

Or inside Claude Code:

```
/plugin marketplace add tsalkin/claude-code-statusline
/plugin install pace-statusline@tsalkin
```

Then run `/pace-statusline:setup` for the full status line.

On Claude Code 2.1.331 or later the install also brings the [pace-band](#companion-pace-pace-band) mod (`/pace`), switched on. It is optional: `/plugin disable pace-band@tsalkin` turns it off, `/plugin uninstall pace-band@tsalkin` removes it, and later updates of the line won't bring it back. If you already have the line, its next update on Claude Code 2.1.331 or later adds pace-band, switched on. An older Claude Code installs the line alone. [report-check](#companion-report-check) is never installed this way: it changes what Claude reads in agents' reports, so it comes only when you install it by name.

On Claude Code 2.1.332 or later, in a terminal, the line shows up with no setup: while pace-band is on and your settings name no `statusLine` command, the mod draws the installed line itself. That line leaves out the blocks a mod gets no data for: the prompt cache (`cache`, its expiry and the cause of a miss), the session name, the PR and the extended-thinking mark `✦`. For the full line, or on an older Claude Code, run `/pace-statusline:setup`. Once `statusLine` is set, pace-band steps aside: one line, never two.

A plugin cannot write `statusLine` itself — Claude Code takes it only from your own settings. The `setup` command does it for you: it shows what it will change, asks for confirmation, backs up `settings.json`, and writes `statusLine`. It offers subagent rows only if pace-band doesn't already draw them. The commands point to a small launcher in the plugin's data directory. The launcher finds the installed version each time it runs, so you don't need to repeat setup after a plugin update. `/pace-statusline:setup remove` removes what setup installed.

**Installed it before 2026-10-03, as `claude-code-statusline@claude-code-statusline`?** The plugin and its marketplace were renamed for the plugin directory. Remove the old one (`/plugin uninstall claude-code-statusline@claude-code-statusline`, then `/plugin marketplace remove claude-code-statusline`), add and install it again with the commands above, and run `/pace-statusline:setup`: it recognises the old launcher as its own and replaces it without `--force`.

### From a clone

```bash
git clone https://github.com/tsalkin/claude-code-statusline.git ~/claude-code-statusline
~/claude-code-statusline/scripts/install.sh --subagents --dry-run   # see what it will change
~/claude-code-statusline/scripts/install.sh --subagents
```

`install.sh` changes only `statusLine` and `subagentStatusLine`, keeps a backup (`settings.json.bak-statusline-<time>`), refuses to replace a status line that is not this one unless you add `--force`, and `--uninstall` removes only its own entries. Or add it by hand to `~/.claude/settings.json`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "bash ~/claude-code-statusline/statusline.sh"
  },
  "subagentStatusLine": {
    "type": "command",
    "command": "bash ~/claude-code-statusline/subagent-statusline.sh"
  }
}
```

That's it — the next assistant message redraws the line.

For an idle session (waiting on background agents, remote control) add `"refreshInterval": 30` to `statusLine`: Claude Code then also redraws it every 30 seconds, so countdowns and the RC badge stay current.

### Dependencies

| Tool | Needed for |
|---|---|
| `bash` (3.2+) | everything |
| `jq` | everything — without `jq`, the line shows only `jq not found` and how to install it |
| `git` | branch block (skipped silently if missing) |
| `python3` | reset countdowns and pace, effort check, GSD bridge |

The current test suite passes on macOS (Bash 3.2). The suite had 19 tests when it last passed on Ubuntu 24.04 (Bash 5.2) and Windows 11 with Git Bash (Bash 5.3) on September 28, 2026. Platform code added since then remains untested on Linux and Windows.

## Configuration

Settings are environment variables. You can also put them in an optional config file — plain shell, sourced on every render:

```
~/.config/claude-code-statusline/config.sh      # or: STATUSLINE_CONFIG=/path/to/file
```

See [`examples/config.sh`](examples/config.sh) for every setting with its default.

### Turning blocks off

`1` = show (default), `0` = hide.

| Variable | Block |
|---|---|
| `STATUSLINE_SHOW_MODEL` | `[model]` |
| `STATUSLINE_SHOW_RC` | `📡 RC` remote control |
| `STATUSLINE_SHOW_EFFORT` | `⚡effort✦` |
| `STATUSLINE_SHOW_EFFORT_CHECK` | `(≠level)` |
| `STATUSLINE_SHOW_MODEL_CHECK` | `(≠model)`, on the line and in the subagent rows |
| `STATUSLINE_SHOW_CONTEXT` | context bar |
| `STATUSLINE_SHOW_CACHE` | `cache 95%` prompt cache |
| `STATUSLINE_SHOW_LIMITS` | `5h` / `7d` |
| `STATUSLINE_SHOW_TIME` | `⏱` |
| `STATUSLINE_SHOW_GSD` | all GSD blocks |
| `STATUSLINE_SHOW_TASKS` | `⚑` tasks |
| `STATUSLINE_SHOW_PROJECT` | project name |
| `STATUSLINE_SHOW_GIT` | `git:(branch)` |
| `STATUSLINE_SHOW_WORKTREE` | `⑂ worktree` |
| `STATUSLINE_SHOW_PACE` | `⇡` pace on `5h`/`7d` |
| `STATUSLINE_SHOW_CACHE_EXPIRY` | `→14:32` cache expiry |
| `STATUSLINE_SHOW_IDLE_COMPACT` | `compact ~14:26` instead, for a session compacted when idle |
| `STATUSLINE_SHOW_MISS_CAUSE` | `✗tools` cache-miss cause |
| `STATUSLINE_SHOW_SESSION_NAME` | `✎ session name` |
| `STATUSLINE_SHOW_PR` | `PR #…` |
| `STATUSLINE_SHOW_TURN` | the last turn, from the pace-band mod |
| `STATUSLINE_SHOW_SPEED` | `⚡` current work pace and time until today's budget runs out at that pace, from the pace-band mod |
| `STATUSLINE_SHARE_FLEET` | with the pace-band mod: this session's name and cache, written for `/pace`'s fleet section (not a block of the line) |
| `STATUSLINE_FIT` | dropping blocks to fit the width |
| `STATUSLINE_LINKS` | the PR as a clickable link (`0` if your terminal or tmux prints the escape code instead) |

### Language

The line's own words — `ctx`, `cache`, `5h`/`7d`, `used`, the units of time, `cold` and the cause of a cache miss, `inh` in subagent rows — come in English or Russian. `STATUSLINE_LANG=auto` (the default) takes the kit's language when the [pace-band](experiments/statusline-band/) mod sets one (`/pace en`, `/pace ru`, or `/config` → `pace-band.language`), so one switch changes the line and `/pace` together without touching Claude Code's own language; otherwise it follows Claude Code's `language` setting (`/config` → Language). Both are read from `~/.claude/settings.json`: Russian when it names Russian (`Russian`, `ru`, `ru-RU`), English otherwise. `en` or `ru` pins the line alone. Models, branches, session names and task text are shown as they come.

```
[Opus 5.5] | ⚡high | контекст ▰▰▱▱▱▱ 30% (60K/200K) | кеш 91% →14:43 ✗инстр+1 | 5ч расход 80% 3ч0м ⇡40% · 7д 75% 2д0ч | ⏱ 5м
```

### Thresholds

| Variable | Default | Meaning |
|---|---|---|
| `STATUSLINE_BAR_LEN` | `6` | Context bar length |
| `STATUSLINE_CTX_WARN` | `50` | Context bar % → yellow at or above |
| `STATUSLINE_CTX_CRIT` | `80` | Context bar % → red at or above |
| `STATUSLINE_LIMITS` | `used` | What the limits show: `used` for usage, `left` for what remains, `H:70% W:88%` |
| `STATUSLINE_LIMIT_OK` | `50` | Limit remaining % → green above; both views go by what remains |
| `STATUSLINE_LIMIT_WARN` | `20` | Limit remaining % → yellow above, red otherwise |
| `STATUSLINE_CACHE_GOOD` | `90` | Cache hit % → green at or above, yellow below |
| `STATUSLINE_PACE_WARN` | `5` | Pace (used % minus elapsed % of the window) → `⇡` at or above |
| `STATUSLINE_MISS_RECENT` | `900` | Seconds a cache-miss cause stays on screen |
| `STATUSLINE_NAME_MAX` | `32` | Session name length before it is cut with `…` |
| `STATUSLINE_WIDTH` | `$COLUMNS` | Width to fit into |
| `STATUSLINE_WIDTH_RESERVE` | `4` | Columns Claude Code's own indent takes from that width |
| `STATUSLINE_SUBAGENT_BAR_LEN` | `4` | Context bar length in subagent rows |
| `STATUSLINE_SUBAGENT_SPARK_LEN` | `8` | Sparkline cells in subagent rows (`0` = none) |

## Privacy

The plugin runs only its own bash scripts — `statusline.sh`, `subagent-statusline.sh` and the installer behind `setup` — and downloads or runs nothing else. It reads the payload Claude Code hands it on stdin and the local files named below, never reads Claude Code's stored login, and sends nothing over the network. Usage limits come from `rate_limits` in that payload (Claude Code 2.1.80 or later); on an older Claude Code the `5h`/`7d` block is just not shown.

The installer (`scripts/install.sh`, also behind `/pace-statusline:setup`) writes `settings.json` after a backup copy and, for a plugin install, `launch.sh` in the plugin's data directory. Other files the script writes: `~/.claude/.effort-check.json` (10-minute cache of the effort check) and, only with the GSD context-monitor hook installed, `claude-ctx-<session>.json` in `$TMPDIR` (falling back to `/tmp`) — the directory the hook reads through Node's `os.tmpdir()`. With the pace-band mod installed it also reads `pace-band-turn-<session>.txt` from that directory, which the mod writes, and writes `pace-band-line-<session>.json` there (the session's name and prompt cache, for the fleet section of `/pace`; only when it changed; `STATUSLINE_SHARE_FLEET=0` turns it off).

## Companion: `/pace` (pace-band)

A second plugin in the same marketplace, a [Claude Code mod](https://code.claude.com/docs/en/plugins/mods/) rather than a script: `/pace` opens a pane with each usage limit drawn against its time (under or over schedule), when it runs out at the current rate, the fleet (every session of the machine that spent the 5-hour window: who spent most in the last hour, whose prompt cache went cold) the agents of the last turn (a press opens one's transcript) and the context by category. The last turn's cost goes to the end of this line's second line; a band above the prompt shows only when there is something to act on (a limit that runs out before its reset, with one native notification per reset; a compact button); a toast says when an agent starts on a smaller model than its definition names. It leaves [Code Mode](https://code.claude.com/docs/en/code-mode) free to turn on (since 0.16.0). Needs Claude Code 2.1.318 or later, in the terminal or the Desktop app's Code tab.

The pane is at the top. Below it is the cost of the last turn, shown at the end of the status line. Both images use sample figures:

![The /pace pane: usage against elapsed time for each limit, the week by day, the fleet, and context by category](docs/screenshots/pace-pane.png)

![The last turn's cost at the end of the line](docs/screenshots/pace-last-turn.png)

On Claude Code 2.1.331 or later it comes with `pace-statusline`. On an older version, or to install the mod without the line:

```
/plugin install pace-band@tsalkin
```

In English or Russian, one switch for the plugin and the line together: `/pace ru`, `/pace en` or `/pace auto` (the same as `/config` → `pace-band.language`); on `auto`, Claude Code's own `language` setting. While the session is idle the band and `/pace` refresh every 30 seconds; `/pace 10` sets the period, `/pace 0` turns it off. Details: [experiments/statusline-band/README.md](experiments/statusline-band/README.md).

## Companion: report-check

A separate small mod for Claude Code 2.1.329+: a note under a medium-effort agent's report to check its negative claims with a command of your own. It is kept apart from pace-band, so pace-band still installs and works on older Claude Code. `/plugin install report-check@tsalkin`. Details: [experiments/report-check/README.md](experiments/report-check/README.md).

## Optional modules

### GSD

If you use the GSD planning workflow, the script finds `.planning/STATE.md` (walking up from the current directory, at most 10 levels, not above `$HOME`), the GSD update cache and the session's in-progress todo. If none exist, nothing is shown. `STATUSLINE_GSD_BRIDGE` (`auto` | `1` | `0`) controls the context bridge for GSD's context-monitor hook; `auto` enables it only when `~/.claude/hooks/gsd-context-monitor.js` exists.

### Tasks module

Show the most urgent item from your own task tracker. Point the script at a command that prints JSON:

```json
{"total": 5, "first": "#12 fix login", "priority": 1, "urgent": 2}
```

| Variable | Meaning |
|---|---|
| `STATUSLINE_TASKS_CMD` | Command to run (in the session's directory). |
| `STATUSLINE_TASKS_CACHE` | Optional cache file with the same JSON plus `"_cwd"`. Read directly while fresh and for the same directory — so the command does not run on every render. Your command is responsible for writing it. |
| `STATUSLINE_TASKS_TTL` | Cache freshness in seconds (default `180`). |

`priority` 0 → red, 1 → yellow, anything else → cyan. `total: 0` hides the block.

## Tests

```bash
tests/run.sh            # renders every case in tests/fixtures and compares byte for byte
tests/run.sh --update   # rewrite tests/expected after an intended change (review the diff!)
scripts/check-engine.sh # does the newest Claude Code still run statusLine and subagentStatusLine (or AgentRow)?
```

The cases run the scripts directly, so they stay green when Claude Code stops calling them (2.1.323 and 2.1.325 ran no `subagentStatusLine`). Where Claude Code is installed, the `engine` case runs `scripts/check-engine.sh` on the newest version (`STATUSLINE_ENGINE=2.1.325` picks another).

Cases: full payload, minimal payload (no `rate_limits`, `prompt_cache`, `effort`), empty payload, no git, no optional modules, cold cache with low limits, blocks switched off, thresholds from a config file, GSD in-progress task, remote-control badge (bridged, not bridged, no registry record, registry under `CLAUDE_CONFIG_DIR`), session time from the transcript's birth, no network and no stored login (fake `curl` and `security` that leave a mark if called), GSD bridge in `$TMPDIR`, the `.planning/` walk stopping at `$HOME` (Windows-style path under Git Bash), `jq` missing; pace and the weekly countdown, cache expiry and miss cause (recent, stale, cold), session name cut by characters, PR / MR (approved, changes requested, draft) with and without links, fitting to 70 and 20 columns, a long GSD state cut to the room left (beside the last turn, the turn giving way, whole when wide), the new blocks switched off; the last turn from the pace-band mod's file (this session's only, escape characters stripped, first to go in a narrow terminal); subagent rows (effort shortfall, inherited, budget, sparkline, non-agent rows left alone, narrow panel, no `jq`, each agent held to its definition, the project's definition winning, the effort sent from the pace-band mod's file, a broken file ignored); the model against the settings (smaller, another family, the project's settings winning, `opusplan`, switched off); the installer (clone, someone else's status line, uninstall, plugin layout rendering through the launcher). Tests run in a throw-away `HOME` with a fixed clock.

## License

MIT © 2026 Maxim Tsalkin — see [LICENSE](LICENSE).
