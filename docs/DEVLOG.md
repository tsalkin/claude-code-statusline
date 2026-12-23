# DEVLOG

Engineering log: what changed, why, and what bit us. Newest first.

## 2026-12-24 — BL-49 seen live; the cold-cache hint in a narrow terminal (BL-35, `86f5c22` in `main`, pace-band 0.29.2)

**BL-49, seen.** 05:17 GMT+8: the speed file held two lines, the first in Russian; `STATUSLINE_LANG=en` said `⚡2.6%/h 4.6× · 1h 40m left today` over it, `ru` said the same in Russian. Closed.

**BL-35, looked at.** A copy of the mod whose `coldOf` returns an expired cache of 346k, in a real terminal (2.1.357, `--setting-sources project,local`, no prompt sent, so free). At 150 columns the whole hint; at 80 `cache cold: next messa…`: no price, no `/clear`; at 50 nothing.

**What.** Three forms, the longest that fits: the full one, `cache cold: 346k to re-cache, /clear costs less`, `cache cold 346k, /clear` (23 columns, what 80 leaves beside the mode and the agents). The limits' words follow only where they fit whole, or the "…" takes the last sign of the price.

**The row's arithmetic, measured, not read.** Twice the count was wrong and only the screen showed it. `hint` leaves out the permission mode's pill (`⏵⏵ auto mode on`, 16 columns) though the line shows it; the `StatusLine` row's `columns` are four fewer than the terminal's (206 of 210). `SessionMode` came with an empty list in auto mode, so the pill's width cannot be asked: the widest is counted (25, bypass), none where the line opens with "?". At 110 columns this gives the least form where the middle one would have fitted: the price of not knowing. Right after the start `◐ medium · /effort` stands at the row's right and cuts the tail; gone within 80 s, not counted.

**Checked.** Seen whole at 80 and 110 in English after the fix; four breaks of four caught by the hint's test (room not passed, the row before it not counted, the limits' words always added, the pill not counted). Redaktsiya changed the two Russian forms (`кеш остыл: 346k заново, /clear дешевле`, `кеш остыл: 346k, /clear`): seen whole at 125 and 80. Not seen: a session that went cold by itself.

**The gate's catch.** The first full run was red, five tests of the first session's hint: they hand no `hint`, `hint.startsWith` threw, and a throw in this hook takes every word of the hint down. One test file had been run after each edit; the whole mod's set takes 20 s and would have shown it at once. `version-gate.sh` now names the red tests with their reason, and `test-one.sh` names the command for the whole mod. Now a missing line counts as empty. Gate green on 2.1.357/2.1.355, 138/138 and 529.

## 2026-12-24 — 0.29.0 pushed; BL-49 and BL-48 in `main` (`9985cc3`, pace-band 0.29.1)

The owner pushed `6491bea` (checked by `git ls-remote`). While the push was waited for, BL-49 was rebased on `main` and BL-48 on top of BL-49, and one full gate ran on the two together: the tree that was then fast-forwarded into `main` is the tree that was checked. Green on 2.1.357/2.1.355; about five minutes under `nice` at a load average near 280. The commit names in the two entries below are from before the rebase: `0ab785d` is now `3725d2e`, `84ff586` is `0c28079`, `0a11085` is `9985cc3`, `54ddf08` is `8208521`.

*Not seen live yet:* right after the merge the speed file had one line, written by a session opened before it.

## 2026-12-24 — the /pace picture, drawn from the mod's own tree (BL-48, branch `bl48-screenshots`, `84ff586`; Redaktsiya's words `0a11085`)

**What.** `pace-pane.png` was the owner's capture with words older than 0.15.0 («14% to spare»). Now `scripts/line-shot.py` copies the mod into a temporary folder, runs `scripts/pane-shot.test.ts` there in Claude Code's test kit, takes the tree of the pane (`ui.drawn()`) and draws it. Every word, bar and colour is the mod's; only the figures are made up, and they agree with `pace-last-turn.png`. The colours of the context rows are a sample too: taken from the old capture, since the kit has no theme. The pane as text in the mod's README is the same output (`--text`). The other two pictures came out byte for byte as before.

**Why the kit and not a live pane.** A live session shows the account's own limits, and the owner's plan has no 5-hour one.

**Pitfalls.** The kit does not take `TZ`: the pane writes the machine's local time, so the sample's clock is local too. `console.log` of a test comes out on stderr; the first look merged the streams and hid that, and the script searched stdout. The sample file is outside the mod's folder, or the gate would run it as a test.

**CANI.** One refusal: a path mask without quotes (`docs/*.png`), the eighth of its kind; the guard stopped it before it ran, and the memory does not hold the habit. No new rule: the guard is the carrier.

## 2026-12-24 — the speed in the line's own language (BL-49, branch `bl49-speed-language`, `0ab785d`, pace-band 0.29.1)

**What was wrong.** `pace-band-speed.txt` is one file for every session and held ready words, so an English line said «сегодня хватит на 4ч» when a Russian session wrote last.

**What.** The mod adds a second line with figures, `<%/h>|<times the allowance>|<over|lasts|minutes left today|>`; `statusline.sh` says them with its own word table. The first line keeps the text. Why a second line and not new fields: the line and the mod are two plugins and update apart. An older line reads the first line only and shows what it always did; a new line with an older mod finds no figures and shows the text. Figures that are not figures fall back to the text too.

**Two tables of one text.** The words now live in `hooks/words.ts` and in `statusline.sh`; `tests/speed-words.py` holds them equal, no-break spaces included.

**Checked.** Red first (five new cases of the line, the word check, two of the mod's tests), then green; four breaks caught, each by the check meant for it: figures ignored, hours rounded down, a word changed in one table, the session's decimal mark in the figures. Gate green on 2.1.357/2.1.355, 138/138. `/pace line` reads the new lines in both languages. *Not looked at live:* it waits in the branch for the push of «3504 А».

## 2026-12-24 — README pictures of the present line, drawn and not captured (BL-48, branch `bl48-screenshots`, `54ddf08`)

**What.** `docs/screenshots/line.png` (two states: early in a session, and the 5-hour limit ahead of its time) replaces `macos.png`; `pace-last-turn.png` redrawn. Both come from `scripts/line-shot.py`: the real `statusline.sh` in a throw-away home on sample figures, its colours drawn by headless Chrome. The Windows screenshot stays with its caveat until one is taken on the Surface. Captions are with Redaktsiya (`podpisi-k-snimkam-readme`); not in `main`, so not in the push of «3504 А».

**Why not a capture.** A live session was tried first (2.1.357, one short prompt). The owner's plan sends no 5-hour limit, so a live line has no `5h`, which most readers do have. And the speed text on the line came in Russian under `STATUSLINE_LANG=en`: `pace-band-speed.txt` is one file for every session and holds ready words, in the language of the session that wrote it last (BL-49).

**Pitfall.** Headless Chrome writes the picture in about a second, then hangs ten more at teardown and exits with 2 ("Teardown watchdog expired"). The proof is the whole PNG on disk, not the exit code; the script stops its own Chrome.

**CANI.** (1) The live probe typed `/pace` into a question Claude Code had put in place of the prompt («Teach auto mode about your environment?»), and Enter took «Yes»: `/auto-mode-setup` opened. Its next question was closed by Esc; `~/.claude/settings.json` was not written (mtime 01:34, before the probe). `scripts/command-look.py` now types nothing while such a question is on the screen and stops. Checked: its test for the question matches the saved screen with the question and not the one without; the normal look runs (`/pace line`). A live look with the question on screen was not repeated. (2) `scripts/multi-write-guard.py` refused a tool's own text for two files in its temporary folder; writes under a `mkdtemp`/`TemporaryDirectory` variable no longer count, two project files beside one still do (self-test, both ways).

## 2026-12-24 — the first screen in `main` with Redaktsiya's words (`18afa7f`; BL-40…BL-43, pace-band 0.29.0)

**For those who have the plugin.** The limits now count what is used, not what is left: `5h used 30% 2h10m · 7d 12%` where the line said `H:70% 2h10m W:88%`. `STATUSLINE_LIMITS=left` brings the old view back; the colours and their thresholds still go by what remains. Also new: `ctx` before the context bar, `cache 91%` for `◈91%`, no `⚡auto` when Claude Code names no effort level, `limits after the first reply` on the first screen, the session time from the first minute. `/pace line` explains the line on screen.

**The words.** Redaktsiya answered all four letters. On the line only the `jq` message changed. The `/pace line` phrases have one form («сколько», «когда», «почему»). One error of meaning was hers to find: the README said «the context is 30 % full», and the figure is the way to compaction. Put in from her tables by a script, so the no-break spaces are hers.

**CANI, on the way.** (1) Redaktsiya's knock had no receipt: the turn ended on a background run, the stop guard gave it back. The receipt is now the first call of such a turn (`CLAUDE.local.md`). (2) `scripts/multi-write-guard.py` let through two of our own scripts that wrote 3 and 7 files by a helper (`def rw(p, f)`): it now counts the files in the helper's calls; the old guard is silent on both, the new one denies. (3) A time ahead in the handoff again, caught by `future-time.py` before the commit. Hub letter `cani-24-12-slova-vneseny`.

**Two additions of ours at her hints:** a line under the README's example about the first screen (her sentence in Russian; in English, the sentence she gave for the table), and the last turn's row («what it added to the context and to 5-hour usage», after her `legend.turn`).

**Checked.** Gate green on 2.1.357/2.1.355 (line 132/132, mod 527/527, `tsc`, `validate --strict`). `/pace line` seen live at 80 columns: the long phrases wrap whole. The phrases for a cache miss and the last turn were not on that screen. In a probe without user settings the line speaks Russian and the mod English: the script reads `~/.claude/settings.json` itself, the mod is not given it. Not so in a usual session.

## 2026-12-24 — BL-44, on paper: does «over today's norm» warn of anything (`docs/research/sl-i4/norm-days.ts`)

**Asked.** The plan's own measure (Sl-I4, section 5): the days over the norm in weeks that did not run out; more than half, and the number frightens for nothing. The three closed weeks of the store, each day by the norm the mod had for it, a reset key not known before it was pressed.

| Week, reset | Demand | Days over the norm in working hours | Over by a quarter | Over the norm in calendar days |
|---|---|---|---|---|
| 09.12 | 193 % | 4 of 8 | 4 | 4 |
| 16.12 | 191 % | 3 of 8 | 2 | 5 |
| 23.12 | 95 % | 4 of 8 | 4 | 5 |

**Read.** Half the days over in the one week that lasted, 7 of 16 in the two that would not have without a key: the day over the norm does not tell one kind of week from the other. On 16–19.12 every day was over, by 30–66 %, and the week still closed at 95 %: the days after spent less. *For BL-44:* the norm is a budget to plan by, not an alarm. No warning colour and no notification on the day over it; say what it costs instead, the norm of the days left (18.12: 20.8 against 12.5, and the next day's norm is 10.6). The norm in working hours, not calendar days: fewer days over in the week that lasted (4 against 5).

**Not known.** One week that lasted is too few for the measure itself; the plan asks four weeks. The half-count offer (from 22.12) is in neither norm. Again after each reset: `nice -n 20 bun run docs/research/sl-i4/norm-days.ts`.

## 2026-12-24 — BL-42: `/pace line`, the status line sign by sign (`b9f5761`, in `main` 24.12)

**What.** pace-band 0.29.0. `/pace line` answers in the transcript: each sign of the line on screen and a phrase, in the mod's language, no model request. In the first session after an install the hint under the prompt reads «/pace line explains the status line, /pace shows your limits», until the line is explained or `/pace` opened; whoever had the mod before (a limit window in the store) never sees it. Both READMEs, the mod's README and the last step of `setup` name the command.

**Choices.**
- *The row's text is the source, not the script.* A `--explain` in `statusline.sh` would explain the blocks that could be there; the text gives the ones the person sees, after the fit to the width, whoever ran the script (a `statusLine` command or the mod). Another tool's line: said so, nothing guessed.
- *Held to the script by a test.* `tests/gen-legend-parity.py` takes every line of the status line from `tests/expected` into `hooks/legend.parity.ts`; the mod's test reads each to the last character. A new sign without a phrase is red: `tests/run.sh` compares the file, `plugin test` reads it.

**What bit.** `7d 65%` with no countdown before it: the window's name read as the time to reset («7d»). The parity test found it on its first run.

**Checked.** On `4ae1cf7`: line 132/132, mod 525/525 on 2.1.357, `words-check`; four breaks caught. Live on 2.1.357 at 80 columns: the command. The words are Redaktsiya's (letter `pace-line-frazy`).

**The hint, seen live (24.12, 04:00): two faults no test had.**
- *Cut.* At 80 columns some 27 characters are left for the tail: «7d ⇡2.6 · /pace shows …», the command for the line never seen. `/pace line` now comes first, ahead of the figures. And a try before the first reply («no line yet») took the hint away with nothing explained: it stays now.
- *A race.* No hint in five starts of eight: the store held `pace:seven_day` and no `pace:hello`. The first measurement stored the limits before the session start came to ask «anything kept?», and a new install read as an old one. `recordLimits` now notes, before its first write, whether the store held a window. After it: three starts of three, `pace:hello` there.

On `b9f5761`: gate green on 2.1.357/2.1.355 (line 132/132, mod 527/527, `tsc`, `validate --strict`); four breaks caught, by the hint's own cases. *A first session again, at will (CANI):* `scripts/first-session-look.sh [out] [columns]`, run from the branch's copy. The store goes by the mod's name, so a copy of the mod under another name starts empty; the owner's store is not touched.

**`scripts/command-look.py`** sets the pty's own size, as `screen-look.py` does (it drew at 80 columns while saying 150), and takes the columns as its last argument.

**`scripts/future-time.py --staged` (CANI).** The check was red in the very command that went on to commit. It now stands in the way: `.git/hooks/pre-commit` (local) runs it on the lines being committed.

**`scripts/reverse-check.sh` (CANI).** It said «caught» without naming the red case, and said it too when the test command had not run at all (exit 127). Now it prints the `FAIL` lines of `tests/run.sh`, the end of the output when no case is named, and refuses on 126 and 127.

## 2026-12-24 — BL-43: one command on top of the README (`9759261`, in `main` 24.12)

**What.** «Quick start» first in both READMEs: the install in one shell command, `jq`, an example of the line without setup and what each part says. `setup` no longer asks about subagent rows on Claude Code 2.1.326 or later with pace-band on. The catalog's description says the line appears by itself.

**Seen live (2.1.357, one Sonnet turn).** No `subagentStatusLine`: the mod drew `general-purpose · sonnet-5-6 ⚡inh · ▱▱▱▱ 0%`. `claude plugin list --json` gives `pace-band@tsalkin`, `enabled: true` after a clean install on 2.1.357 and 2.1.356, so setup can read it. BL-41's first screen: the whole phrase at 110 columns, dropped whole at 80.

**A false alarm.** The old probe (`docs/drafts/agentrow-probe/bin/drive.py`) sets `COLUMNS=150` and leaves the pty at 80, and the line came out cut, «лимиты после…». A probe of widths must set the size of the pty itself (`TIOCSWINSZ`) and leave `COLUMNS` out, or give both one figure. `scripts/screen-look.py` had the same flaw; it now sets 150 in both.

**Left.** The screenshots show the old look (`H:`, `W:`): a caveat above them now, new ones after the release (BL-48). Not checked: setup itself in a live session, the full gate.

## 2026-12-24 — BL-41: the first screen and the marks without README (`147acf8`, in `main` 24.12)

**What.** `ctx` before the bar and `cache 95%` for `◈95%` (`контекст`, `кеш` in Russian). No `effort` in the payload: no block, where the script used to put «auto». Before a session's first reply: «limits after the first reply». The session time from the first minute. Without `jq`: the command for this system.

**Choices.**
- *The phrase about limits* shows when the context is empty and no window came. With an API key or a cloud provider named in the environment it stays away: limits would never come. A Console sign-in without such a variable still sees it until the first reply; not checked live.
- *Narrow terminals.* The word `ctx` goes after the session time, before any other block, and comes back when a block dropped later left room. `cache` has no short form: the line is 9 columns longer in English, so at 100 columns the full fixture loses the cache block where it kept `◈95%` before.
- `◈` is gone from the line: one sign fewer to explain.

**Checked.** Line tests 131/131, six breaks caught. Not checked: the gate, a live screen, whether Claude Code hands `ANTHROPIC_API_KEY` to the script. The words wait for Redaktsiya, with BL-40's.

**Tests in parts (CANI).** `tests/run.sh --only <pattern>` runs the cases whose name matches, 22 seconds for the first-screen group against 200 for the set. The set stays the proof.

## 2026-12-24 — BL-40: the limits as used, named by a word (`2fd1220`, in `main` 24.12)

**What.** `5h used 30% 2h10m · 7d 12%` (`5ч расход 30% 2ч10м · 7д 12%`) for `H:70% 2h10m W:88%`, owner «3477 А». `STATUSLINE_LIMITS=left` gives the old view, byte for byte on two fixtures.

**Choices.**
- «расход», not the option's example «потрачено»: `/pace` says «расход» for the same figure, the owner's own correction of 23.10. The word is Redaktsiya's to settle (letter of 24.12).
- The word stands before the number: `30% used 2h10m` reads as time used.
- `STATUSLINE_LIMIT_OK`/`WARN` still count what remains, so a saved config keeps its meaning; the colours do not move.
- The number is rounded, as `/pace` does: 29.4 used is 29 %. The old code cut the remainder down, 70.6 → 70.
- The labelled block is 12 columns wider in English. At 60–70 columns the effort gives way to it; narrower still, the word goes first, then the limits.

**Checked.** Line tests 125/125 (seven new). Three breaks on purpose, all caught: no rounding, colours by the used figure, the word kept in a narrow terminal. *Not checked:* the full gate, the live screen.

**CANI, the same night.** The memory advised the zsh qualifier `(N)` for an empty mask. The tool's shell runs with `nobareglobqual`, so it never worked here; the note is corrected, the hub told.

## 2026-12-24 — Sl-I4: what pace-band does next, January to June 2027 (`docs/research/2026-12-24_sl-i4_next-half-year.md`)

**What.** One agent, Opus 5.6 · high (owner «3478 Б»), 16 minutes. 28 issues of Claude Code, 12 candidates, a plan with a stop on 15.03: no word from a stranger by then, the functions «for others» stop.

**The turn it makes.** People do not ask when the week ends; they ask what it went on and whether a percent got cheaper. They count the price of 1 % by hand. The mod has that figure (`kOf`, `hooks/pace.ts:347`) and shows it nowhere by itself. A forecast is common: 104 of 764 limit mods by the agent's rough filter.

**Checked by the main session.**
- Six issues by `gh api` (#102667, #116550, #103376, #101847, #101685, #105122): dates, votes and replies as in the report.
- The list of mods: 10 069 of kind `mod`, ours not among them. The «104 of 764» is a filter by words; mine, wider, gave 164 of 1257: the order holds, the figures are not exact.
- The hand counts of «1 %»: a plain search over the saved comments finds 35 by 25 people; the report's 27 by 18 is the same thing sifted.
- `model_scoped` is in the 2.1.357 binary and not in the mods' types. BL-12 was in the code since 0.21.3: closed.
- The report's start time was wrong (01:16 for 01:48), corrected; Sl-I2's too. The refused ccusage search (422): not looked into by the agent; the repository is `ccusage/ccusage` now, the old name redirects, so the old name in the search is the likely cause.

**Not checked by anyone:** whether claude.ai's own usage page foretells the day the limit ends (two people say so), whether the live `/usage` gives agents in percent of the week, the prices of the work.

**The owner, «3481 А»:** the plan is taken — BL-44 (January), BL-45 (February–March), BL-46 (March–April), BL-47 (the check of 15.03). Publications and entries in lists are not part of it: asked apart.

**Was Opus enough:** yes for this digest. It argued against its own three functions and named what would overturn the plan.

## 2026-12-24 — CANI: the owner's word cited without the option's text; `scripts/cited-decisions.py`; Sl-I4's prompt

- **What.** Our answer to the hub (23.12) said the owner had named Fable for Sl-I4 in «2863 Б». The option names no model; Fable stood in the WantMore plan, our own text. The hub read the question and found it before the owner chose (№3478: Opus, «Б»).
- **Class.** A guess passed on as a checked fact: the second time after 22.12, so words in the memory were not enough.
- **Now.** `python3 -I scripts/cited-decisions.py <files>` prints beside every «NNNN Б» the text of that option; red where the question or the option is missing or the answer was another letter. It judges no meaning, the reader compares. Self-test in `tests/run.sh`; run it before a letter or a question that leans on the owner's word (`CLAUDE.local.md`).
- **Sl-I4's prompt** (`docs/research/2026-12-24_sl-i4_next-half-year_PROMPT.md`): the owner's two choices as the options' own texts, not retold.

## 2026-12-24 — Sl-I2: the line through a newcomer's eyes (`docs/research/2026-12-24_sl-i2_new-user.md`)

**What.** One agent (`ispolnitel`, the subscription, owner «3192 Б»), 10.5 minutes: the first install from `57968f1` on 2.1.357 and 2.1.356, every sign of the line on three fixtures, ten look-alikes with links, twelve edits. They are BL-40…BL-43.

**Checked again by the main session.**
- The two directions in one line: `full.json` in a clean `HOME` gives `42% (420K/1000K)` (used) beside `H:70% W:88%` (left), and `words.ts` says `% used` with `5h`/`7d`. In Russian the week is `Н:`, which looks like the English hour `H:` (`statusline.sh:156–157`).
- `⚡auto` on the first screen is our stand-in for an absent `effort.level` (`statusline.sh:189`), not a mode.
- One command installs both plugins from the real GitHub into a clean config, exit 0 on 2.1.357: `claude plugin install pace-statusline --marketplace tsalkin/claude-code-statusline`.
- Four complaints cited from other projects exist under those titles (ccstatusline #391, #124; claude-hud #240, #897).

**Taken from the report, not checked again:** the look-alikes' stars, dates and default direction; the prices of the edits. **Not seen by anyone:** the live first screen, setup's questions, Windows, an API key. No user of ours has complained: the repo has no issues (the agent's `gh api`).

**Decided 24.12, owner «3477 А»:** the limits read as used, named by a word, the old view as a setting (BL-40, not started). «Left» has stood since the first commit (`714be31`, 22.09); no owner's decision about it was found in DEVLOG or the README.

## 2026-12-23 — pace-band 0.28.1: a reset key on a week little used; the marks on two closed weeks; the unpushed code read

**Why now.** The owner presses the one-time reset on 25.12 at 15:29 GMT+8 (hub letter `tyazhyolye-raboty-do-sbrosa`), two days into a week counted by half: 3 % used on 23.12 17:19. The mod knew a key only by a fall of ten points or more (`RESET_DROP`), set when keys came at 99 %. Pressed at 8 %, the fresh 0 was dropped as a stale answer, and `/pace` would have kept 8 % until the use grew past it. The same ten points guarded against late answers with the old figure.

**What changed** (`f2f8301`, `hooks/pace.ts`). `isKey`: also a fresh reading of 2 or less, two points or more down, where the week passed that figure over an hour ago (longer than an answer is on its way). `oldFigureRise`: a late answer is held from nearly all the key gave back, where that is under ten. Tests: 9 in `reset-key.test.ts`, 2 in `offers.test.ts` (the key of 25.12 inside the offer: steady work is foretold as it comes). Red on the old code; gate green on 2.1.357/2.1.356 (513); three reverse steps red.

**Sessions opened before 23.12 17:23 run the older mod.** One newer session with an answer after the key is enough for all: the figure lives in the shared store. *Check on 25.12 after 15:29:* `pace:seven_day.keys` has the key, `/pace` reads near 0.

**The code since `origin/main`** (0.27.1–0.28.1: `cold.ts`, `offers.ts`, `others.ts`, the changes in `pace.ts`, `register.tsx`, `words.ts`, `statusline.sh`) read whole against the figures' meaning: nothing to fix found beyond the key above.

**The marks of 15.12** (`docs/research/sl-i1/closed-weeks.ts`, new: every hour of days 2–7 with the mod's own functions, the offer counted; 2 s):

| Week reset | fact | mean miss d2–d6, G1 / 72 h | range covers | firm «runs out», hours | soft, G1 / 72 h |
|---|---|---|---|---|---|
| 16.12 | 191 of 199 | 36.3 / 58.0 | no range (one week of history) | 0 | 95 / 86 |
| 23.12 | 95 | 58.6 / 32.8 | 88 % of 143 h, mean width 103 | 15 | 94 / 92 |

- Mark 1 (G1 no worse on two of three weeks and lower in sum): one week each, the sum is 94.9 against 90.8, G1 behind. **30.12 decides**; until then nothing changes. G1 lost on 23.12 because last week's shape was the intensive's.
- Mark 2 (cover 70–95 %): holds, but the range is so wide it says little.
- Mark 3 (the firm signal never false): **broken**, 17.12 13:00 – 18.12 03:00, low edge 100–129 against 95. The offer blurs it: the last ten points came at half count, so the same work at the usual count would have been about 105, over the limit.
- Limits of this check: both ways are given the offer's dates for hours before anyone knew them; day 1 is left out (no forecast is shown there); the week of 30.12 will hold a reset key and the offer.

## 2026-12-23 — the week's fact against the forecast; the limit's weights on a third week; Claude Code 2.1.357

**Claude Code 2.1.357** (npm `latest`; `stable` 2.1.352; notes: «Bug fixes and reliability improvements»). Gate `version-gate.sh 2.1.357 2.1.356` green (line 117, statusline-band 502, report-check 11, both binaries); mod API: 0 changed declaration lines. Environment variables, beta headers and model names in the binaries: the same sets; every name that looked new was looked up in both files, none is new. Nothing newer than 22.12 on claude.com/changelog and in the platform notes. Read again for the fleet: the breaking changes of 5.6 (400 on edited earlier turns, `schema_enforcement_failed`, thinking always on in Sonnet 5.6) went out in the hub's letters of 22.12; the experimental advisor of Claude Code turns off on 05.01.2027, and no fleet project uses it (`fleet-grep.sh`: only the SDK's own `types.py` in tsalkin-ai and transcripts). Nothing urgent, no letter about the version.

**BL-39, the first edge: the forecast held.** 22.12 15:12 at 90 % pace-band 0.27.4 said 96 % at the reset (92–102); the code before it «may run out», 23.12 ~09:00. Fact: 95 % at the last reading, 23.12 10:08; $3.3 more by the archive before the reset at 12:00, under 0.1 of a point. No reset key was used in this week. The second edge is 04.01 08:00.

**The weights of the weekly limit** (`docs/research/sl-i1/weights.py`, new: every closed week in the store, a dollar inside the offer counts by half; reads only, 1 s). Weights in use 14.1 / 7.6 / 271.7 ($ a point: non-Fable / Fable / cache read):

| Week reset | mean miss, own offset | mean miss, no offset | foretold at the last sighting / read |
|---|---|---|---|
| 09.12 | 0.46 | 0.56 | 194.1 / 193 |
| 16.12 | 1.22 | 1.54 | 192.5 / 191 |
| 23.12 | 0.70 | 2.06 | 100.4 / 95 |

- They stay. A new fit on all three weeks gives 13.4 / 7.5 and a cache-read price below zero: the data cannot pin that one, so a fit is no reason to change the instrument. Pairs of weeks give 11.9–19.8 for non-Fable.
- G2 (named beforehand: at most 2 points mean on this week) passes with the week's own offset and sits on the edge without it (2.06): the weights ran about 5 % high this week.
- This week says nothing on Fable: $19 of it.
- The offer does count by half: 27.9 list dollars a point before 22.12 03:00, 53.4 inside. 5.6 models were 95 % of the dollars inside, so a 5.6 dollar weighs about as much as a 5.5 one (26.7 against 27.9, on 9 points only).

G1 against the 72-hour forecast and the range's cover on this week: the entry above.

## 2026-12-23 — Claude Code 2.1.356: gate green, nothing to change, no letter to the hub

- The owner asked what is new, what it means here, and what is urgent for the fleet. The only new version is 2.1.356 (npm `latest`; `stable` is 2.1.352); its notes say only «Bug fixes and reliability improvements». Everything up to 2.1.355 is reviewed here and by the hub (`claude-code-watch.md:9`).
- Gate `version-gate.sh 2.1.356 2.1.355` green (statusline-band 502, report-check 11, both binaries). Mod API: 0 changed declaration lines. Names in the binaries: the same environment variables, beta headers and model names; no new `tengu_` flag found (the search's «new» names were neighbouring text glued to names that 2.1.355 has too).
- Apps, 22.12: claude.ai Projects can message each other (beta; Pro, Max, Ultra; the first message asks «Allow once / Always allow»). That is between cloud projects on claude.ai/code, not between local sessions: it does not replace the pool's letters and knocks. Platform, 22.12: Resumable Messages (beta `resumption-2026-10-08`), an API feature; the line and the mods call no API. Neither is urgent; `cc-watch.py --delta`, which the hub reviews by, lists both.

## 2026-12-22 — pace-band 0.28.0: the price of the next message in a cold session (BL-35)

**What.** Once the prompt cache of a session expired and the next message writes 100k tokens or more again, the hint line under the prompt says so before it is sent: `cache cold: next message re-caches 346k ≈ 0.2% of the week, /clear costs less`. Quiet while a turn runs, in shell mode, and after a compaction until the next answer tells the new size. `hooks/cold.ts`; the figures are the engine's own `promptCache` (Claude Code 2.1.333+).

**`/clear`, not `/restart`.** The backlog row said «`/restart` is cheaper». It is not, in a session already cold: `/restart` is a message there too and pays for the same rewrite first. It saves only when run before the pause.

**The share.** List price of a one-hour cache write by family, over the K the mod measures, times 14.1/28.75: K is taken over all the spend, half of it cache reads that hardly count (`scripts/limit-weights.py`). The year-end offer halves it. No share for models before Claude 5, before K is measured, or under 0.05 %. This is the mod's first price table: a new generation's prices must be put there (`WRITE_1H`).

**Checked.** Gate green on 2.1.355/2.1.352, 502 tests; three reverse steps red. In the line's files of 18 cold sessions of the fleet the expiry is in the past in all, the size is there in 15 (100–355k) and 0 in 3. Not seen on a live screen: the cut of a long hint in a narrow terminal is not checked. Not covered: a session resumed after a restart, which has no figures before its first answer.

**Redaktsiya's words** (letter `ostyvshij-kesh-0-28`, pool `eb2056e2`), in as written (`c16467a`, gate green, `main`). My Russian «дешевле /clear» also reads «cheaper than /clear», the opposite: now «/clear дешевле». «Next reply» → «next message». Their signal taken too: «ahead of its time» → «ahead of schedule» in the README and the description.

**The gate took a folder for a version.** `~/.local/share/claude/versions` holds `bundles/` now, `version-gate.sh` without arguments picked it as the oldest version and went red; `check-engine.sh` sorted whole paths as text. One list for the three scripts, `scripts/cc-versions.sh`, test `cc-versions`, reverse step red (`3c7feb6`, in `main`).

## 2026-12-22 — CANI: a guess written as a fact

Three cases of the day, one root. Hours put by eye («~16:30» at 15:17) went into DEVLOG, RESUME and two letters. «Close to the 25 KB limit» was measured in bytes, the limit counts characters. «The razbor courier will stop» at the sign-in's end was said to the owner and in the knock without reading the code around the call: the hub showed that only the knock is lost. Now: `scripts/future-time.py` finds a time of today later than the clock (test `future-time`); `version-gate.sh` prints how many notes the version has (the 160 of 2.1.354 had been read for the models only, and the effort check was missed); two rules in `CLAUDE.local.md`. The consequence claim has no mechanism, only the rule.

**The sign-ins, 22.12 17:45 GMT+8, by `claude auth status`:** Mac 20.01.2027 03:25, Surface `MaxRem` 21.01.2027 15:17, Surface `maxim` 14.01.2027 21:25.

## 2026-12-22 — the notes of 2.1.354 read whole: the effort check held new models to the wrong level

**Context.** The owner asked what the Claude Code updates mean for this project and the fleet. Nothing newer than 2.1.355 (npm `latest`, 22.12 17:18 GMT+8); 2.1.355 against 2.1.354 by the names in the binaries: no new settings or environment variables, internal flags only. The notes of 2.1.354 (160 lines) had been read for the models only.

**Found here, fixed.** 2.1.354: «Opus 5.6 and Sonnet 5.6 start at medium; a level saved for 5.5 doesn't carry over; set it again with /effort». `/effort` writes `modelSettings.<model>.effortLevel`, and `statusline.sh` compared with the general `effortLevel` only: Opus 5.6 put at medium on purpose stood red «(≠high)» for good. Now the level saved for the model wins, `effortLevel` is the fallback, and the older models Claude Code holds to `effortLevel` stay as they were (the subagent rows have had this since 2.1.317). The kept answer (10 min) is dropped when the user's settings change. Not saved yet = still «(≠high)»: right, the old level did not carry over. Test `effort-own`, 115/115.

**Checked, nothing to do here.** `SubagentStop` reverted, `mcp_tool` hooks retried: not used. `/usage` Stats counted tokens 2–3 times over: `spend-archive.py` counts a response once by request and message id. Agents with Read, Grep, Glob only got the conversation's last messages (2.1.347–2.1.353): the fleet's only such agents, `zamer-*`, ran on 22.12 on 2.1.354 (595 transcripts since 14.12).

**`MEMORY.md`'s limit counts characters, not bytes.** Probe on 2.1.355: 34 858 bytes, 19 656 characters, 152 lines of Cyrillic loaded whole, last line included. `wc -c` overstates it nearly twice; this morning's letter to the hub called two projects «close to the limit» by bytes, and they are not.

**To the hub:** the sign-in ends 28.12 22:07 GMT+8 (`claude auth status`), and the memory correction.

## 2026-12-22 — pace-band 0.27.4: the forecast through the half-count offer (BL-39); Claude Code 2.1.355

**Context.** From 22.12 03:00 to 04.01 08:00 GMT+8 Anthropic counts use by half towards the five-hour and weekly limits (support.claude.com, article 19096155, read 22.12: Pro, Max, Ultra, Team, seat-based Enterprise). The hub asked whether the forecast lies at the two edges.

**It did.** On the owner's week, dollars a point (spend archive at list prices over the store's ticks): 27.9 for 70→78 %, 25.5 for 78→85 %, then 51.8 for 86→90 % after the start. The mod took its rate from 72 hours and its shape from last week, both in points of another worth:
- *Now, on the live store (22.12 15:12):* the old code said «may run out», 23.12 ~09:00; the new one says 96 % at the reset (range 92–102). **To check against the fact at the reset, 23.12 12:00.**
- *04.01, on steady made-up weeks:* at 0.55 a point an hour the old code foretold 45 % on 02.01 and 04.01 where 60 comes, at 0.8 it foretold 67 where 88 comes: 15–21 points short, on the side where «it will last» is wrong. The new one is within 0–2.

**What changed.** `hooks/offers.ts`: the offer's dates and weight, and the arithmetic. A window's history is turned into points at the usual count (`atUsualCount`) before rates, shapes, past misses and K are taken from it; the hours ahead are weighed by how each will count (`hoursAhead`, `countedMs`). Readers changed: `rateOf`, `usualRate`, `shapeOf`, `weekRange`, `weekForecast`, `kOf`, `paceNow`, the allowance (one function now, `allowanceOf`; it was written out twice in `register.tsx`), `hourChart` from the ledger. A window no offer touches comes back as the same object, so nothing changes outside the offer.

**K in the store keeps its meaning** (`pace:k`: dollars a point as use counted at `at`), because sessions on the older mod share the store; the session turns it into K at the usual count when it reads it.

**Left as it is, on purpose.** «vs the same point last week» and the day's share stay in points of the limit as read: both are facts about the limit, but a week in the offer compares with one before it at half. «Even line after …» does not weigh the hours across an edge. An account made after 21.12 is not in the offer: with all its history inside, its forecast is right until the reset passes 04.01, then too high, never too low. If Anthropic ends the offer early, `to` in `offers.ts` changes by hand.

**Tests.** `offers.test.ts` (19): steady work foretold exactly at seven moments around both edges, the week, the five hours, K, the chart; `pace-view.test.ts` +2: K across the edge through the store, read and written.

**Claude Code 2.1.355.** Gate `version-gate.sh 2.1.355 2.1.354` green before this change; mod API: 0 changed declaration lines; the notes say only «Bug fixes and reliability improvements». No letter.

## 2026-12-22 — Claude Code 2.1.354: Opus 5.6 and Sonnet 5.6; nothing to change in the line or the mod

- Gate `version-gate.sh 2.1.354 2.1.353` green (line 113, statusline-band 475, report-check 11). Mod API (`mod-api-diff.py 2.1.353 2.1.354`): 0 changed declaration lines.
- Live probe of `statusline.sh`: Opus 5.6 at high, Opus 5.6 at medium «(≠high)», Sonnet 5.6 «(≠opus)» all right; family and short name come from the id, so no list needed 5.6.
- **What would have gone wrong:** `docs/research/sl-i1/prep.py` prices by exact model id, so the checks after 23.12 and 30.12 would have dropped every 5.6 response as unpriced. Added both at the 5.5 prices (Anthropic's pricing page, 22.12); the default run still gives the 15.12 `data.json` byte for byte (`cmp`).
- **For the checks after 23.12:** the 16.12 week is now mixed, 5.5 and 5.6. The API prices are equal; whether the limit weighs a 5.6 token the same is not known. Fit the weights with 5.6 apart first.
- `spend-archive.py` run: 20 748 new rows, up to 22.12 04:46 GMT+8.
- **Then, the guard.** The same thing broke in three places at once (`prep.py`, the hub's `model-switch-note.py`, fabrika-kontenta's prices): a table keyed by exact model id goes stale without a word when a model comes out. `prep.py` now stops on a model without a price and writes nothing (before: a count at the end of its output). Test `prep-unknown-model` in `tests/run.sh`, 114/114; reverse step red.
- `scripts/multi-write-guard.py`: one variable given two file names (`p=…; open(p,"w")` twice) passed as one file this morning; now it counts as two and is denied.
- **Half count.** Anthropic counts use by half from 22.12 03:00 to 04.01 08:00 GMT+8 (hub letter `akciya-limit-vpolovinu-do-04-01`): BL-39, and the checks after 23.12 change (RESUME, Next 5).
- To the hub, `cc-2-1-354-modeli-5-6` (action): `model-switch-note.py` calls a normal move to 5.6 a substitution; scripts that ask for `opus`/`sonnet` by alias now run on 5.6 (tsalkin-ai's judges, dubbing in fabrika-kontenta and Grow); fabrika-kontenta's price file has no 5.6.

## 2026-12-21 — pace-band 0.27.2: Gemini rows said an old number; the Gemini app has its own quota («3352 В»)

**What the owner saw (20.12).** `/pace` said Antigravity's week had 49,8 % left; Antigravity's own settings said 0 % and «the 5-hour limit does not currently apply». The Gemini app's «Usage limits» showed its own two windows (current usage, weekly) at 0 % used — a separate quota, which the row «Gem» seemed to be.

**Root cause.** The Antigravity rows come only from agy's status line (`~/.claude/shared/ops/agy-quota.json`), written while an agy session is live. The last one was 19.12 13:28; use outside the CLI (the IDE) never reaches the file. The row did say its age, but last and small («◷ 1д 10ч»), after a confident number and a bar. The 5-hour window had reset since, so its row said «замеров нет» — read as «no 5-hour limit». No fresh source on disk: the IDE keeps nothing (searched its folders and Antigravity Tools' — only cached page code and February–March records); it asks Google when its settings open.

**Change.** `others.ts`: a row is `old` when its reading is ≥ 6 h old (`OLD_ROW`) and not stale — dim, no bar, «замер 1д 10ч назад · тогда ост. 49,8 %»; a used-up limit keeps its bar (use only grows until the reset). `paused`: a 5-hour row of a quota whose week is used up and not yet reset (quota = provider + bucket without its window, `quotaOf`) — «не действует, пока исчерпана неделя · ↻ <week's reset>». Antigravity is «agy»; «Gem» is the Gemini app (provider `gemini-app`, the hub's manual entry). Gate green on 2.1.353/2.1.352 (475 tests); reverse steps for both rules red.

**What bit us.** The Mac is on GMT+7 (owner on a trip): the old pane test matched «00:27», the clock said «23:27». Times in pane tests now match `\d{2}:MM`.

**Then, 21.12 — 0.27.3.** Redaktsiya answered both letters; their words are in (`1a20fa1`): «ост.» with a no-break space, «2.6% of 17.4%», «reading … ago», «не действует до сброса недели» / «inactive until weekly reset», README on «agy» and «Gem». The hub wrote the chat rows as plan `google-ai-pro`; the pane now folds `-`/`_` to spaces before the plan names (`4e38583`), so it reads «pro». Gate green on 2.1.353/2.1.352, reverse step red. The hub's letter closed; its question to the owner is №3355 (a fresh agy reading through Google's undocumented `v1internal:fetchAvailableModels`).

**Was open (now done).** Redaktsiya's words; the hub: chat rows by hand, live sources, a fresh agy reading only as a question to the owner (revising «3208 А») — letter `gemini-chat-i-svezhij-agy-3352`.

## 2026-12-19 — Claude Code 2.1.353: gate green, nothing to change; an addendum to the hub's review

- Gate `version-gate.sh 2.1.353 2.1.352` green (471 tests; `validate --strict`, `tsc`, `plugin test` for both mods on both binaries). Note 2.1.353 fixed `validate --strict` passing `commands`/`outputStyles`/`workflows` files that never load; neither `plugin.json` lists any.
- Mod API (`mod-api-diff.py 2.1.352 2.1.353`): `$.mcp.call(…, { asApp })`, `serverContent` and `_meta` on its result, toast `position` (desktop app and web only), `SessionInfo.draftsDir`, a folder for `<name>-for-review.md` texts the person is to approve (Claude writes there without asking; not in the release notes). The mod calls no MCP and toasts only in the terminal, so nothing to use now. Theme fix for `$.config.set`: the mod sets `language` and `refresh`, not a theme.
- The hub had already reviewed 2.1.353 (`claude-code-watch.md:9`, row 97). The addendum (`cc-2-1-353-dopolnenie`, pool `210ecfba`, no knock) covers only what that review leaves out: desktop notifications now show the start of the reply (changelog line 111; the fleet holds people's data, so it is the owner's call in `/config`), invisible characters copied as `U+…` codes (line 110), `draftsDir`. `fleet-grep.sh` (38 folders): no `mcp_tool` hooks; `claude purge` is never called; `ANTHROPIC_BASE_URL` appears only in lists of paid variables that get stripped.
- The hub's live GPT collector works (A): reading 10:29 checked at 10:36, `codex_live.error` empty; letter `gpt-zhivoj-ostatok-3255` closed (pool `18db7e72`).

## 2026-12-19 — other subscriptions: GPT stale, then «swapped»; pace-band 0.27.1 shows what is left (`f8057db`, `ba7bb60`)

- **Stale.** The owner's GPT window said 5h 32 % left, week 87 % left; /pace showed a 14.12 reading. The hub's collector runs only after `vneshnij.py` (last 18.12 12:03), and Codex's journals see only turns on this Mac — `thread_history_1.sqlite` had nothing after 23:40 while the window kept moving. The Codex app reads live: `logs_2.sqlite` logs `account/rateLimits/read` about once a second while open. One call through `codex app-server` (initialize → initialized → `account/rateLimits/read`) gave 69 % / 13 %, the window's numbers. Owner «3255 А»: the hub's collector asks that way every 10 min by launchd plus journals (letter `gpt-zhivoj-ostatok-3255`); by 03:28 the hub's file already held a live reading.
- **«Swapped».** The owner then read 7д 15,0 % and 5ч 81,0 % as swapped: GPT's window gives what is left (85 % and 19 %), /pace gave what is used. The windows were right (`windowDurationMins` 300 and 10080). Owner «3258 А»: the rows say «ост. 19,0 %», the bar still fills with what is used; 0.27.1, words to Redaktsiya (`ostatok-0-27-1`). Gate green 2.1.352/2.1.351; reverse step: `pct1(r.used)` in place of `pct1(100 - r.used)` → 1 red.
- **What bit us.** `sub-all.py` run from a worktree as the main copy's script read relative paths from its own root: the edit landed in the main copy, where the live mod loads, for about two minutes before `git diff | git apply` moved it to the worktree and `git apply -R` took it back. Now a relative path goes to the working copy of the current folder (`git rev-parse --show-toplevel`), and outside one is refused; self-test covers both, reverse step (script root back) → red.

## 2026-12-18 — pace-band 0.27.0: other subscriptions in /pace (BL-38, «3204 А», `aad3b95`, `c04572c`)

**Path.** Sl-I5 (sdk-run, $3.56, report `docs/research/2026-12-18_llm-limits-sources.md`; the main loop rechecked the Codex journal's plans and time, the agy refusal log, the unset statusLine, and by search the shared ChatGPT/Codex allowance and agy's statusLine fields) → letter to the hub `llm-limity-koordinator` → the hub took the file, the collector (`bin/llm-limits.py`) and the routing (`library/vneshnie-ispolniteli.md`) within the hour.

- `hooks/others.ts`: `parseLimitsFile` (tolerant; a window without provider, kind, use or reading time left out), `otherRows` — `stale` once the window reset after its reading (no old figure shown as current), `elapsed`, and for a weekly window today's even share through `daySpends` (the week-by-day arithmetic; the file's `[t, used]` points become a `seven_day` window); today's spend only once a reading falls in today — before that it is not known, not zero.
- Pane: under the Claude limits, the heading with the file's age, a row a window (provider · plan, kind, a 10-cell bar of use against time with `dayCells`, use and reset, share, the reading's age past an hour); stale rows dim; a reached limit as such. Option `limitsFile` (empty by default: no block, nothing new for catalog users), read at most once a minute.
- Real file 18.12: Codex team week 6.0 %, elapsed 63.9 %, today's share 33.4 %; the 5-hour window reset 14.12 — stale.
- Tests: `others.test.ts` (8; three through the engine: option and file, no option, option without file). The first gate went red on the words test (`otherKind` gave '' for an unknown kind; now the kind itself); second gate green on 2.1.352/2.1.351. Reverse: `stale` forced false → 2 red.
- Words: Redaktsiya's answer in (`975bc7a`): «файл обновлён», «7д»/«5ч» as the Claude windows above, «замер», «после него замеров нет»; a file with no update time gives the heading alone (test); the description's item moved out of «current pace». Gate green.

- **Short rows (owner 18.12, `5facc25`):** «GPT · tm · 5ч» in place of «Codex (ChatGPT) · team» and the kind column; ↻ reset, ┊ daily share, ◷ the reading's age, the legend once in the heading; «↻ Пн 12:25 · замеров нет», «исчерпан · ↻ 15:00». The owner's own cut of Redaktsiya's words, not sent back. Gate green.

- **Antigravity in (`9028c31`):** «3208 А» — the hub's `bin/agy-statusline.py`, this session set `statusLine` (with `stack_with_default`) in agy's settings; four buckets came (gemini-5h, gemini-weekly, 3p-5h, 3p-weekly — the 3p ones the Claude and GPT models agy runs). Rows apart by the key's bucket: «Gem», «Gem·3p»; «Google AI Pro» → «pro»; a week whose history began today gets the even share from the latest reading over the working hours left (gemini week 38.9 % → 20.2 % a day). Pushed 0.27.0 went out before this (`d27a944`); this goes with the next push. Gate green.

- **«Строки повторяются» (owner's screenshot, `4ae912c`):** none were duplicates — six windows. The sort put the kind before the bucket, so Gem and Gem·3p took turns; the untouched 3p quotas (0 %, no reset) took two rows; «0,0 из 20,2 %» was a first reading taken for today's spend. Now a quota's windows together (provider, main bucket before 3p, week before 5 h), a quota with nothing used and no reset hidden, today's spend only while the history reaches the day's start. Gate green.

**Not covered.** Antigravity's quota waits for the owner's word on its statusLine (question 3208); `limitsFile` written into the owner's settings by «3209 А» (new sessions show the block).

## 2026-12-18 — the week by day after the owner's look (`1800f98`, `57b7d10`)

**Owner's words (chat).** The share: «если за ср и чт расход был 35.3, а до сброса осталось 5 дней полных + 3 часа среды — из этого рассчитать среднее», one decimal; a blank row after «+11 к прошлой неделе…» and after the 24-hour chart; today's row without «пока» and «на сегодня», told by colour; then «сожми пустое место в строках» (screenshot).

- The share was already that: 64.7 / (5 + 3/19) = 12.5; the pane printed «13 %» — `fmtPct` rounds above 10. The block now writes one decimal everywhere.
- Blank rows; today's row in the weekly hue, semibold label; `dayNow` gone, `dayLeft` «осталось N %» / «N% left». The words are the owner's own cut of Redaktsiya's, not sent back to them.
- The empty field: the bar's scale took last week's busiest day too (53 on 14.12), so this week's 15–20 filled a third of 24 cells; now this week only, 6 to 14 cells by the longest row's words, each tone's run one Text. Today's row, the longest, had wrapped into a blank line below it.
- Gate green on 2.1.352/2.1.351 after each step.

## 2026-12-18 — Redaktsiya's words in: 0.25.0 credits and 0.26.0 week by day (`6af43bc`)

Both letters answered within the hour of the knock (pool `aa278bcb`, `1d51b4f6`): every key of both «Итог для файла» tables, the mod's description, the `creditJournals` option, the README's API credits section and a week-by-day line, as returned. One cut on their advice: «as Claude Console does» left the README (the 00:00 UTC of the expiry is the owner's observation, no public source). Tests follow the words (credits 20/20, pane 17/17, words-check clean); gate green on 2.1.352/2.1.351. Both letters closed (pool `f1cb6970`). Nothing waits now but the owner's push.

## 2026-12-18 — pace-band 0.26.0: the week by day, each day against its even share (owner, 18.12)

**Owner's words (chat, 18.12).** Show in /pace how the limit was spent day by day between weekly resets, a day in
the owner's zone from 9 in the morning to 4 at night; then: mark each day's share of what is left that, kept every
day, lasts to the reset with no block.

- **Day.** Cut at 04:00 local (`DAY_HOUR`): the night's work counts to the day it began; 4 to 9 belongs to the day
  that starts at 4, so no spend falls between two days. The first day starts at the reset (12:00), the last ends at it.
- **Share.** What was left at the day's start over the *working* hours (9 to 4, `WORK_FROM`) left to the reset,
  times the day's own working hours: sleep takes none, the reset day's 3 hours take 3/19 of a full day. Days to come
  share what is left now with today's share kept — so if today stays within its share, every day to come gets the
  same (a test holds this), and their shares plus today's rest are exactly 100 less use.
- **Pane.** Under «24ч по часам»: a heading with the even share of a whole working day, then a row a day — the
  spend in eighths, the part past the share in the caution tone, `┊` where the share lies when the spend stops short,
  «пока X из Y · на сегодня осталось Z» for today, «доля Y» for days ahead, the same day last week (`prev`).
- **Code.** `hooks/pace.ts`: `workdayStartOf`, `daySpends`, `dayCells`; `register.tsx` renders; words in both
  languages. Real store 18.12 10:30: 15.6 + 19.7 + 4.7 = 40 = used; today's share 12.5, each day ahead 12.5, the
  reset day 2.0. Last week's days sum to 191: the keys of the week of 09.12 returned points (history shifted).
- **Checks.** `days.test.ts` (12) and a pane assertion in `pace-view.test.ts`; the gate's first run was red on
  `research-rows` — the Sl-I2 prompt file had no record in `research-digest.json` (record added, `5320412`); second
  run green on 2.1.352/2.1.351 (memory: swap 94 %, ran under nice). Reverse: work hours from the day's start instead
  of 9 → 4 of 12 red.
- **Merged to `main` before the editors' answer** (as 0.24): only the owner's sessions see the words; letter
  `po-dnyam-0-26` (pool `b5467523`, Redaktsiya acknowledged). The catalog push waits for it.

**Not covered.** The daily budget line («сегодня N % из бюджета M %») still counts its day from midnight and by
whole time, not from 04:00 by working hours: two «today»s on one pane. The 5-hour window can still block within a
day's share. All subscriptions on one pane — design draft `docs/MULTI-LLM-LIMITS-DESIGN.md` (BL-38).

## 2026-12-18 — Claude Code 2.1.352 read; letter to the hub

- **Our project.** Mod API 2.1.351 → 2.1.352: 0 changed lines; `check-engine.sh 2.1.352` ok; nothing about the status line, `AgentRow` or mods. Nothing to use. The full gate is not run: swap 16 865 of 17 408 MB, 14 sessions; run it when memory frees up.
- **For the fleet** (owner's request, letter `cc-2-1-352-flot`, pool `609ac38d`, knock sent): `claude -p` returned only the tail of the answer or nothing (33 of 39 code files in the fleet read its text output; `fable-window.py` is safe through stream-json, H-047); Workflow restarted from the beginning after a limit reset; Esc after a command started told Claude it was rejected (work done twice); a message after `/clear` was lost; sign-outs from short `claude -p` runs. Useful: deny/ask rules on one MCP parameter. `--mark` is the hub's.

## 2026-12-17 — pace-band 0.25.0: API credits in `/pace` (BL-36)

- **What.** `/pace credits <dollars> [DD.MM]` keeps the owner's Console reading in `$.store` (`pace:credits`, shared by every session); `/pace` shows what is left after the spend the journals in the new option `creditJournals` record since (JSON lines with `at` and `cost_usd`, files or folders of `*.jsonl`), the reading's age, the expiry, and the daily spend that uses them all. No journals: the reading as typed, said so. Past the expiry: asks for a new reading. `/pace credits` says it in one line, `off` removes it. Code in `hooks/credits.ts`, 20 tests in `credits.test.ts`; main at `0f6db46`, gate green on 2.1.351/2.1.350 (448 tests); reverse check: counting spend from before the reading turns 4 tests red.
- **Found by the tests.** With the two words in free order, `09.01` alone recorded $9.01: `12.05` is both money and a date. The order is now fixed: dollars first, date second. Date = 00:00 UTC of the day (Console's dates; the owner's 08:00 GMT+8 on the 9th).
- **Manifest.** `userConfig` takes `"type": "string", "multiple": true` (a probe: `validate --strict` accepts it and refuses an unknown key `multiplex`), so `creditJournals` is a list.
- **Words.** `korrektura.py` caught Я-85 in «500,00 $ 3д назад» (read as «$ 3»): the Russian row is now «по Console 3д назад: 500,00 $». Letter to Redaktsiya `kredity-api-0-25` (pool `94b882db`), no knock: their session idle 11 h (the 3153 В rule on waking).
- **The owner's setup** (the owner's step, not the session's): type the reading; to count spend, set `creditJournals` to `~/Tsalkin-Project/ops/sdk-runs/ledger.jsonl` and `~/.claude/shared/dashboard/api-spend`.
- Slip: one python script edited `words.ts` and `credits.test.ts` together in the worktree (the project's guard lives in the main folder's settings, not the scratchpad's): both edits landed; the rule is `sub-all.py`.

## 2026-12-17 — limit weights for the hub; BL-36 designed; CANI 17.12-б

- **Weights to the hub** (letter `vesa-limita-v-pribor`, closed, pool `1f7dc7cb`): `scripts/limit-weights.py` (`e712a01`) — a response to points of the week by three prices (non-Fable 14.1, Fable 7.6, cache read 271.7 $/point), self-test on three real responses; one price for all gives 2× / 0.27× / 0.5× of them. The hub's tool reads the first line of each response: checked, usage is the same on every line of a finished response (10 544 responses). Weights again after 23.12 and 30.12 (RESUME, Next 3).
- **BL-36** (owner «3154 Г»): API credits in `/pace` from the owner's Console reading plus journal spend after it; source swappable; admin key checked by M-437. Design in RESUME, Next 0. Mod API has `$.http.fetch` and `$.process.run` (types 2.1.351).
- **`__pycache__`** in `scripts/` broke `reverse-check.sh` (dirty tree): `backlog-slice.py` loading `research-slice.py` wrote bytecode. Fixed at the source (`sys.dont_write_bytecode`) and in `.gitignore` (`2b31b83`).
- **CANI 17.12-б** (self-run at `/restart`). (1) `timeout … nice … rg … | head; echo "rc=$?"` gave an empty «no match»: `rg` is a shell function, 127 under `timeout`; `instrument-guard.py` misses the quoted `echo "rc=$?"` (hub H-296). (2) Two files written by one python script hours after `sub-all.py` came in: now a project PreToolUse guard, `scripts/multi-write-guard.py` (`9fdae4e`, hooked in `.claude/settings.local.json`, reverse check caught, denied live). (3) «2574 Б» copied from a letter; `slice-check.py` caught it. (4) The knock to the hub went out in parallel with the pool commit, which failed the format check; the hub committed the letter itself (`79528a51`) — knock after the commit, the memory rule already says so. Ledger rows: pool `79528a51`.

## 2026-12-17 — subscription audit for the hub: the limit weighs cache reads little

Hub letter (owner's word 17.12): audit of the subscription's spend. Our measure matches ($74, 2.6 % of the week). The canon's premise — rereading long context is the main item — does not hold by the limit's weights from Sl-I1/Sl-I3 (G2, cross-checked): $ per point of the week — non-Fable 13.6–18.1, Fable 8.0–8.5, cache read 56–738. The fleet's 7 days by those weights: 204 points (the hub's price calibration: 196–197 %); cache writes 56 %, output 39 %, cache reads 5 %. 295 responses writing ≥100k to the cache made 17 % of the limit; 192 of them woke a main session after a pause over an hour (cache TTL), 22.7 points = 11 % of the fleet's limit: owner's messages 13.7, neighbours' knocks 8.2 (1.6 of them receipts and «for your information»). Ours: 3.7 points; one conversation (14.12, Sl-I1 and Sl-I3) is 57 % of it, the Fable executor alone 1.30 points ($12.1). Measures: BL-29 launch profile (Opus or API credits, Fable as an option with its cost); BL-35 (pace-band names the price of waking an expired cache). Proposals to the hub: limit weights in `subscription-usage.py`; no receipt knocks into sessions idle over an hour; restart before a pause. Scripts: `docs/research/audit-2026-12-17/`.

## 2026-12-17 — the slice's field `research` (BL-34); Claude Code 2.1.350–2.1.351 read

**Research into the slice.** Hub letter 17.12 («2574», «3132 А»): the dashboard page `/research/` takes a project's rows from the slice's field `research` once it is non-empty, and stops finding them by file names. `scripts/research-slice.py` (`b84a164`) reads `docs/research/research-digest.json` (Sl-I1, Sl-I3: question, five findings with numbers, outcome with the decision number, files, weight, stage); `backlog-slice.py` puts the field in at every write. Since a non-empty field turns the file search off, a top-level `docs/research/*.md` named in no record is red (test `research-rows`, 111/111); reverse check caught both breaks (an unnamed file; the coverage check switched off). `slice-check.py` clean; `dash_research_fleet.collect()` gives our 2 rows from the field. The hub's letter said «2574 Б», the registry has 2574 closed with «А» (note «as a starting point and move to Б»); the backlog row carries «2574 А», the hub is told (pool `99e740e3`).

**Claude Code 2.1.350, 2.1.351.** Notes: «Bug fixes and reliability improvements» only. Gate green on 2.1.351 since 10:55; mod API unchanged 2.1.348 → 2.1.351. Env names in the binaries (`CLAUDE_CODE_*`, `ANTHROPIC_*`) the same in 2.1.349 and 2.1.351; the `tengu_*` diff is the string table's gluing, no new flag name read out. Nothing to use here, nothing for the fleet. Platform notes 10–16.12 (the hub's watch): Managed Agents limited-sandbox rejections, Plugins API out of beta (`content_scan.reason` with underscores), Terraform provider breaking changes, telemetry beta header gone — no code under `~/tsgs-projects` uses any of them (`grep -R` over code files, finished, no match; `fleet-grep.sh` did not finish in 120 s with 31 MB free, so the fleet outside that folder is not checked). Not sent to the hub as urgent.

## 2026-12-17 — CANI: edits to several files, all or nothing (`scripts/sub-all.py`)

A self-run CANI at `/restart_ex` (sign: one failed call with a repeat). Two classes came back. (1) zsh does not split an unquoted variable into words: `for p in "2.1.349 2.1.350" …; do mod-api-diff.py $p` gave the script one argument — the fourth zsh trap in memory; a rule for the hub's `instrument-guard.py` proposed. (2) The 2.1.349 edit script wrote BACKLOG, DEVLOG and RESUME one by one, each before the next anchor was checked — the words of CANI 12.12 did not hold. Raised to a tool: `scripts/sub-all.py <spec.json>` applies every edit in memory and writes only when all anchors are found; `--self-test` in `tests/run.sh` (110/110); `scripts/reverse-check.sh` with «write each file at once» — caught. The rule is in `CLAUDE.local.md`. Ledger rows to the hub by letter (pool `d0bc7eec`). Ten other open ledger classes had clean cases this session (listed in the letter).

## 2026-12-17 — Claude Code 2.1.351: gate green, before the push (question 3120)

`scripts/version-gate.sh 2.1.351 2.1.350` under `nice -n 20` at 10:55 GMT+8: line 109/109, pace-band 428/428 and report-check 11/11 on both binaries, `validate --strict` clean. `mod-api-diff.py`: 0 changed declaration lines 2.1.349 → 2.1.350 and 2.1.350 → 2.1.351; `check-engine.sh 2.1.351` ok. Census: 13 of 15 sessions on 2.1.350, 1 on 2.1.349 (this one), 1 on 2.1.347. The 2.1.350 and 2.1.351 notes are not read here (the hub's watch).

## 2026-12-17 — Claude Code 2.1.349: notes read, gate waits for memory

`mod-api-diff.py 2.1.348 2.1.349`: 0 changed declaration lines. `check-engine.sh 2.1.349`: statusLine, subagentStatusLine, AgentRow ok. The full gate is not run: about 220 MB free, swap 18 053 of 19 456 MB.

Notes that touch us (`~/.claude/cache/changelog.md`, lines): 35 — `claude plugin test` lost the end of a long report (our gate reads the exit code and `tail -3`; the 428/428 totals were visible before); 36 — `plugin validate` warns on a marketplace `hooks` path or array (our three entries have no `hooks`); 62 — project `enabledPlugins` no longer load uninstalled plugins (the owner loads pace-band by `CLAUDE_CODE_PLUGIN_DIRS`); 14 — written `\uXXXX` escapes were turned into characters: the history since 15.10 has no edit where an escape vanished for its character, and no raw control bytes are tracked; 50 — a MacBook with its lid closed resent a long request at each wake and ate the limit overnight (the owner's Mac is Mac16,8): may have shaped past weeks' night points — BL-33.

To the hub by letter (`exchange/2026-12-17__claude-code-statusline__to__hub__cc-2-1-349-flot.md`, pool `42649650`): the lid bug with 14 of 15 sessions below 2.1.349, the subagent cap 20 → 64 with swap at 93 %, `PostToolUse` and backgrounded `sleep` against `hidden-error-empty-hint.py`, the `\u` escapes for a fleet sweep, the reliability fixes. `--mark` is the hub's.

## 2026-12-17 — after the 16.12 reset: the weeks kept, key № 2 read (BL-1, BL-27)

**Weeks kept (BL-27, live).** `pace:seven_day:weeks` in the store holds two windows: 09.12 12:00 (473 points, 02.12 12:07 … 09.12 11:41, `returned` 99) and 16.12 12:00 (500 points, 09.12 12:01 … 16.12 11:58, `returned` 99, `keys` with one entry). The current window starts 16.12 12:00, 15 % by 17.12 03:39. So the sessions on 0.24.x wrote both at the reset; nothing to restore from `docs/research/sl-i1/points-snapshot.json`.

**Key № 2 (BL-1, closed).** One journal entry: 14.12 11:56:51 GMT+8, `from 99 → to 0`, `by` session `ed729f87…` (fabrika-kontenta). `returned` is 99, not about 198, and no `held` entry: observation 2 did not happen. That session's transcript runs from 13.12 16:38 UTC with hundreds of entries in the half-hour around the key, so it was not a session just resumed with no turn of its own: observation 1 did not happen. Both stay possible by the code (DEVLOG 08.12); two real keys gave two single falls. The history before the key reads below 0 (down to −99) — that is the shift by `returned`, by design (`pace.ts:103`).

**Spend archive** run after the reset: 24 092 new responses (14.12 16:55 … 16.12 19:40 UTC) from 1816 transcripts.

## 2026-12-16 — Claude Code 2.1.348: gate green; the new install path broke the census

`scripts/version-gate.sh 2.1.348 2.1.347` under `nice -n 20`: line 109/109, pace-band 428/428 and report-check 11/11 on both binaries, `validate --strict` clean. `check-engine.sh 2.1.348`: statusLine, subagentStatusLine, AgentRow all ok. `mod-api-diff.py 2.1.347 2.1.348`: 19 changed declaration lines — `isFocused?` on the band (`AbovePrompt`) and its rows (true while the band holds the keyboard), `ui.offer` gains `kind: 'suggestion'` and `place: 'prompt'` (it now fires before a prompt suggestion; the mod hooks no `ui.offer`, so nothing changes for us), `attachments` on `UserPromptSubmit`, MCP tool inputs drop cancelling arguments. Notes that touch the line: stopping a status line on macOS no longer can kill an unrelated process that reused its PID.

**What bit us.** From 2.1.347 the installer puts the binary in `versions/bundles/<v>@<hash>/claude.app/Contents/MacOS/claude`, and `versions/<v>` is only a symlink to it. A running session holds the bundle path open, so `scripts/fleet-versions.sh` (grep `versions/[0-9]…`) found no session at all and went red on its own one. Fixed: `versions/(bundles/)?<v>`; the census now reads 15 sessions — 10 on 2.1.347, 5 on 2.1.348. The gate, `check-engine.sh` and `mod-api-diff.py` call `versions/<v>`, which the symlink still serves. The same pattern sits in the hub's `~/.claude/hooks/version-gate.py` (`versions/(\d+\.\d+\.\d+)` against `lsof` and `realpath(~/.local/bin/claude)`): both now miss, so it has been silent for every session since 2.1.347 landed (15.12 03:56), the floor check included — checked by running it with `VG_RUNNING=2.1.347`: no output. The hook is the hub's; told it by letter.

## 2026-12-15 — Claude Code 2.1.347: gate green before the push (owner 3008 Б)

The owner chose the gate on the newest build before the push of 0.24.2 («3008 Б»). `scripts/version-gate.sh 2.1.347 2.1.346` under `nice -n 20`: line 109/109, pace-band 428/428 and report-check 11/11 on both binaries, `validate --strict` and `tsc` clean; 35 s wall. `mod-api-diff.py 2.1.346 2.1.347`: 0 changed declaration lines. Notes that touch us: `/cost` and the status line no longer report a false cache miss after the advisor; mods: messages a compaction hook removed no longer come back on resume; `SessionStart` messages show after `/clear` again. Nothing to change in the line or the mods.

## 2026-12-15 — pace-band 0.24: the week's forecast by Sl-I3 (owner 2863 Б, 2864 Б, 2886 А, 2895 А)

**What led here.** WantMore 14.12 (pool `research/wantmore/claude-code-statusline/2026-12-14_v6.md`): four studies in stages, the owner's stress on strong models. «2864 Б»: first the spend archive, then Sl-I1 on it.

- **BL-26** — `scripts/spend-archive.py`: every priced response (numbers only, no text) from the transcripts into `~/.claude/pace-band/spend/`, 151 094 responses from 1583 files, agents and workflow agents included; a second run adds nothing; self-test in `tests/run.sh`, three breaks red. Claude Code deletes transcripts after 30 days: run it at every `/restart`.
- **Sl-I1** (ispolnitel · Opus · high) — `docs/research/2026-12-14_sl-i1_forecast-accuracy.md`: the 72-hour forecast, fitted 27.11 at 9.5 points, was 41.1 off on weeks it was not fitted on (12.0 and 70.2); its «± 11/8/6» held the fact in 51 % of hours. Rerun by the main loop: same numbers.
- **Sl-I3** (eskalator · Fable · xhigh, no external models by «2886 А») — `docs/research/2026-12-15_week-forecast-method_SYNTHESIS.md`: G1 (72 h and last week's shape in equal parts) 37.7 against 41.1; range by rolling origins 5–95 % held 70–99 % against 8–53 %; signal in two levels. No fitted parameter carried over from week to week; the intensive week 09.12 nobody foresaw (54–84 points off). Rerun: same numbers.
- **0.24.0** (`da83c2f`) — the weekly forecast is G1; the range shows once two whole weeks are kept; «runs out» certain by the range's low edge, «may run out» / «the forecast runs out» by the forecast alone; no weekly forecast in the first day; the store keeps eight past weeks (`pace:seven_day:weeks`, BL-27), written at the reset with the window before and the one that ended. **0.24.1** (`23e3ab8`) — no range after a certain «runs out»; the 5-hour window keeps its old words (`g1` marks the week's figure).
- Tests: `week-forecast.test.ts` (12), a store test for the weeks at the reset, a pane test through the session's start; 428/428; reverse on a copy: shape, two weeks, sure, first day, the weeks' write, the range's tail, the 5-hour words — each red alone. Gate green on 2.1.346 and 2.1.345 (line 109/109).
- Live on the owner's store, 15.12 ~02:30: used 32 after keys (returned 99), usual 1.27 %/h, G1 at the reset ~69 % (the 72-hour one alone ~75); no range yet — one week kept.

**Merged to `main` before the editors' answer.** The weeks must be kept before the reset of 16.12 12:00, or the week of 09.12 drops out of `:prev` for good. Only the owner's sessions see the draft words; the catalog push waits for the editors (letter `exchange/2026-12-15__claude-code-statusline__to__Redaktsiya-tsgs__prognoz-nedeli-0-24.md`). Sessions started before `da83c2f` still run 0.23.9: if one of them meets the reset first, `:weeks` is not written that time — check after 16.12 12:00; the week of 09.12 is also in `docs/research/sl-i1/points-snapshot.json`.

**Not covered.** The range on whole percents (the studies counted in dollars); G1 out of sample beyond the control week; how people read a range and two levels. The four measures fixed in advance (SYNTHESIS, section 8) are checked on the weeks of 16.12, 23.12 and 30.12; G1 failing them returns the 72-hour forecast.

## 2026-12-14 — CANI in /restart_ex

**Signs.** Two refusals of `instrument-guard.py` (`--include=*.md` unquoted; a mask `types/claude-code/*.d.ts` with no match), one turn returned by `clear_advice.py` (`/clear` as the subject of the owner's bug, no advice), one failed `sed` on an empty number from `grep`. **Worked:** `worktree-new.sh` (gate green the first time), `test-one.sh` with `validate --strict` caught two stubs written from memory (`$.ui.close` absent on the test engine, the shape of `session.load`'s answer), `reverse-check.sh` after a commit. **Done:** memory `clear-advice-two-lines.md` and `zsh-glob-no-match-aborts.md` extended; letter `exchange/2026-12-14__claude-code-statusline__to__hub__cani-14-12.md` (pool `1910ecb2`): two ledger rows, step −1 marks to seven open entries; the guards' part is the hub's (H-219, `updatedInput`). BL-25 — the live check of 0.23.9.

## 2026-12-12 — pace-band 0.23.9: /pace keeps its figures across a /clear

**Owner's report.** «/clear сбрасывает панель /pace и её надо перезапускать снова».

**Why.** The pane outlasts a `/clear` (types of 2.1.346, `UiOpenArgs.wait`: «The pane outlasts `/clear`»), the session's `$.state` does not: a `/clear` starts it over under a new id with no `session.start` (0.8.2). `paneOpen`, the limits, the context and the fleet were all in the state, so the pane on screen read «limits: no data yet … context: no data yet — reopen /pace after a reply» (seen in the test before the fix), and the mod took the pane for closed: the next `/pace` opened it again.

**The fix.** The module keeps `paneShown` and `paneColumns` (like `interactive`). `keepPane($)`: the pane shown but `paneOpen` absent from the state → `openPane` again, which loads the figures into the state as it is now. Called at `session.load` once `next(e)` gave an `{ id }` (through the `session.*` glob the mod already had: no new event named, no older engine refuses the module), there also restarting the timer; at each refresh tick; at each main-loop `turn.start`. A `/pace` close or the person's close clears `paneShown`.

**Checks.** `clear.test.ts`, 6 tests: back at the next tick (once, not at every tick), back at the first turn, `/pace` closes it after, closed stays closed, a refused swap changes nothing, headless opens nothing. Reverse step (`keepPane` a no-op): 3 red, caught. Gate green on 2.1.346 and 2.1.337: line 108/108, mod 413/413, `validate --strict`, `tsc`.

**Not covered.** A successful `session.load` cannot be driven in a test: `{ id }` is core's alone (the harness refuses a test hook that answers it). Whether the pane fills at the `/clear` itself or at the next tick (≤ 30 s, the `refresh` option) — the first live `/clear` with 0.23.9 tells.

## 2026-12-12 — CANI and restart: scripts/worktree-new.sh

**Why.** CANI 12.12 (in `/restart`, on two refusals of `instrument-guard.py`): (1) the bare mask `experiments/*/bin` caught before running — the hub's H-147 works; (2) `B=$(git merge-base …)` refused as a list though it holds one hash — a false refusal, sent to the hub (`instrument-guard.py:251`, `ZSH_ASSIGN` takes any `$(`). Also found: the BL-6 worktree got types of `statusline-band` only — the list was typed from memory, the gate went red on `report-check`.

**Second CANI (owner's second `/restart`).** `clear_advice.py` returned the turn twice in the session (a «`/cani` not needed» with two guard refusals; a repeated `/clear` advice with no word on `/restart`): the form was written from memory of the rule. Template in memory `clear-advice-two-lines.md`; letter `exchange/2026-12-12__claude-code-statusline__to__hub__cani-12-12-clear.md` (pool `7ca39cd9`).

**What.** `scripts/worktree-new.sh <dir> <branch>`: a worktree from `main`, every `experiments/*/.claude-plugin/types` found with `find` and copied; red if one is missing; refuses inside the repository. Reverse step: copy removed → red. Memory points at it. Letter `exchange/2026-12-12__claude-code-statusline__to__hub__cani-12-12.md` (pool `530e91bb`): three ledger lines, a note to the two zsh records.

: the hint's word steps aside in shell mode (BL-6); BL-5 closed

**What.** The `PromptHint` hook returns the engine's line untouched when `e.props.isShellMode === true` (Claude Code 2.1.345+, the prompt after `!`): the line is about the command then, and a forecast with `/pace` at its end is noise there. Another mod's tail is left as it was. Older engines never set the flag, so nothing changes on them. Session's own idea from the 2.1.345 reading, not asked by the owner.

**Checks.** New test in `pane.test.ts` (a window running out, shell mode: the line is the engine's alone; with another mod's tail: that tail alone). `scripts/test-one.sh` green with validate --strict; `scripts/reverse-check.sh` with the guard line removed: 58/59, the new test red. `scripts/version-gate.sh 2.1.346 2.1.345` green in the worktree: line 108/108, pace-band 407/407 on both, report-check 11/11 on both, validate --strict and tsc clean; 27.7 s. First run went red on a missing `experiments/report-check/.claude-plugin/types` in the fresh worktree — the gate's own message; copied from the main working copy, then green.

**BL-5.** Branch `r-sl1` was local only; against its merge base it changed one file, `pace-view.test.ts`, identical to `38ea2f4` in `main`. Deleted (`5724793`).

## 2026-12-12 — Claude Code 2.1.346: nothing to change; gate green

**Read.** `scripts/mod-api-diff.py 2.1.345 2.1.346`: 0 changed declaration lines (limit kinds still `five_hour seven_day spend_limit`). `scripts/check-engine.sh 2.1.346`: statusLine, subagentStatusLine (deprecated, as before) and `AgentRow` all there. Fleet: 2.1.337 — 1, 2.1.341 — 4, 2.1.345 — 11, 2.1.346 — 1 (`scripts/fleet-versions.sh`).

**For this project.** Line numbers below are file lines of `~/.claude/cache/changelog.md` (heading at 3). Mods' floating boxes no longer cover warnings and queued messages, and clicks no longer land on the wrong row in VS Code's fullscreen (41): the band's toast and hint gain, nothing to do. `claude plugin validate` reports `bin/` files as a note (64): our plugins have no `bin/`. `cp` and `sed` no longer ask in `--plugin-dir` folders when they only read (36): the mod folder loads through `CLAUDE_CODE_PLUGIN_DIRS`; edits there in auto still go through a worktree. VS Code's usage bars now warn at claude.ai's percentages (87): an idea to compare with the band's thresholds, not taken.

**Gate.** `scripts/version-gate.sh 2.1.346 2.1.345` green: line 108/108, pace-band 406/406 on both, report-check 11/11 on both, validate --strict and tsc clean on 2.1.346; 37.0 s under `nice -n 20`. The Zoom app was open, but no meeting: `meeting-busy.sh` looks for CptHost, so the gate ran.

**Fleet.** Letter to the hub `exchange/2026-12-12__claude-code-statusline__to__hub__cc-2-1-346-flot.md` (pool `7434b032`): the `claude agents` worktree-deletion fix (13), auto mode checking edits to scripts that PreToolUse hooks run (58), «Prompt is too long» after a large CLAUDE.md change (12), subagents ending after Monitor (15).

## 2026-12-11 — restart: handoff archived, CANI 11.12

- `docs/RESUME.md` had grown to 302 lines of dated blocks back to 01.10, each session writing over the last. The blocks, the decisions table and the old loose ends moved verbatim to `docs/RESUME-archive.md`; the handoff is the current state, the version routine, the mod and the working notes (32 lines). Open items now live in `docs/BACKLOG.md`, so the table had nothing left to carry.
- The handoff's check for key № 2 was first written as «two entries or one»; read against the store, `pace:seven_day` has no `keys` field at all (key № 1 of 07.12 came before 0.23.7 wrote the journal). The check now reads «field present or absent».
- CANI 11.12 (two guard refusals, one Stop-hook correction): both «сработало», the guards are the carriers; the shell memory gained the pipe exit-code trap. Ledger lines in by the hub (pool `0d34f6cd`).

## 2026-12-11 — the backlog as a file, carried into the dashboard by a script (hub «2516 А»)

The owner asked the hub for a table of every project's open items, with urgency and dependencies. This project had no backlog: open items lived in RESUME's «Next», «Idea, not asked», «Live check» lines and in DEVLOG. Said so to the hub before editing (the letter's right to differ); the hub said «да»: a backlog file and a script. `docs/BACKLOG.md`: two tables, Open and Closed, `BL-N`, the urgency rule in the header (P0 holds a release or people, P1 the handoff's next step, P2 in work, P3 no movement). `scripts/backlog-slice.py` parses it, checks every row (id, horizon, P0–P3, dates, own dependencies, who started it), swaps the slice's `пункт` records for the backlog's and writes through the pool's `slice-save.py`; an owner-started item carries its source as `initiated_ref` (the pool's `slice-check.py` flags one without). Gate: `tests/run.sh` case `backlog-rows`, red on a bad urgency (reverse step: BL-3 set to P9 → 107/108, restored → 108/108).

Triage, one session as the hub asked: 9 closed with a reason (a live check closed by code in 0.23.5; three checks and four ideas whose reason was lost; one seen live 18.10; one the owner declined 17.10), 14 open: BL-1 (key № 2, P1, due 16.12), the owner's webhook BL-2, live check BL-3, Linux/Windows run BL-4, branch `r-sl1` BL-5, nine ideas P3. No owner-ordered item was closed, so no list went to him. The slice's old `P1`/`P2` are now `BL-2`/`BL-3`.

## 2026-12-11 — Claude Code 2.1.345: nothing to change; gate green

**Read.** `scripts/mod-api-diff.py 2.1.341 2.1.345`: 9 declaration lines, all added (limit kinds still `five_hour seven_day spend_limit`): hook events get `model` and `context_window.context_window_size`; the terminal says `cellPixels`, and the footer cell takes an `Image`; `PromptHint` gets `isShellMode?: true`; the logo's `model` is empty at start-up until known. `scripts/check-engine.sh 2.1.345`: statusLine, subagentStatusLine (deprecated, as before) and `AgentRow` all there. Fleet: 2.1.337 — 1, 2.1.340 — 1, 2.1.341 — 11, 2.1.345 — 3 (`scripts/fleet-versions.sh`). No 2.1.342–2.1.344 in the changelog.

**For this project.** Nothing breaks: the mod reads neither the logo nor hook events; `statusline.sh` already gets `model` and `context_window_size` from the statusLine payload. The line numbers below count from the `## 2.1.345` heading. Plugins are no longer uninstalled after a rename when the marketplace can't be read, nor stop loading after a bad `marketplace.json` (16): safer for the catalog, nothing to do. Subagent status lines behind an `ANTHROPIC_BASE_URL` proxy cost fewer tokens (58): no proxy here. Two ideas, held: (1) `PromptHint.isShellMode` — the `/pace` tail could step aside while the prompt is in shell mode (`!`), where the line is about the command; (2) `cellPixels` + `Image` in the footer cell — a drawn pace chart; no need seen yet.

**Gate.** `scripts/version-gate.sh 2.1.345 2.1.341` green: line 107/107, pace-band 406/406 on both, report-check 11/11 on both, validate --strict and tsc clean on 2.1.345; 27.1 s under `nice -n 20` (no Zoom, memory free 47 %, swap 14.9 of 16 GB).

**Fleet.** Letter to the hub `exchange/2026-12-11__claude-code-statusline__to__hub__cc-2-1-345-flot.md`: auto memory acts again on a remembered go-ahead without asking (61) — yadro's memory has «Деплой сразу после каждой фичи», `deploy-gate.py` still stops the command; Opus 5.5 switches to Opus 5 on messages flagged as cryptanalysis (5); tool and Stop hooks now get `model`, the subagent's own in a subagent (9) — a way to check agent models.

## 2026-12-10 — CANI: a script without the execute bit, now a test

`scripts/fleet-versions.sh` went in on 25.11 as 100644; run by its path on 10.12 it failed «permission denied» (worked around with `bash`). The second time the execute bit bit this kit (CANI 28.09: a test fake without it). Raised from words to a gate: `tests/run.sh` case `scripts-executable` — every `scripts/*` with `#!` must be 100755 in git's index (a clone gets the index, not the working copy). Red on the real defect before the fix (106/107), green after `chmod +x` (107/107), `608cc2d`. Two other refusals this session were fleet guards doing their job: a background wait `while … sleep` without a step limit (`~/.claude/hooks/bash-wait-loop-guard.py`; rewritten with `seq 1 36` and a check of why it ended), and a pool letter `asks: action` without «Посылка задания» (pool `pre-commit`). Lines for the ledger: `exchange/2026-12-10__claude-code-statusline__to__hub__cani-10-12.md` (pool `a049fae0`, knocked).

## 2026-12-10 — Claude Code 2.1.341: nothing to change; gate green

**Read.** `scripts/mod-api-diff.py 2.1.340 2.1.341`: 0 changed declaration lines (limit kinds still `five_hour seven_day spend_limit`). `scripts/check-engine.sh 2.1.341`: statusLine, subagentStatusLine (deprecated, as before) and `AgentRow` all there. Fleet: 2.1.337 — 1, 2.1.340 — 13, 2.1.341 — 3 (`scripts/fleet-versions.sh`).

**For this project.** Nothing in the changelog touches the mod API or the payload. Checked against the code: key hints in dialogs are now lower case (line 59 from the `## 2.1.341` heading) — no script of ours or of the fleet looks for them (`fleet-grep.sh` «Enter to confirm», «Esc to cancel»: only old `docs/drafts/*.pty.log`); sandboxed commands no longer read saved logins (line 49) — no `sandbox` key in `~/.claude/settings.json`, and the line's `gh` call is not a sandboxed command; `"defaultMode": "default"` at the top level no longer starts auto mode (line 3) — ours is `permissions.defaultMode: auto`. Compaction now writes its summary without a draft (line 42): the line's compaction point is where it starts, not how, so nothing to change.

**Gate.** `scripts/version-gate.sh 2.1.341 2.1.340` green at 08:15 during a meeting, by the owner's word («запусти проверку сейчас», `MEETING_BUSY_OFF=1`): line 106/106, pace-band 406/406 on both, report-check 11/11 on both, validate --strict and tsc clean on 2.1.341; 45.0 s under `nice -n 20` (load 12, swap 11.0 of 12.3 GB).

**Hub.** The letter closed (pool `242014ae`): the fleet has no background sessions, line 52 does not touch it; the hub set `--mark 2.1.341`.

**Fleet.** Letter to the hub `exchange/2026-12-10__claude-code-statusline__to__hub__cc-2-1-341-flot.md`: background sessions and demo mode now ask for folder trust (line 52); fixes for background sessions repeating their first prompt after a restart (9), scheduled tasks run twice (8), another program's edit to `settings.json` undone (24).

## 2026-12-09 — Claude Code 2.1.340: nothing to change; gate green

**Read.** `scripts/mod-api-diff.py 2.1.339 2.1.340`: 0 changed declaration lines (limit kinds still `five_hour seven_day spend_limit`). `scripts/check-engine.sh 2.1.340`: statusLine, subagentStatusLine (deprecated, as before) and `AgentRow` all there. Fleet: 2.1.337 — 3, 2.1.339 — 12, 2.1.340 — 1 (`scripts/fleet-versions.sh`).

**For this project.** Nothing in the changelog touches the mod API or the payload. Worth knowing: `claude -p` now warns when it cannot save its transcript (changelog line 7) — our probes from a session lost the transcript silently before; Code Mode no longer holds messages back while a background agent works (line 17). The 2.1.339 regression «some plugins turned off by an update» (line 30) did not reach us: the 14 plugins off in `~/.claude/settings.json` are off since `e68a386` (27.09), and pace-band and report-check load through `CLAUDE_CODE_PLUGIN_DIRS`.

**Gate.** `scripts/version-gate.sh 2.1.340 2.1.339` green after the meeting (the hub's «Mac free»; `meeting-busy.sh` rc 1, load 6.9): line 106/106, pace-band 406/406 on both, report-check 11/11 on both, validate --strict and tsc clean on 2.1.340; 30.6 s under `nice -n 20`.

**Fleet.** Letter to the hub `exchange/2026-12-09__claude-code-statusline__to__hub__cc-2-1-340-flot.md` (pool `91c19a4a`, knocked): a killed `grep`/`diff` read as «No matches found» on 2.1.339 and older (line 27); auto mode no longer refuses calls a hook changed (line 20), the reason `knock-guard.py` dropped `updatedInput` on 02–03.12. Nothing urgent: the restart before key № 2 lands on 2.1.340 anyway.

## 2026-12-08 — pace-band 0.23.7: the key journal, and a fresh old figure held after a key (owner 2279 В)

**Why.** R-Sl1 observation 2 did not happen at key № 1 (07.12), but the code allows it, and key № 2 is planned inside the week 09.12–16.12. The owner chose the hold plus a journal, so that observations 1 and 2 become facts to read rather than a conclusion from one sum.

**Done.** `ecdde98` on the red tests `6909f6b`.
- `LimitWindow.keys` (type `KeyMark`): each key the window takes — `t`, `from` (the store's figure), `to` (the answer's), `by` (the session the answer came to, from `$.session.id()` on a fresh measure) — and each held answer with `held: true`. Kept with the window through every reading, gone with a new window, kept in `:prev` whole.
- The hold: for `KEY_HOLD` (30 min) after the last key, a fresh answer `RESET_DROP` (10) or more above the store is held and written down. A held answer does not move the hold. Ten points in half an hour is some 270 dollars at the week's K.
- 20 entries kept (`KEYS_KEEP`), never dropping the last key. The first cut, a plain `slice(-20)`, let a burst of held answers push the key out and end the hold early: the cap test found it before any commit of the logic.
- No text on the screen: the journal is in the store only (`pace:seven_day.keys`). `engine-markers.py` leaves no `__pycache__` (`sys.dont_write_bytecode`).

**Tests.** 13 new: 12 in `reset-key.test.ts` (the journal, the hold, its end, a rise under ten, carried by kept readings, a second key, no session known, a new window, no key, the cap), 1 plus a check in `refresh.test.ts` (the session id through `session.measure`). Red first on 0.23.6 (9 + 2), then green. Reverse (`reverse-check.sh`, six mutations: no hold, a held entry moving the hold, a plain slice, no session passed, the journal dropped on an ordinary reading, a key not written down): each red. Gate green on 2.1.339/2.1.337 (line 106/106, pace-band 406/406, report-check 11/11, validate --strict, tsc), 40.3 s under `nice -n 20`, during the meeting under the owner's earlier word for the gate.

**Not proven.** That a stale-high fresh answer ever comes (the window is narrow, see the entry below); the journal will say. Sessions load the mod at their start, and a session on 0.23.6 or older rebuilds the window without `keys` on any write, wiping the journal: before key № 2 every session wants a restart after `ecdde98` (08.12 06:48). Letter `exchange/2026-12-08__claude-code-statusline__to__hub__pace-0-23-7-perezapusk.md`.

**To read after key № 2:** `pace:seven_day.keys` in `~/.claude/plugins/store/pace-band_inline-*.json` — one entry per real key, `returned` their sum; a `held` entry is observation 2 caught; a key entry whose `by` is a session resumed just before it, with no turn of its own, is observation 1.

## 2026-12-08 — R-Sl1 observations 1–3 against the first real key

The owner pressed key № 1 on 07.12 between 05:23 and 06:03 GMT+8 (store points: raw 98 at 05:23:29, the key reading 0 by 06:03:31). The store holds `pace:seven_day` with `returned: 99`, `resetsAt` 09.12 12:00, 388 points shifted down by 99 with no break; the week file `pace-band-week.txt` carries the fourth field `|99`.

- **3 (a key moves the reset time) — closed by fact.** `resetsAt` is 09.12 12:00 after the key, the same window (else `withReading` would have started a new one with no `returned`). The hub's `library/intensiv-2026-12.md:23` quotes the help page: the key does not move the reset.
- **2 (a fresh answer formed before the key read as a second key) — not seen.** `returned` is 99, one fall 99 → 0; a stale-high answer accepted and then a second fall would have made it about 198. Still possible by the code: after a key only a kept reading far above is held (`pace.ts:143`), a fresh one is taken. The window is narrow (a response's limit headers come at its start; a stale one has to be pushed after another session's first post-key reading), and the key came at 06:00 with the fleet quiet. Key № 2 is planned inside the week 09.12–16.12 (`intensiv-2026-12.md:25`).
- **1 (a resumed session's first measure carries kept readings, read as a key) — not seen.** From 0.23.2 (03.12) to now any false key would have added to `returned`; it holds exactly the one real fall, over five days of a 14–16-session fleet with resumes. Not proven either way by the types (2.1.339: «the rate-limit windows the last response reported … empty before the first reading»).

Asked as 2279: guard 2 before key № 2, or leave both and check `returned` after it.

Seen on the way, not asked: `pace:five_hour` stands at `resetsAt` 31.10 23:00 with 16 points — no five-hour reading has come since.

## 2026-12-08 — Claude Code 2.1.339: check-engine read the new binary as empty; pace-band without a JIT

2.1.339 (no 2.1.338) ships binaries compiled ahead of time. `strings` refuses them («malformed object»), and part of their text is UTF-16. `check-engine.sh` counted markers through `strings`, got zero for all, and said FAIL for statusLine and subagentStatusLine: a false red from the tool, not the engine. New `scripts/engine-markers.py` scans the file itself, each marker in UTF-8 and UTF-16LE; the quoted `"AgentRow"` is gone from 2.1.339's code, so the row marker also reads the mod API's `RenderComponent` (the zstd frame `mod-api-diff.py` reads). Now ok on 2.1.335, 2.1.337 and 2.1.339; a file with none of the markers: two FAIL, exit 1. Reading the binary by hand: `strings | grep -F` no longer works on 2.1.339, a Python `mmap.find` over both encodings does.

**Mod API diff 2.1.337 → 2.1.339** (31 lines): `$.model.complete` and `.stream` take messages, tools and `from` (continue a conversation from its cached prefix); `HookBudget.catchMs` is `1_000 | 15_000`. A mod's code now runs without a JIT («heavy computation takes longer»); the types give a hook 40 s and a `.catch` 15 s in such a build (10 s and 1 s otherwise). pace-band uses no `$.model`. Rate-limit kinds unchanged (`five_hour`, `seven_day`, `spend_limit`).

**Changelog lines for this project.** The first message after a pause or a resume was at times sent twice and counted twice toward usage: weeks measured on 2.1.337 and older can carry such steps, not the mod's fault. Newly installed plugins load in open sessions by themselves (the README never asked for `/reload-plugins`). Edits to a plugin from a local marketplace folder ask first: this Mac loads the mods by `CLAUDE_CODE_PLUGIN_DIRS`, not a marketplace. `remoteControlAtStartup` at user scope still turns Remote Control on (the binary: «repo-scoped settings cannot enable Remote Control; set it at user scope»).

**Gate green** on 2.1.339/2.1.337 (line 106/106, pace-band 393/393 on both, report-check 11/11, validate --strict, tsc), 34.0 s under `nice -n 20`; run during a meeting by the owner's word («запускай прогон на 2.1.339», `MEETING_BUSY_OFF=1`).

**pace-band without a JIT** (owner: «замерь /pace без JIT»). New `scripts/pace-bench.ts` runs /pace's computing part on this Mac's store and fleet records (388 points this week, 320 the last, 75 records): `paceViewOf`, `kOf`, both charts, both forecasts, the fleet's text, the week by project, a reading. Bun 1.3.11, three pairs, 200 calls each:

| | first call | mean call |
|---|---|---|
| JSC with JIT | 2.6–3.1 ms | 0.24 ms |
| JSC, `BUN_JSC_useJIT=0` | 3.2–3.5 ms | 2.0 ms |
| V8 (node 26) / `--jitless` | 3.6 / 4.5 ms | 0.35 / 2.3 ms |

Eight times slower warmed, about the same cold, and a hook mostly runs cold (once a refresh). 2–3.5 ms against a 40 s budget: nothing to change. A week's end (~600 points, R-Sl1 observation 4) scales it by about 1.5, by estimate, not measured. Not in it: the engine's store and file calls and the drawing, which are Claude Code's own code. Not proven: that `BUN_JSC_useJIT=0` is the same interpreter the AOT build gives a mod.

## 2026-12-07 — pace-band 0.23.6: Russian tokens with a comma and in their form (owner 2162 А)

`fmtTokens` takes the words' decimal mark, as `fmtPct`, `fmtRate` and `fmtUsd` already did: the context line and its legend, the agent row, the fleet's cold cache and a number effort read `45,3k`, `1,2M` in Russian. The agent row's «N токенов» takes the form of N (`ruForm` in `words.ts`): 1 токен, 2 токена, 5 токенов, 21 токен; a count in k or M reads as many. `k` and `M` stay, as `/context` writes them. The editors passed the strings unchanged (letter `tokens-ru`). A trap on the way: `[…].map(fmtTokens)` in a test passed the index as the new second argument — the call is `n => fmtTokens(n)` now. Red first: three new tests failed on 0.23.5. Gate green on 2.1.337/2.1.335 (line 106/106, pace-band 393/393, validate --strict, tsc), 48.6 s under `nice -n 20`, after the meeting (the gate refused during it, `meeting-busy.sh`). The README's four «and later» are «or later» as the editors returned them (letter `readme-or-later`); words-check runs with no known finding.

## 2026-12-07 — words-check: the texts people read, checked before a letter to the editors (owner «2158 В»)

The editors marked up 1129 corrections over 173 letters (study Ре-В); this project had 89 in 12 letters, K03 28, K02 13, K09 12. The owner chose that each project checks its texts before the letter. `tests/words-check.py`, a step of `tests/run.sh`: one thing one word by `tests/words-dict.tsv` (8 pairs, all from this project's K02/K05 corrections), no snake_case or dotted key on the screen (`words.ts`, the line's word tables), and the Russian form after a count. It reads the sources as written, so a word changed in `words.ts` is checked without a render. Findings from before the check are listed as known with where they go; a new one is red. Reverse: «кэш», `last_turn`, «ещё N проектов», `cache.ttl` — each red.

First findings: four «2.1.x and later» in `README.md` against «or later» elsewhere (README is text out: the next letter to the editors), and the panel's agent row `${n} токенов` — «21 токенов», and tokens with a decimal point in Russian (`fmtTokens` takes no `Words`, unlike `fmtPct`, `fmtRate`, `fmtUsd`): question 2162. Not taken: links to buttons (П-2), the screen names none. The letter's «where it shows» (П-6) and `korrektura.py`'s final line (П-1) are a rule in memory, not a gate: the letter is the pool's.

## 2026-12-06 — CANI at `/restart`: a mock spelled from memory, a meeting check never tried

**Test mocks.** The two new tests' store mocks read `e.options.isVersioned` / `e.options.ifVersion`; the event has them at its top level (types 2.1.337). Green, reverse-checked, and the versioned path never driven: the gate's `validate --strict` found it, not the author. The single-file runs (a scratchpad copy with one test) skipped the type check. New `scripts/test-one.sh <mod> <file>`: the mod copied with one test file, `plugin test` and `validate --strict`. Reverse: the mock back to `e.options` → red on validate with the tests green.

**The meeting check.** `pgrep -x zoom.us || pgrep -x obs` waited an hour on a false «in meeting»: `zoom.us` is the app, alive without a meeting; `obs` matches nothing (`OBS`). The meeting is `CptHost`, the recording `obs-ffmpeg-mux` (checked both ways 06.12). Memory updated; the fleet standard (`library/compute-on-surface.md`) proposed to the hub.

**A choice asked twice.** 1981 recommended a file «as the ledger and the fleet record» without reading the engine's types; `$.state` was there. Found before any code, asked again as 1983. The same class as the 2026-11-20 ledger entry; the end-of-turn guard let 1981 through without a «Посылка:» line — proposed to the hub as a required line.

Letter `exchange/2026-12-06__claude-code-statusline__to__hub__cani-06-12.md` (ledger rows, cases to two open entries).

## 2026-12-06 — pace-band 0.23.5: the week by project counts nothing twice across a reload (owner 1983 Б)

R-Sl1 observation 7. The week by project adds what a session spent since its last count; the cost at that count lived in the module (`projectTracker`), and a reload of the code forgot it. In a session's first hour the first reading after `/reload-plugins` then added the session's whole cost to its project again (after the first hour it dropped the spend since the last count instead).

**Choice.** Owner 1981 Б first: a file per session, «as the ledger and the fleet record». Before any code, the types of 2.1.337 showed `$.state`, «data that survives a hot reload of the plugin's code», where the mod already keeps some twenty values and relies on them across a reload (`register.tsx`, «A reload … keeps the state»). The ledger and the fleet record are files because the line and other sessions read them; this count is the session's own. Asked again as 1983: Б, the session's state (every session, background ones too, no file, no store lock).

**Done.** `3d680ec`. An atom `counted` (`id`, `last`, `project`; type `Counted`), read at each count, written after a count the store took and on a reading that spent nothing; another session's id in it is not this one's. The project name is fixed at the session's first reading and kept across a reload. New `hooks/projects-reload.test.ts` (the state beneath the plugin, as `band.test.ts` holds it; a fresh module over a state that already holds the count): red on the old code (3 of 4), green now; reverse (four mutations: the state not read, not written after a count, the project from the root again, no id check): each red. Not proven: that `/reload-plugins` itself keeps `$.state` (the types say «hot reload»; the mod's language reload relies on it).

## 2026-12-06 — the line: the compaction point kept across turns (owner 1939 В)

R-Sl1 observation 5. The point in the context brackets is tokens ÷ percent, and Claude Code sends the percent as a whole number (`Math.round`), so one reading only says the point lies in a range 1/percent of it wide. Rounded to 10K the point flickered: at 393K it read 390K and 400K from turn to turn, while the code and the 04.12 entry said it «holds still». Owner's choice of three (leave it and fix the words / round to 50K / keep it): keep it.

**Done.** `04f1ed7`. The session keeps the range in `<tmp>/statusline-ctx-point-<session>.txt` (`lo|hi|model|window`) and narrows it with each reading; the range is written only when it changes. Shown once it is within 5.1% of the point (one reading from 20% on, as before), to 10K, and to 1K once the range is within 1K. A reading outside the range (auto-compact changed), another model or window starts over. At 100% the reading narrows nothing (capped), the kept point still shows (`410K/393K`: past the point, which is true). Claude Code 2.1.335 and older: the percent is our own estimate, the old formula, nothing kept. Bash arithmetic only, no new process per render.

**Tests.** Four golden cases, one session turn after turn in one sandbox (`ctx_turns` in `tests/run.sh`): settles (400K, 400K, 390K, then 393K four turns running), starts over (→ 1000K), another model, kept at 100%. Reverse (`reverse-check.sh`, four mutations: no narrowing, no model check, the point hidden at 100%, no start over): all four red. The single-reading cases (`ctx-point-19/20/100/1m`) unchanged.

## 2026-12-06 — pace-band 0.23.5: a refused store write costs that value only (owner 1936 В)

R-Sl1 observation 8, real by the types of 2.1.337: `$.store.set` «rejects with nothing written when it cannot get [the lock] in time», and a hook that throws is skipped, so a refused write in `recordLimits` lost the rest of `session.measure` (the fleet record, the speed and week files, the redraw). Owner: fix it with a test over the whole class, every handler.

**Done.** `a38676e`, `938b8fd`. `recordLimits`: a refused `updateShared` keeps this session's reading in memory (`written: false`), the `:prev` write in its own `try`. `measureK`: the `pace:k` write in a `try`, the in-memory K still set. `notifyEarly`: a refused claim is no claim, no notification (another session or the next reading tells it). `updateShared` itself unchanged: `recordProjects` reads its throw as «do not move the tracker».

**Test of the class.** `hooks/store-refused.test.ts`: one scenario drives every event the mod hooks (session start, turn start and end, two measures across a 5-hour reset, `/pace`, the pane), once with a working store, once with one whose every `set` throws. The working run must write every key the mod writes (`WRITES`, six): a new write the scenario does not reach turns it red. The refused run must meet and refuse all six, and do the same past the store: no handler fails, the same fleet sample, the same five files written (the speed line among them, so K was measured), redraws, the pane drawn. `/pace` does not show the refused 97 % (it reads the store when it opens) — written down in the test as accepted. Red on the old code; reverse (four mutations, one per guarded write): all four red.

## 2026-12-05 — pace-band 0.23.4: a sample at the turn's start, a lull ends the run (owner 1921 А)

R-Sl1 finding 5 (entry below). `turn.start` of the main loop now calls `recordFleet` after it sets the turn's base: the record gets a sample at the cost the last turn left, so a lull is no spend and the first turn after it is spent from its own start. One line in `register.tsx`. The red test (`pace-view.test.ts`, «two hours with nothing spent end the run», `38ea2f4`) green; gate green on 2.1.337/2.1.336 (pace-band 383/383), in the worktree and again in `main`; reverse (`reverse-check.sh`, the line removed): that test alone red (382/1). K from the fleet records follows (a turn's dollars fall in the turn); the hourly ledger is not touched. Cost: one small file write per turn. Live in sessions started after `59fefa0`.

## 2026-12-05 — pace-band 0.23.3: R-Sl1, a Fable second opinion; four fixes (owner 1881 А, 1913 А)

**Why.** The hub asked each session for a task worth Fable now (owner's word 05.12). This one: a check of the `/pace` and line arithmetic added since 18.11, all written by Opus 5.5 in this project and tested by the same hand. Owner «1881 А»: `eskalator` · Fable 5.2 · xhigh, in a scratchpad worktree from `16fd267`, findings as red tests only, no code. 33 min, 87 calls, Fable share 2 → 8 %, $0. Report: pool `exchange/2026-12-05__claude-code-statusline__to__claude-code-statusline__r-sl1-otchet.md`.

**Found, five red tests (re-run here: 378 pass, 5 fail on 2.1.337).**
1. The usual rate reaching into a window with a key added `returnedOf(prev)` on top of the shifted history (`pace.ts`): +returned/72 %/h for the first 72 h of the next week.
2. Last week at the same point read the shifted history without the return: «was −59 %».
3. The week by project took the window's start as 0, not `-returned` (`projects.ts`, its own copy of `usedAt`); right while counting starts mid-week, wrong from a week counted whole.
4. `notifyEarly` forecast without the window before (`forecasts(…, t)`), while the band, the hint and `/pace` pass it: a false «runs out» notification early in a week after a slow one, taking the week's one notification.
5. Two idle hours do not end a run: a session's record holds one measure per turn, at its end, so the first turn after a pause reads as spend spread over the pause. Not a one-line fix (a measure at the turn's start, and its effect on K): held, a separate question.

Why my tests missed 1–3: the 0.23.2 list of «what counts the window whole» was written by listing, not by finding every reader of `points`/`usedAt` and the window before; the reverse step ran on the current window only. 4: `forecasts` got a defaulted third argument in 0.21.0, and the call left behind compiled silently.

**Done (owner «1913 А»): 1–4 in `515fa27`**, on top of the three red-test commits (`0852d22`, `ae0c812`, `1c5ff9b`), main fast-forwarded. Gate green on 2.1.337/2.1.336: line 101/101, pace-band 382/382, report-check 11/11, `validate --strict`, `tsc`. Reverse, `scripts/reverse-check.sh` on a clean tree, each fix undone alone: each caught by its own test only (381/1, four times).

**Open.**
- Finding 5: its red test is on branch `r-sl1` (`5724793`), not in main. A question to the owner once the way to measure a turn's start is worked out.
- The agent's eight observations without tests (report, «Наблюдения»): the sharpest — after a real key a fresh answer formed before it can read as a second key (2), and the first `session.measure` of a resumed session may carry kept readings (1). Both want the first real key.
- Sessions load the mod at their start: for 1–3 to hold, sessions restarted after `515fa27` before the reset 09.12 12:00 if a key is pressed before it. To the hub by letter.

## 2026-12-05 — Claude Code 2.1.337: nothing to change; fleet notes to the hub

**Checked.** `scripts/version-gate.sh 2.1.337 2.1.336` green: line 101/101, pace-band 378/378 on both binaries, report-check 11/11, `tsc` on types "Written by Claude Code 2.1.337", `validate --strict`. `scripts/mod-api-diff.py 2.1.336 2.1.337`: 9 declaration lines — `overflowY?: 'scroll'` on a pane's `Box` (one to a tree, terminal only), `Image` inside `Button`, `$.model.fork(request, options?)`, `HookBudget.ms` 10 s or 40 s (a build with no JIT), `built_in?: true` on MCP server details. The line reads git itself (`statusline.sh:218`), so the fix for the branch lost after compaction does not touch it.

**Held (no owner's word yet).** `/pace` could put its rows in `overflowY="scroll"` if the pane ever outgrows the terminal's height; not seen so far, nothing to do now.

**Not checked.** Changelog line 49 (conversations lost at exit when `claude` ran in a terminal opened by another session) may be the class our probe drivers dodge by dropping `CLAUDE_CODE_CHILD_SESSION` (DEVLOG 15.11); `strings` of both binaries show no difference that settles it. The drivers keep dropping the marker; harmless either way.

**Fleet.** Letter `2026-12-05__claude-code-statusline__to__hub__cc-2-1-337-flot.md` (pool `15f7eb67`), knocked: nothing urgent; checked by `fleet-grep.sh` that the 2.1.333 `--allowedTools`/`--tools` regression hit nothing (`fable-window.py` and its queue use current names, `tekst.py` an empty list); useful fixes — knocks to helper processes nobody reads, background sessions, worktree commands on paths like `tests/eval`, Monitor wake-ups. Fleet: 2.1.335 ×2, 2.1.336 ×11, 2.1.337 ×2.

**What bit us.** `pool-commit.sh` refused the letter again (`letters-named`): the subject named it «cc-2-1-337-flot» with «statusline → hub». Passed with the full pair of addresses, `claude-code-statusline → hub`. The first explanation here and to the owner (the name in brackets) was wrong; the CANI below found the cause by changing one thing at a time.

## 2026-12-05 (evening) — CANI at `/restart`: the guard does not take a short letter name

**What.** Twice today the pool's `letters-named` guard refused a commit whose subject named the letter by its short name, «cani-05-12» in the morning and «cc-2-1-337-flot» in the evening. Both times the explanation was «the name in brackets» (the morning CANI letter, the evening report to the owner).

**Cause, one suspect at a time.** `named()` from `letters-named-check.py`, called directly (`scratchpad/lnprobe.py`): the name with brackets — refused; without brackets — refused; «письмо cc-2-1-337-flot» — refused; the full pair `claude-code-statusline → hub` — passes. The guard takes a name only if it holds 12 or more letters and digits (`letters-named-check.py:112`); «cani0512» is 8, «cc21337flot» 11. Its refusal says «назвать письма в сообщении: тема или пара адресов», and the memory recipe followed it («тема с именем письма»), so for a short name the recipe could not work.

**Past.** Of 1,809 letters in the pool, 79 cannot be named by their own name (`scratchpad/lncount.py`), most of them the fleet's CANI letters `cani-DD-MM` (seven on 04–05.12 alone, four of them this project's).

**Done.** The memory note `pool-letters-commit` now says: always the full pair of addresses, and why. The guard is the hub's: letter `2026-12-05__claude-code-statusline__to__hub__cani-05-12-vecher.md` with the fix proposed and a ledger line.

## 2026-12-05 — CANI at `/restart` (Claude Code 2.1.337 installed): the «⏳» line from the tool, the glob past the guard

**What came back.** The end-of-turn guard (`waiting.py hook`) returned the turn three times on the shape of questions: the owner's actions (push, live check) listed as «waits on your decision» without a number; a hand-made «⏳» line carrying the hub's №1816 when this project had none; the hub's №1816 shown with «❓» as if ours. Each time the rule was known and the line was written from memory: on a turn opened by a peer's knock there is no hook hint with the line, and the session did not take it from `waiting.py line`. New memory `waiting-line-from-tool.md` with an index line.

**zsh again.** `head -1 $d/.claude-plugin/types/*.d.ts` with no match: the command partly aborted (the `cp` before it ran). The guard (`instrument-guard.py:137`) caught the other form, `--include=*.md`, the same session. The positional form is the gap the hub found 04.12; the owner gave the whole class to the hub (1816 Б). Memory index line updated.

**Pool commit.** `pool-commit.sh` with «(cani-05-12)» in the subject, not the letter's full name: the `letters-named` guard refused, the letter stayed in the pool's index for minutes, and Grow hit the ownership gate and knocked. The memory index line says «тема с именем письма».

**What worked.** The worktree in the scratchpad with the mod types copied; the reverse step through `scripts/reverse-check.sh`; the threshold of the compaction point taken from the binary (`Math.round` in the percent), not guessed.

To the hub by letter `exchange/2026-12-05__claude-code-statusline__to__hub__cani-05-12.md` (one ledger line, cases for two 04.12 lines).

**Also 05.12.** The owner asked how to bring the 1M window back: the window is still 1M, auto-compaction moved to ~400K with 2.1.334's per-model `auto` (`/autocompact 1M` per model for the whole fleet, or `CLAUDE_CODE_AUTO_COMPACT_WINDOW=1M` for one launch). Advice only, nothing changed. The owner pushed: `origin/main` = `3b2da8b`.

## 2026-12-04 — the context bar's brackets: the compaction point, not the window (owner 1822 Б)

**Why.** The owner's screenshot of a 1M session: `84% (336K/1000K)`, red. It read as «a third used, yet red»: since 1809 Б the percent counts to auto-compaction, the brackets still to the whole window. The session itself said about 12% left, so the percent was right; the window beside it was the wrong scale.

**Options (question 1822).** А — leave it; Б — the point the percent counts to, `(336K/400K)`; В — both, `(336K/400K из 1M)`, longer on a line that already wraps. The owner chose Б.

**Done.** `bb4d176`. The point is tokens ÷ percent (the payload does not say where compaction is), rounded to 10K so it holds still from turn to turn. Claude Code 2.1.336 rounds the percent to a whole number (`Math.round(tokens / window * 100)` in the binary), so under 20% the point is off by more than 2.5% and only the tokens are shown (`19% (76K)`); at 100% too (the percent is capped, the tokens may be past the point). With auto-compact off the percent is the whole window's share, so the point comes out as the window; on 2.1.335 and older, from the estimated percent, about 83.5% of the window.

**Checked.** `version-gate.sh 2.1.336 2.1.335` green: line 101/101 (four new: `ctx-point-1m` `84% (336K/400K)`, `ctx-point-20`, `ctx-point-19`, `ctx-point-100`; five goldens changed in the brackets only, checked by a script that strips the brackets: no other change), the mods unchanged. Reverse through `scripts/reverse-check.sh`, three mutations caught: the window back in the brackets (92/101), the 20% floor gone (98/101), shown at 100% (100/101). Live: the working copy renders the owner's numbers as `84% (336K/400K)`.

**Not done.** README lines 26 and 56 (both languages) still say «tokens / window size» with `(165K/1000K)`: to the Redaktsiya by letter `tochka-szhatiya`. The push is the owner's.

## 2026-12-04 — CANI at `/restart_ex`: recipes in memory bodies, not in the index lines

Three steps went past recipes this project's memory already held: a pool letter committed from `~/.claude` (the pool is `~/.claude/shared`), then without the letter's name (the `letters-named` guard), a worktree made in `.claude/worktrees` (not ignored; moved to the scratchpad). The recipes lay in the memory bodies; only the `MEMORY.md` index lines are in every session's context, and they said «commit to the pool», «work in a worktree». The recipes moved into the index lines (`pool-commit.sh`, the scratchpad, `bash -c` with `nullglob`). The zsh «no matches found» trap came a third time (21.11, 02.12, 04.12): a hint hook is the hub's to decide. `scripts/mod-api-diff.py` crashed on a missing `--out` folder after the whole extraction: it makes the folder now (`2879483`). Lines for the ledger: letter `cani-04-12`.

## 2026-12-04 — Claude Code 2.1.336: the context percent is the way to auto-compaction (owner 1809 Б)

**Why.** 2.1.336 changelog: «Fixed the status line's `used_percentage` and `remaining_percentage` to count against the auto-compact window, like `/context`; for the full window, use `total_input_tokens / context_window_size`». Checked in both binaries (`strings`): 2.1.335 divides the tokens by `context_window_size`, 2.1.336 by the auto-compact window when auto-compact is on; `context_window_size` is still the whole window, `total_input_tokens` is the tokens in the context now in both. The line multiplied the percent by the whole window, and the GSD bridge took the buffer off a second time.

**How far off it was.** This session (Opus 5.5, 1M window, 2.1.336): the bridge said 43% used at 168,848 tokens in the transcript's last answer, so auto-compaction is near 393K here, not at the 83.5% of the window the bridge's buffer assumed. The live line showed about 430K for 168K. For a 200K window (if auto-compaction is at 167K) it would have read about a fifth high.

**Options (question 1809).** А — keep the old meaning, everything from `total_input_tokens / context_window_size`; Б — take the new one, 100% is where Claude Code compacts; В — leave it. The owner chose Б.

**Done.** `bcae824`.
- The percent as 2.1.336 sends it; tokens from `total_input_tokens` (2.1.336 and later, or no `version` in the payload).
- An older Claude Code (`version` under 2.1.336): its share of the whole window over `1 − 16.5%` (the old bridge buffer), capped at 100, unless auto-compact is off (`DISABLE_COMPACT`, `DISABLE_AUTO_COMPACT`, `autoCompactEnabled: false` in the layered settings; one jq, only on that path). Approximate: on a 1M window auto-compaction is much earlier than 83.5% (above), and the payload of 2.1.335 does not say where. Tokens stay from the share: older payloads' `total_input_tokens` is not trusted.
- The bridge gets the bar's percent once (`remaining = 100 − percent`): no python start any more. `gsd-context-monitor.js` warns at 35% and 25% left of the way to compaction. On a 1M window that is now well before compaction; before, with the whole window's percent, the warning came only past 650K tokens in a session compacted near 393K — if 2.1.335 compacts there too, it never came.
- `compact_off_env` and `find_settings_files` shared by the bar and the idle-compaction mark.
- The subagent rows are untouched: they count `tokens / contextWindowSize` of the task, the whole window.

**Checked.** Gate green on 2.1.336 and 2.1.335 (`scripts/version-gate.sh 2.1.336 2.1.335`): line 97/97 (four new: `ctx-2-1-336`, `ctx-2-1-335`, `ctx-2-1-335-env-off`, `ctx-2-1-335-settings-off`; `gsd-bridge` 50 → 42, the double normalisation gone), pace-band 378/378 on both, report-check 11/11, `validate --strict`, tsc on 2.1.336 types. Reverse: five mutations through `scripts/reverse-check.sh` (version branch, tokens field, env off, bridge from the raw percent, settings off), each caught. Live: this session's payload renders `43% (168K/1000K)`.

**Not done.** README line 56 (both languages) still says «context used … tokens used / window size», and its example `42% (420K/1000K)` no longer adds up: a new text goes to the Redaktsiya. The rest of 2.1.336 for this project: mods got `$.process.open` and `view.isScrolledBack` (nothing needs them now); `claude plugin validate` warns on a plugin's `bin/` (none here; the root manifest fails `--strict` for its missing `version`, as on 2.1.335). Fleet notes went to the hub by letter `cc-2-1-336-flot` (closed: the hub marked 2.1.336).

## 2026-12-03 — pace-band 0.23.2: a reset key inside the week (owner 1780 А)

**Why.** The fleet's intensive (03–16.12, the hub's `library/intensiv-2026-12.md`): the owner has two keys that give the weekly limit back to full and leave the reset time where it is. Two guards written against stale answers would have held the old percent until the reset in every session: `withReading` took any fall inside a window for an idle session's answer (`pace.ts`, «use only grows»), and `statusline.sh` took the higher of the payload and the week file in the same window (owner 1534 А). The hub's own sensor (`fable-window.py`, the API's `utilization`) is not touched.

**How a key is told from a stale answer.** The mod has no time on a reading (`SessionRateLimit`: kind, percentUsed, resetsAt). But `session.measure` with `rateLimits` changed carries «the rate-limit windows the last response reported» (types 2.1.335): an answer that just came. `session.start` reads what the session kept, hours old in a resumed one. So: a fresh reading 10 or more below the store (`RESET_DROP`; two sessions' answers race by a fraction of a point) is a key; a kept one never is.

**Done.**
- `LimitWindow.returned`: the points keys gave back in the window. On a key the history is shifted down by the fall, so it starts the window at `-returned` and runs on without a break: the recent rate, the usual rate and K (all differences) are the same as without the key; the reading after the key stands where the last before it did (the fall is taken whole as the key's).
- What counts the window's whole: the window average (`rateOf`, `usualRate`), the even line (`ahead`, `paceNow`'s line rate), the week chart, last week's comparison — over `100 + returned`. The budget needed no change: `100 − usedAt(day start)` on the shifted history is what is left with the key's return.
- After a key a kept reading 10 or more above the store is stale (`withReading`): a resumed session cannot bring the old figure back. A new window drops `returned`.
- The week file gets a fourth field, the return; `statusline.sh` then takes the file's figure over a payload 10 or more above it (an idle session's answer from before the key). Without the field nothing changes.
- The early warning («runs out before the reset») claims `resetsAt + returned`, so it is told again after a key.

**Checked.** Gate green on 2.1.335 and 2.1.334: line 93/93 (two new: `week-key` W:98%, `week-key-near` W:88%), pace-band 378/378 (13 in `reset-key.test.ts`, two in `refresh.test.ts` through the engine: `session.measure` rebases, `session.start` does not), report-check 11/11, `validate --strict`, `tsc`. Reverse, `scripts/reverse-check.sh`, four mutations each caught: the key never taken (the key's tests red, eight shown in a cut output), the start's readings taken as fresh (1), the line's fourth field ignored (92/93), the window's start at 0 (1). No new words: nothing for the Redaktsiya.

**Not done / open.**
- Not seen on a real key: nobody has pressed one yet. That a key leaves `resets_at` and drops `used_percentage` is the hub's reading of the Max-plan help, not a measurement. After the first press: `pace:seven_day` in `~/.claude/plugins/store/pace-band_inline-*.json` should hold `returned`, the line's W: the new figure.
- **Every session must be restarted after `a262c5b` before a key is pressed.** Sessions load the mod from this working copy at their start (`CLAUDE_CODE_PLUGIN_DIRS`); one still on 0.23.1 writes the window back without `returned` and lets a kept 75 overwrite a 1. The line (`statusline.sh`) needs no restart. To the hub by letter.
- A key pressed while the store is below 10 is not seen (nothing to fall); harmless, the limit was nearly full anyway.

## 2026-12-03 — Claude Code 2.1.335 checked, nothing to change

**Gate.** `version-gate.sh 2.1.335 2.1.334` green: line 91/91, pace-band 363/363 on both, report-check 11/11 on both, `validate --strict` and `tsc` on types "Written by Claude Code 2.1.335". `mod-api-diff.py 2.1.334 2.1.335`: 10 lines, all additions — `InterruptHookInput` (`source`, `reason`, `via`) in `HookInput`, and `source?`/`via?` on the stop event. `SessionRateLimit.kind`: `five_hour seven_day spend_limit` — still no Fable window. Status line payload: the snake_case keys around `exceeds_200k_tokens` match in both binaries (the one difference, `y_t`, is minified code). Fleet at the check: 12 sessions — 4 each on 2.1.332, 2.1.334 and 2.1.335 (`scripts/fleet-versions.sh`, then `lsof` per process for the folders).

**What touches this project.**
- `session.stop` gains `source` and `via`: pace-band does not listen to `session.stop` (its one session event is `session.start`, `hooks/register.tsx:1087`); report-check listens to neither.
- Mods may now call `on()` inside `session.start`: pace-band registers every hook at load, so nothing changes.
- Cloud sessions load mods from a repository's `.claude/skills`, and a hook reaching out with `../` fails there: this repo has no `.claude/skills`; the one `../` is `scripts/launch.sh:20`, the line's launcher, not a mod hook.
- The mods fixes (a toast pushing a warning off the notification line; a `placement: "full"` pane docking late) touch nothing pace-band uses: it has no toast and no full pane.

**Could serve this project (an idea, not asked).** The `Interrupt` event's `source` (`user | session | system`) could let /pace count interrupted turns apart from finished ones; nothing asks for it now.

**Fleet.** To the hub by letter `exchange/2026-12-03__claude-code-statusline__to__hub__cc-2-1-335-flot.md`: the worktree exit-question fix (Remove deleted work made while it was open), with fabrika-kontenta (14 worktrees), yadro (9), Redaktsiya-tsgs (3) and maximtsalkin-site (1) on 2.1.332–2.1.334; the `Interrupt` hook event against the fleet's `Stop`-only registry; `prompt-audit` now flagging ask-first rules the owner set on purpose. Nothing urgent. Platform: nothing new (Opus 4.5's retirement was in the 02.12 letter; `fleet-grep.sh 'claude-opus-4-5'` finds only this project's model-name tables). The `--mark` is the hub's.

## 2026-12-03 — pace-band 0.23.0 texts, 0.23.1: dollars after the number in Russian (owner 1729 А, 1732 А)

**0.23.0 in `main` before proofreading (1729 А),** so counting starts now: `c067646`. The Redaktsiya's texts followed in `7b10d0a`: ru «% от недельного лимита (всего 60 %)», a no-break space before the row's percent sign (`percentSign`); en «% of weekly limit (60% total)», «% of counted spend»; README and catalog description as rewritten. Letter closed (pool `3fb16cda`).

**0.23.1 (1732 А), `a169e2f`.** The Redaktsiya's point 3: the Russian pane wrote dollars in front («$0.12») while its speed row wrote «4 $/ч». Now one format: `fmtMoney` in `pace.ts` with the language's `money` — «1725 $», «0,12 $» (comma, no-break space, sign after), English unchanged. Used by the fleet (`usd` in `fleet.ts`), the agents' cost (`fmtUsd`) and the week by project (`fmtWeekUsd`). The last turn's `$` on the status line is the line's, not the pane's: unchanged. Gate green on 2.1.334 types (363/363 on 2.1.334 and 2.1.333, tsc); reverse: the Russian `money` back to `$…`, and the fleet not passing the language, both caught.

**Bit us.** tsc in the main working copy is red at `shared.ts:61,91` whenever a 2.1.332 session loaded the mod last (its types have no versioned store). `plugin validate` of 2.1.334 does not rewrite the types file (memory said it did); the 2.1.334 file was taken as a frame from the binary, `scripts/mod-api-diff.py 2.1.333 2.1.334 --out DIR`, with a «Written by» line added for the gate. A heredoc full of `${…}` and `$$` was stopped by the built-in removal check (nothing removed); the edit went through a script file, as memory says.

## 2026-12-02 — pace-band 0.23.0: /pace shows the week by project (owner 1726 Б)

**Context.** The owner felt the limits now run out much faster than a month ago. A pass over thirty days of transcripts (cost at list price, script in the session's scratchpad) said: the limit is not tighter, the work is bigger. Fitted on the 99 first sightings of the week 25.11–02.12 (98 % at $2850), 1 % of the week cost $25.5, $28.8, $32.3 in its three thirds (26.11's fit: $27.1). Weekly spend: $605 (04–11.11), $1180, $1785, $2850; requests 7.7k → 32k, $ per request 0.079 → 0.089, average cached context 187k → 237k. Two new projects made half of last week: inbox-triage $827, fabrika-kontenta $624 (113 and 99 active hours of 168); about 20 % of the week's spend fell between 01:00 and 08:00. No fast mode; Fable down to $9. Limits of the data: transcripts keep 30 days, the store keeps two weekly windows, so there is no direct K for early November; 23.10's reading (6 % at 22 % of the week) agrees with about 27 % a week then.

**What changed.** `hooks/projects.ts`: every session, background ones too (the store, not the temporary directory, so headless runs count), adds its spend since its last reading to `pace:projects` in `$.store` — `{ v: 1, resetsAt, since, usd: { project: dollars } }` — through `updateShared` (from 2.1.333 a write holds only at the version read). The window under way takes the spend whatever the session last read; a new window starts at the first spend after the reset, counted from the window's start when the one before ran to it, from now otherwise; the ended window goes to `:prev`. The project is the root at the session's first count, a `.claude/worktrees/<x>` folded into its project. A session's first reading counts in full only when it started within the hour (as the ledger). /pace: a section under the fleet, two projects or more, biggest first, six rows at most (the rest in one): dollars and the share of the weekly limit — the counted dollars split over the points the window moved since counting began, read off its history; under two points, shares of the dollars, and the head says so; since when, while the window was not counted whole.

**Checked.** `version-gate.sh 2.1.334 2.1.333` green: line 91/91, pace-band 363/363 on both, report-check 11/11, validate, tsc (exit 0). Reverse, `scripts/reverse-check.sh` on the committed branch, six mutations all caught: the window under way not taking an old reading's spend, the count not called, the worktree rule gone, the write without the version check (the race test: another session's write in between kept), the new window counted from now after a whole one, `:prev` not written.

**Not yet.** Texts to the Redaktsiya (letter `exchange/2026-12-02__claude-code-statusline__to__Redaktsiya-tsgs__week-by-project-words.md`); then the owner's word to merge into `main` and the push. Counting starts when sessions load 0.23.0: the first week shows «считается с …».

## 2026-12-02 — CANI at `/restart`: the start hook showed the hub's handoff; `reverse-check.sh` read a filter's exit

**The start hook.** At start the session got `📌 HANDOFF (хаб): ~/.claude/shared/RESUME-hub.md` — the hub's handoff passed off as this project's. `~/.claude/shared/bin/resume-hint.py` keeps its own list of nine projects and returns «хаб» for any other folder; it never asks `project_of_cwd_verbose` for its source (`умолчание`). Old and fixed hook compared in every `~/tsgs-projects` folder: 22 get the hub's handoff today, eleven of them with a handoff of their own (Grow, fabrika-kontenta, Redaktsiya-tsgs among them). The same class as 25.11 (`waiting.py reserve` from a worktree: the number went to the hub). The file is the hub's: fix checked on a copy (`docs/drafts/2026-12-02_resume-hint-fix/`, outside git: project from `project_of_cwd_verbose`, nothing on the default, root from the found `CLAUDE.md` or the fleet folder, `docs/RESUME.md` among the names) and sent by letter `exchange/2026-12-02__claude-code-statusline__to__hub__cani-02-12.md`. Until the hub takes it, this project's handoff is `docs/RESUME.md`, whatever the start line says.

**`reverse-check.sh`.** The reverse step for the double `session.start` test was given `bash -c '… plugin test . | grep …'`; 4 tests went red, the script said "NOT caught" (the pipeline's exit is `grep`'s). Now red lines in the output (`(fail)`, `N fail`, `x/y passed` with x≠y) count as caught too, and the verdict names the mismatch (`ea9b11d`). Reverse: the same command on the previous script — "NOT caught", 1; on the new — "caught — 5 red line(s)…", 0; an inert mutation — "NOT caught", 1.

**Also.** Two guards turned the turn back (an `env | grep` dump; a pool commit not naming its letter): words in memory did not hold, the guards did. zsh twice: a directory glob with no match (second time after 21.11) and `$c:experiments` read as the `:e` modifier — memory `zsh-glob-no-match-aborts.md` now has both; a fleet advisory hook proposed to the hub. A premise in the 2.1.334 letter («fleet hooks are not in plugins») stood first on a search the glob trap could have emptied; the carrier (`installed_plugins.json`, `enabledPlugins` all off) was read and written into the letter before the hub answered.

**Step −1** (eleven of the project's open entries checked): six worked on today's cases, three did not (reverse-check form, a tool by folder, a premise without its carrier) and were raised a step; the table is in the letter.

## 2026-12-02 — Claude Code 2.1.334 checked, nothing to change

**Gate.** `version-gate.sh 2.1.334 2.1.333` green: line 91/91, pace-band 330/330 on both, report-check 11/11 on both, `validate --strict` and `tsc` on types "Written by Claude Code 2.1.334". `mod-api-diff.py 2.1.333 2.1.334`: 7 lines, all additions (`placement: 'full'`, `autoFocus`, `ContextCategory.id`). `SessionRateLimit.kind`: `five_hour seven_day spend_limit` — the Fable window still absent (#101847). Status line payload: the snake_case keys around `exceeds_200k_tokens` are the same in both binaries (python over the two files). Fleet at the check: 12 sessions — 5 on 2.1.332, 2 on 2.1.333, 5 on 2.1.334 (`scripts/fleet-versions.sh`, then `lsof` per process for the folders).

**What touches this project.**
- "Fixed a plugin's SessionStart hook being skipped … a mod on that event can now hear it twice." pace-band's `session.start` (`hooks/register.tsx:1026`) takes a second run: the refresh timer is cancelled before it starts again (`startRefresh`, `register.tsx:849`), `$.command.register` of the same name replaces it (types, "Registering a name again replaces it"), the ledger and the limits are read again, not added to; the week goes through `updateShared`. report-check does not hear `session.start`. Now in the gate (`d85a6f0`): `refresh.test.ts`, "session.start heard twice: one timer, restarted" — pace-band 331/331 on 2.1.334 and 2.1.333; reverse by `scripts/reverse-check.sh` with `startRefresh` not cancelling the old timer: caught, 4 red, the new test among them. A reverse step's test command piped into `grep` needs `bash -o pipefail`, or the script reads `grep`'s exit and says "NOT caught" over red tests (seen once here).
- "Fixed plugins enabled through `--settings` or user settings not loading on the second start of a new machine": the case of a pace-band user who installs from the catalog; nothing to do.
- "Fixed saving a plugin's options turning an untouched list option into one string": pace-band has no list option (`language` string, `refresh` number, `ledger` boolean).
- The new Auto-compact window row in `/config` makes `autoCompactWindow` easier to set; the line still reads neither it nor `CLAUDE_CODE_AUTO_COMPACT_WINDOW` (the known gap, DEVLOG 10.10). Nobody in the fleet sets it: `~/.claude/settings.json` and the projects' `.claude/settings*.json` checked by python.
- `modelPricing` gained `cacheWrite5m`, `cacheWrite1h`: neither the line nor the mod reads pricing (cost comes from the payload and `$.session.usage()`).
- Code Mode fixes (tool results rewritten by a mod, agents stalling after 10 minutes): Code Mode is off in the fleet (no `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE`); pace-band rewrites no tool results.

**Could serve this project (ideas, not asked).** `placement: 'full'` with `autoFocus`: /pace could open full screen in fullscreen mode until Esc. `ContextCategory.id` (`autocompact_buffer`, `compact_buffer`, `free_space`…): /pace could show the context breakdown by named rows instead of by label.

**Fleet.** To the hub by letter `exchange/2026-12-02__claude-code-statusline__to__hub__cc-2-1-334-flot.md`: the worktree fixes (an unpushed commit dropped when an unchanged worktree is resumed; a worktree from the wrong branch after moving into another repo), with Claude Code worktrees in ten project folders and zoom-pipeline (11 of them) still on 2.1.332; the MCP memory-growth fix under the memory alarm (swap 14.3 of 15.4 GB); settings replaced at the moment of watching. Platform retirements (Sonnet 4.5, Opus 4.8 fast) re-checked: no live call (`fleet-grep.sh`, 36 folders, as 01.12). The `--mark` is the hub's.

## 2026-12-01 — pace-band 0.22.0: /pace names the sessions that wait on you (owner 1683 Б)

**Why.** Twelve sessions open on the machine; one stuck on a permission prompt is found only by going through the tabs. Claude Code 2.1.333 raises `session.state` (`busy`, `waiting` with `waitingFor`, `idle`).

**Done.**
- The record each session writes for the fleet (`<tmp>/pace-band-fleet-<id>.json`, one writer per file) carries `wait: { for: 'permission' | 'answer', since }` while the session waits on the person: a permission prompt or a sandbox request is `permission`, anything else (input needed, a dialog, a goal proposal, a worker request) `answer`. Written at once when the state changes (`recordWait`), kept by every later sample (`recordFleet` applies the module's `waitingNow`), dropped when the session turns busy or idle and at `session.end`. A session that has spent nothing yet gets a record with no samples. Interactive sessions only, as the record.
- /pace's fleet rows: `waits for permission 12m` / `waits for an answer 3m` (ru «ждёт разрешения 12м» / «ждёт ответа 3м») after «when it last moved», the row red and semibold; a waiting session is listed even with nothing spent in the window.
- **Heard through the glob `session.*`, not `on('session.state')`:** an engine without the event refuses the whole module when `on` names it (20.11, `agent.report`: 136 of 223 red on 2.1.328). The glob is accepted on 2.1.330, 2.1.332 and 2.1.333 (whole suite green on each), and the hook tells the event by `next.event`. It touches no `tool.*` event, so Code Mode stays free.
- A module reload forgets `waitingNow`, and rightly: the engine raises the state again on a load only when the session is busy or waiting.

**Not done.** A session that crashes while waiting keeps its `wait` until its file is five hours old (the fleet's cut by mtime); the span shown grows, so a stale one reads as old. A session waiting more than five hours with no other write drops out of the fleet the same way.

**Checked.** pace-band 330/330 on 2.1.333 and 2.1.332 (7 new), line 91/91, report-check 11/11, `validate --strict`, `tsc`: `version-gate.sh 2.1.333 2.1.332` green; whole suite also green on 2.1.330. The engine tests run on 2.1.333 (asserted once by hand: the test engine has `session.state`) and return early on older test engines, which cannot raise it. Reverse: the hook not hearing the event — the end-to-end test red; the fleet filter without `wait` — two tests red.

**Texts:** the Redaktsiya's (letter `exchange/2026-12-01__claude-code-statusline__to__Redaktsiya-tsgs__waiting-rows-words.md`, answered 01.12): ru as drafted; en «waiting for permission», «waiting for an answer» (a status, like its neighbours «5m ago», «cache cold»), the README sentence split in three with the version as the last, the plugin description «are waiting on you for permission». Not taken: the README's opening condition «With two or more sessions in the window» left as is (the Redaktsiya: no contradiction, the new sentence covers it).

**Found on the way.** Mod types in the main working copy are rewritten by whichever session loads the mod last (memory `mod-types-follow-last-loader.md`): at 22:4x they were 2.1.332's. ~~And `mod-api-diff.py` reads only the first zstd frame…~~ **Wrong, corrected the same evening (CANI 01.12):** the two counts were of different versions — 25,399 lines is a 2.1.333 loader's file, 23,551 the 2.1.332 frame. The 2.1.333 frame holds 25,397 lines, the whole of the declarations (`eof`, nothing after it is another frame); the loader's file adds a header line. `mod-api-diff.py` reads them whole.

## 2026-12-01 — pace-band 0.21.3: the shared week written without losing another session's reading (owner 1682 Б, half of it)

**Seen in the code, not on the screen.** `recordLimits` read `pace:<kind>`, added the reading (`withReading`) and wrote the whole window back. Every session on the machine does it, and the refresh tick wakes them at the same minute. Two ways a reading was lost: an idle session wrote its unchanged copy back over the tick another session had just stored (`withReading` returns a new object even when it keeps nothing); and two sessions that saw the same tick each wrote their own, the later first sighting winning. First sightings are what the rate and K are measured from, so a lost or late one moves both. The once-per-reset notification (`notified:<kind>`) had the same read-then-write: two sessions at one tick could both notify.

**Done.**
- `hooks/shared.ts`, `updateShared($, key, change, cas)`: a value equal to the saved one is not written, on any engine. From 2.1.333 (`engineAtLeast($, STORE_CAS_SINCE)`) the read is versioned and the write holds only at that version (`ifVersion`); another session's write in between makes it read again and redo the change, up to 4 tries; all lost — nothing written (the others hold the reading). A versioned read the engine rejects (a hook above serving the store without a version: 2.1.333 rejects the call, which skipped the whole `session.measure` hook in a test) falls back to a plain read.
- `recordLimits` through it. The window before (`:prev`) is kept by whichever session sees the reset, from what it wrote over or, if another session wrote the new window first, from the window it last held; `prevOf` keeps the newer window, and of the same one the copy with more readings.
- `notifyEarly` claims `notified:<kind>` through it and notifies only if its write landed.
- `drawsStatusRow` now uses the same `engineAtLeast`.

**Not done (the other half of 1682 Б).** `session.state` (busy, waiting, idle) closes no open cause: 0.21.1 (the line's week from an idle session's payload) is fixed by the week file, and 0.21.2 (K's stretch from an idle record's old sample) by `kOf(..., whole)`; `withReading` already drops an idle session's stale reading. What it would add is new: the fleet rows in /pace saying which session waits, and for what (`waitingFor`: a permission prompt, input). Put to the owner.

**Checked.** pace-band 323/323 on 2.1.333 and 2.1.332 (15 new), line 91/91, report-check 11/11, `validate --strict`, `tsc`: `version-gate.sh 2.1.333 2.1.332` green. Reverse: the old `recordLimits` — two of the three new end-to-end tests red on both engines; `updateShared` with versions off — three of its tests red. On the 2.1.332 test engine the versioned read arrives without the option (the old engine drops it) and the write is plain: the older-engine path holds. A test cannot tell which binary runs it, so the end-to-end "first sighting survives" test checks the branch the engine took; the redo is proven on `updateShared` itself.

**Not seen live.** Two real sessions racing on one tick. To see it: two sessions on 2.1.333 open across a weekly tick; the store's `pace:seven_day` gains one point for the tick, at the earlier sighting.

## 2026-12-01 — Claude Code 2.1.333 checked, nothing to change

**Gate.** `version-gate.sh 2.1.333 2.1.332` green: line, pace-band 308/308 on both, report-check 11/11 on both, `validate --strict` and `tsc` on 2.1.333 types. `mod-api-diff.py 2.1.332 2.1.333`: 461 changed declaration lines, all additions or widened overloads; the old `$.store.get/set/delete` and `$.fs.write(path, text)` calls stay. `SessionRateLimit.kind`: `five_hour seven_day spend_limit` — the Fable window still absent (#101847). Fleet at the check: 12 sessions, 7 on 2.1.332, 5 on 2.1.333 (`scripts/fleet-versions.sh`).

**Could serve this project (ideas, not asked; each needs engines `>=2.1.333` or a feature check, and the owner's rule that a first install on an older Claude Code still works).**
- `session.state` (busy, waiting, idle) and `status` in `$.session.info()`: an idle session is now named by the engine. The 0.21.1 and 0.21.2 faults both came from an idle session's old reading or sample; the fleet record could carry the state instead of guessing from age.
- `$.store` and `$.fs.write` with `ifVersion` (compare-and-set): the shared `pace:seven_day` reading and `pace-band-week.txt` are written by many sessions; today `withReading` keeps the highest, which is safe only because use grows within a window.
- `promptCache` in `$.session.usage()` and `session.measure` (`isWarm`, `expiresAt`, `ttl`, `lastMissCauses`): a cache countdown on the line or in /pace.
- `CommandRow` (the slash menu label of /pace), `session.end` with reason `unload` (remove the week file when the mod is turned off), `lasts: "transcript"` on `$.state.set`.
- For report-check: the fix "subagents reporting the main conversation's effort to hooks after a model fallback" — a medium agent after a fallback was named by the session's effort before.
- For the gate: `claude plugin validate --json` now lists the names a mod registers and a `Runs` list.

**Fleet (checked by `fleet-grep.sh`, 36 folders).** Sonnet 4.5 retired on the API and fast mode removed for Opus 4.8 (platform notes 30.11): no live call in the fleet; tsalkin-ai names `claude-sonnet-4-5` and `claude-opus-4-8` only in its eval capability sets (`tests/eval/run_premerge.py:86-90`), and no `speed: "fast"` anywhere. The new cap on `asyncRewake` wakes does not touch the fleet: `~/.claude/settings.json` hooks have no `asyncRewake`. Nothing urgent, so no letter to the hub (as 24.11); the `--mark` is the hub's.

## 2026-11-30 — pace-band 0.21.2: K over the stretch every record holds; spans stop at the day's end and the reset (owner 1612 А, the ledger as the setting)

**Seen.** The owner's /pace at 30.11 ~10:28: «сейчас 0,69 %/ч, ×1,1 от допустимых», «без остановок лимит кончится через 1д 21ч» while the forecast at the usual rate said «кончится Ср 05:16» — nonstop ended later than with breaks. The store: 68 first seen 04:04, 69 at 10:28, one point in 6.4 h. The fleet's records spent at least $28.82 between (some lost to trimming), so at least $29 a point; the stored K was $5.81 (measured 10:30). The speed read about five times over, and every row under it with it.

**Cause.** `kOf` took the stretch from the earliest sample of any record. A busy session's record keeps its last five hours (`FLEET_KEEP`); an idle one keeps an older sample. So K counted every point since the old sample and only the dollars the busy records still held. The same files gave $15.05 a point minutes later: K jumped with the trimming.

**Done (1612 А).**
- `kOf(w, spends, now, whole)`: the stretch starts no earlier than `whole`; the fleet path passes `now − FLEET_KEEP`. A spend across a sighting counts its share inside (`shareIn`).
- K is stored with `v: 2` and its source (`fleet` or `ledger`); a K without `v: 2` is not read, so the bad $5.81 left at once. Until a new K, /pace shows dollars an hour (the existing `speedUsd` row).
- `paceNow`: `toLimit` only before the reset, else `lastsReset`; `toBudget` only before the budget's day ends (`Budget.end`: midnight, or the reset if sooner), else `lastsDay`; `toEven` only before the reset; `toWeek` dropped when the limit lasts. Words: `todayLasts`, `limitLasts`, `lineLasts` in both languages.
- The setting for mode В is the existing option `ledger`: on, K comes from the ledger once it covers the whole window; off, or until then, from the five hours. Its /config description says so now.

**Not done.** K over five hours stays noisy (a point or two between sightings, nights thin). Sessions running headless spend without a fleet record or a ledger, so K reads low by their share either way.

**Checked.** pace-band 308/308 on 2.1.332 and 2.1.331 (six new); reverse: on the old `pace.ts`, `register.tsx`, `words.ts` five of them red. Line 91/91, `validate --strict`, `tsc`. `version-gate.sh 2.1.332 2.1.331` green.

**Why «ниже графика», yet «кончится раньше сброса».** Both true: 69 used at 70.5 % of the week is the past; the forecast is the last 72 hours' 0.72 %/h against the even line's 0.595 — the 1.5 points of cushion go in 12 h, the 31 left in 43 h of 49.5.

## 2026-11-28 — pace-band 0.21.1: the line's week from the fleet's freshest reading (owner 1534 А)

**Seen.** The owner, two screenshots side by side: /pace «расход 49 %», the line `Н:55%` (left, so 45 used). The line was right about what it had: the payload holds this session's last answer. The session opened at 15:29 and idled seven hours; by the mod's store the week stood at 45 from 14:36 to 16:32 and at 49 from 22:14. `statusline.sh` fed 49 prints `Н:51%`. The `⚡` beside it was fresh (the fleet's file), so one line mixed a seven-hour-old figure with a live one, and nothing told them apart.

**Done (1534 А).**
- The mod writes `<tmp>/pace-band-week.txt`, `<epoch s of the reading>|<used %>|<resets at, epoch s>`, from the store (`pace:seven_day`), not the session's atom: the store keeps the highest reading of every session (`withReading`), so a session that has not heard of the latest cannot write the week back down. At `session.start`, after each `rateLimits` measure, on each refresh tick; only when the text changes; interactive sessions only.
- The line (`fresh_week`): same window (resets within 60 s) — the higher of the payload and the file, use only grows within a window; a later window than the payload's while not past — the file's figure and reset; anything else, or no payload week — the payload as before. Builtins only, no process.
- No new words and no setting: the README never named the speed file either.

**Checked.** `tests/run.sh` 91/91 (46j–46n new: higher, lower, next window, past window, not numbers); reverse — without the `fresh_week` call 46j and 46l go red. pace-band 302/302 on 2.1.332 and 2.1.331 (three new: the file, a lower idle reading does not lower it, none headless). `version-gate.sh 2.1.332 2.1.331` green.

**Bit us.** A fresh worktree has no mod types (ignored by git): the gate stops RED until `.claude-plugin/types` is copied from the main working copy, for each mod.

## 2026-11-27 — CANI at `/restart`: eight letters never committed to the pool; `scripts/command-look.py`

**Pushed.** The owner pushed `7357a1c`: `origin/main` = `7357a1c` by `git ls-remote`. pace-band 0.21.0 is in the catalog.

**Found.** `git status` of the pool: this project's letter to the Redaktsiya (27.11) untracked, seven closings of 08–25.11 modified and never committed. The Redaktsiya read the letter from disk, so nothing looked wrong. All eight committed by name (pool `cee8b53a`). `ready_to_clear.py` checks `chronicle/<project>/` only: letters were left out on purpose.

**Bit us.**
- `pool-add-guard.py` refused `git add -A` in the worktree: a pool path stood in another part of the same command. This is the 26.11 class in a form without a heredoc.
- A receipt «письмо закрыто» went to the Redaktsiya in the same turn as the refused call. The letter stayed open for a few minutes.
- The built-in check refused a heredoc holding `${…}`/`$$` twice. The second time, the heredoc was writing the memory about the first. Fix: Write/Edit, or a script file.

**Done.**
- Letter to the hub `exchange/2026-11-27__claude-code-statusline__to__hub__cani-27-11.md`. It has three ledger rows and step −1 over six entries. It also has a per-part `v_pule`, checked on a copy (the case of the day goes from refused to passing; `test-pool-add-guard.py` agrees on both versions). The last item is a narrow `ready_to_clear` check: refuse on untracked letters of the project.
- Memory: `pool-letters-commit.md`, `edit-sources-by-script-file.md`; `knock-is-address-and-receipt.md` extended.
- `scripts/command-look.py`: the live probe of a slash command (pty + pyte screen, `/pace` by default) moved from the scratchpad into the project. Run on the live copy: `/pace` drawn, exit 0.

**Seen live with it** (the owner's real week): `now 1.9%/h (2.9× the 0.65%/h allowance)`, `used 10% today out of a 16% daily budget · 3h more at this pace`, the band `at this pace, today's budget runs out in 3h`, the line `⚡1.9%/h 2.9× · 3h left today`.

## 2026-11-27 — pace-band 0.21.0: pace now — the speed of the work going on, how long such work lasts, the daily budget (owner «1423 В (как расширенный режим)», «1424 Б в строке, А и В строками в /pace», «1437 Б»), in `main` (squash of branch `pace-speed`)

**Why.** The owner: «я сейчас сел работать … это может продлиться час, два, три — усреднение не покажет», and «в начале срока я работаю интенсивно и могу опережать время». Asked: how long can I work at this pace before the overspend starts.

**Analysis (`docs/PACE-SPEED-DESIGN.md`).** 30 days of transcripts (Claude Code keeps no more): 1% of the week ≈ $27.1 at list price, residual under 0.43% on all 19 ticks of the week; work in runs (1.3 h median, 2.4 h p90, 84% of spend); reset days the heaviest. The band's "runs out" used the last ≤90 min: 20.5 points off the end of the week on average, the worst of seven tried; the 72-hour rate 9.5.

**What.**
- The weekly forecast on its usual rate, 72 h (into the ended window, now kept as `pace:<kind>:prev`), with a range by the day of the window (±11/8/6); the window's average where the readings do not reach back, said so.
- Pace now from the fleet's records: the run (spend with no 20-min gap, ≤3 h), its speed at K dollars a point (K measured against the week's ticks, kept as `pace:k`); the allowance; hours of such work to today's budget (the line), the even line, the week at the usual rate after it, the limit (`/pace`); today against the daily budget; last week at this point; two charts, the week and the last 24 h.
- The band: today's budget spent, or within 3 h of such work, while a run is on.
- The line: `⚡1.4%/h 2× · 4h left today` after the week while the fleet outpaces the week; the mod writes `<tmp>/pace-band-speed.txt`, the line shows it under 2 min old (`STATUSLINE_SHOW_SPEED`).
- The extended mode, option `ledger` (off): every interactive session's spend by the hour in its own file, `<config>/pace-band/ledger/<yyyy-mm>/<session>.json`; the usual rate, K and the hour chart from it where it reaches.

**Bit us.**
- A reading of an older window started the new window's history over: an idle session answers with the old window right after a reset. Now stale.
- The usual rate read 0 with no readings 72 h back (the first reading stood for the whole past): the pane said "~30% at reset" for a week half gone at 30.
- `usedAt` took a history whose first reading sat at the window's start for one begun late.
- The temporary directory holds 1,432 entries: the fleet is read at most every 30 s while /pace is closed.
- The test kit has no `toBeCloseTo`, and its clock moves through `mock.clock(...)`'s handle, not `$.clock`.
- Ten old pane tests held the 90-min weekly forecast: rewritten to the new meaning ("a run of work does not run the week out"), not loosened.

**Checked.** `version-gate.sh 2.1.332 2.1.331` green: line 86/86, pace-band 299/299 on both, report-check 11/11, `validate --strict`, `tsc`. Reverse: the budget band's threshold, the weekly forecast's usual rate, the line's 2-minute freshness, the ledger forced on — each red. On the owner's real week and fleet (a throwaway test, removed): `now 2.4%/h, ×3.5 the allowance of 0.67%/h`, `today 7.1% of the daily budget 16% · 4h more of such work`, `the even line in 5h · the week lasts 14h · the limit in 1d 9h`.

**Texts.** Every word the owner or a user reads went through the Redaktsiya, two rounds (letter `exchange/2026-11-27__claude-code-statusline__to__Redaktsiya-tsgs__pace-now-words.md`, closed): en/ru words, README rows, the catalog description and the `ledger` option; Я-85 (a no-break space before `%`) over every Russian word with a percent.

**Live probe (owner «1437 Б»).** An interactive claude in a pty with the branch's mod (`CLAUDE_CODE_PLUGIN_DIRS`, `--setting-sources project,local`, no prompt to the model), `/pace` typed, the screen read through pyte at 150×75. The line drew `⚡`; the three "how long" figures joined in one row outgrew the pane — now a row each (`3d882c9`).

**Merged.** `version-gate.sh 2.1.332 2.1.331` green on the branch tip `3d882c9` right before the squash (line 86/86, pace-band 299/299 on both, report-check 11/11, `validate --strict`, `tsc`). The line changes at once in every session; the new `/pace` after `/reload-plugins` or in a new session. Not pushed — the owner's move.

## 2026-11-25 — probe: the line drawn by the mod where no `statusLine` command is set (owner «1329 А»), on branch `mod-draws-line`

**Why.** Step 2 of «1312 В»: a first install from the catalog shows the line with no `settings.json` edit. Prior-art and design first («1324 А»): `docs/PRIOR-ART.md` (update 25.11), `docs/MOD-LINE-DESIGN.md`. A plugin cannot set `statusLine` itself (binary 2.1.332 takes only `agent` and `subagentStatusLine` from a plugin), so the mod's `StatusLine` row is the only way. The owner chose A: the mod runs `statusline.sh`, one source of the line's look.

**What.**
- On 2.1.332+, interactive, terminal, and no `statusLine` command in the settings (settled at session start, atom `ownLineOn`), the mod builds the payload from its own reads (`$.session.usage/info/model/cwd/root/id`, the main loop's model id and effort from `turn.step`) and runs `bash statusline.sh` with it on stdin (`$.process.run`, 10 s), at session start, after each main-loop turn and on the refresh timer. The output goes to the atom `ownLineText`; the `StatusLine` hook draws it through `text` where the engine's `text` is null and the row is not managed. The last turn still goes on the row as in 0.19.0.
- The script: the installed `pace-statusline` (a user-scope install first, as `scripts/launch.sh`), else the clone two folders above the mod (`CLAUDE_PLUGIN_ROOT`).
- Not in the mod API, so not in the payload, so the line leaves their blocks out: the prompt cache (hit, expiry, miss cause), the session name after `/rename`, the PR, thinking `✦` (`grep -c` over the three `index.d.ts`, 25.11).
- `$.session.model()` answers the id (`claude-opus-5-5`, live): `displayName()` in `rows.ts` spells it as the engine does (`Opus 5.5`, `Opus 5 (1M context)`).
- A module-level lock (`lineRunning`) was dropped: a call left pending by an earlier test kept it set and swallowed the next run; in a session a hung run would have muted the line for its timeout. Two runs at once do no harm.
- The test engine needs `command.register` answered, or `session.start` is skipped and "no run" cases pass with nothing checked: caught by the first red run.
- `plugin test` 241/241 on 2.1.332 and 2.1.331, `tsc` clean. Reverse: the settings check off → "a statusLine command in the settings" red; the `isManaged` check off → "a managed command" red.
- Live (`scripts/screen-look.py`, no prompt sent): 2.1.332, no command → `[Opus 5.5] | 0% (0/1000K) | ⏱ 0м | kitA`; with `echo probe line` → `probe line` alone; 2.1.331 → no line, no error.

**Then, owner «1332 А» (take it to release 0.20.0).**
- Before the session's first request its own limits are absent: the payload takes the last reading any session stored (`pace:<kind>` in `$.store`, the band's history) while its window runs; an ended window is left out; the session's own reading wins.
- The context and the limits are measured after the turn ends (`session.measure`), so the line runs again then: the first live turn showed `0%` and `⚡auto` until it did.
- Live, one turn (`docs/drafts/agentrow-probe/bin/drive.py`, Sonnet, `--effort low`, no command): before the turn `[Sonnet 5.5](≠opus) | ⚡auto | ▱▱▱▱▱▱ 0% (0/1000K) | Н:97% | ⏱ 0м` (the week from the store); after it `low(≠high) | ▱▱▱▱▱▱ 5% (50K/1000K) | Н:97%` and `kitT2 | last turn 1s · $+0.00` on the second row. The payloads were logged by a temporary `PROBE_LOG` write, taken out after.
- `plugin test` 244/244 on 2.1.332 and 2.1.331, `tsc` clean. Reverse: the run after `session.measure` taken out → "a measurement of the context after the turn" red.
- The timer path is the same `runOwnLine` from `refreshNow`; not seen live.
- README (`README.md:110`, `README.ru.md:110`, `experiments/statusline-band/README.md:58`): the Redaktsiya's text (letter `exchange/2026-11-25__claude-code-statusline__to__Redaktsiya-tsgs__readme-line-without-setup.md`, answered 25.11). Its three questions settled from the code: "while pace-band is on" kept (no mod, no line); the whole `✎` block is gone without setup, not only a `/rename` name — `statusline.sh:202, 666` read `session_name` from the payload alone; the next paragraph narrowed to "A plugin cannot write `statusLine` itself", the Redaktsiya's wording.
- Squashed into `main` as pace-band 0.20.0. Pushed by the owner 26.11: `origin/main` = `741c74d` by `git ls-remote` — in the catalog.

## 2026-11-25 — CANI at `/restart` (second): the fleet census missed its own session

**Why.** Three signs: the PreToolUse guard refused an unquoted `--include=*.ts` (zsh); the Stop hook returned a reply with `!git push` inside a paragraph; the census before the 2.1.332 letter counted 11 sessions, all on 2.1.331, while this one ran 2.1.332 — the letter said "none on 2.1.332", the owner was told "this session is on 2.1.331". The first two are guards doing their job.

**What.**
- Root: macOS `pgrep` leaves out the caller's ancestors by default (`-a` keeps them); the Claude session is an ancestor of its own Bash command (`pgrep -x claude | grep -c "^$PPID$"` → 0, `comm` is `claude`). The negative claim was not checked against the known count (`ListAgents`: 11 peers + this one).
- `scripts/fleet-versions.sh`: `ps` for the processes, `lsof` for the binary, a count, and this session on its own line; not in the census → RED, exit 1. Reverse run: with `pgrep -x claude` → 11 sessions, RED, exit 1; with `ps` → 12, this session on 2.1.332.
- Memory `fleet-census-not-pgrep.md`. Ledger row entered by the hub 25.11 (`exchange/2026-11-25__claude-code-statusline__to__hub__cani-25-11-vtoroy.md`, answered).

## 2026-11-25 — pace-band 0.19.0: the last turn on the StatusLine row (owner «1312 В»), on branch `row-turn`

**Why.** The owner chose the long path: a line the mod draws itself, so a first install from the catalog needs no `settings.json` edit. First step, in their words: move the last turn's cost off the temporary file onto the new row, the line script staying for older Claude Code.

**What.** Branch `row-turn` (`1b1174f`, on top of the probe branch; the probe's pace figure is taken out — it repeated the line's ⇡).
- In a terminal on 2.1.332+, the mod puts the last turn on the status line row: after the command's last line, ` | ` and dim, as the line drew it; dropped first when it does not fit `columns` (the line's rank 9, `statusline.sh:813`); the whole row where no command draws.
- The file `pace-band-turn-<session>.txt` stays, holding an empty line: the line writes its fleet record for `/pace` only when that file exists (`statusline.sh:766`). The line needs no change: an empty turn prints nothing.
- Settled at session start: `$.session.version()` (present on 2.1.329 and 2.1.331 too) ≥ 2.1.332, `surface === 'terminal'`, interactive, and `STATUSLINE_SHOW_TURN` on — read as the line reads it, the config file over the environment. Otherwise the file carries the turn as before.
- A render hook may not write state: "state.set: denied: it was made while ui.render is being dispatched, and drawing is pure" (found by a first try that set `rowDrawn` inside the hook). Hence the start-time decision.
- A `Text` in the test engine takes no escape sequence: the stand-in engine draws them as ⎋.
- `plugin test` 232/232 on 2.1.332 and 2.1.331; reverse runs red (the floor at 2.1.333: 5 fail; `STATUSLINE_SHOW_TURN` ignored: 4 fail). `version-gate.sh 2.1.332 2.1.331` green. Live (`docs/drafts/agentrow-probe/bin/drive.py`, one sonnet turn, the owner's `statusline.sh`): `kitC | git:(probe-statusline-render) | last turn 2s · $+0.11`, the turn file `"\n"`.
- The mod README's paragraph (`experiments/statusline-band/README.md:40`) rewritten, sent to the Redaktsiya: `exchange/2026-11-25__claude-code-statusline__to__Redaktsiya-tsgs__readme-pace-band-turn-row.md`, knocked.
- The main working copy is on `row-turn` (the owner: «сделай версию, которая будет работать у меня локально»). No upstream: a bare `git push` fails.

**Next.** The Redaktsiya's answer → its text into the README → squash `row-turn` into `main` → the owner's push. Then the next step of В: the line drawn by the mod where no `statusLine` command is set.

## 2026-11-25 — probe: pace-band on the `StatusLine` row (owner «1309 Б»), not in `main`

**Why.** 2.1.332 lets a mod rewrite the status line row (DEVLOG below). The owner asked for a probe, nothing released: does the row take the band's figure, and what does an older engine do.

**What.** Branch `probe-statusline-render` (`ba78138`), worktree `scratchpad/wt-statusline-probe` of this session.
- A `ui.render{component=StatusLine}` hook: the figure per window (`7d ⇣17`, `5h ⇡+12`) at the end of a `statusLine` command's output, or as the row where no command draws. `// @ts-ignore` and a local `StatusLineProps`, as with `AgentRow` (the types follow the last engine to load the mod).
- `plugin test` 221/221 on 2.1.332 and on 2.1.331. Reverse run: a broken expectation is red on 2.1.332; on 2.1.331 the mount throws "is not a component", the cases check nothing, the rest pass.
- `validate --strict`: passes on 2.1.332; on 2.1.331 one warning, "no component is named StatusLine, so it never runs" (strict fails; the same as `AgentRow` on 2.1.325). `tsc` clean on the 2.1.332 types.
- Live, `scripts/screen-look.py` on the branch (an interactive claude in a pty, `--setting-sources project,local`, no prompt sent, so no tokens): 2.1.332 with no command → `7d ⇣17` under the prompt, no ⚠ and no mod name in front; with `echo 'probe line'` → `probe line · 7d ⇣17`; 2.1.331 with the command → `probe line`, nothing else, no error. Figures come from the shared store, before any turn.

**What it means.**
- Older engines skip it silently, so the owner's 20.11 requirement holds: the same mod installs and works on old Claude Code.
- The mod's own row has no ⚠ and no mod name. That prefix was why the last turn's cost reaches the line through a temp file (`register.tsx`, `turnFile`). On 2.1.332+ the cost could go straight onto the line's row.
- With the line installed, the figure repeats the line's own ⇡: in a release the row should carry only what the line lacks, or draw only where no command draws. Question 1312.

## 2026-11-25 — Claude Code 2.1.332 checked: nothing to change; a `StatusLine` render for mods; one fleet trap to the hub

**Why.** 2.1.332 installed; the 2.1.332 check was left half done in the CANI entry below (gate green, changelog and mod API not read).

**What.**
- `python3 -I scripts/mod-api-diff.py 2.1.331 2.1.332`: 120 changed declaration lines, additions only. `SessionRateLimit.kind` the same (`five_hour seven_day spend_limit`). Nothing in either mod uses what changed; the changelog fix for `turn.step` ("user-cancel" shown as an error on interrupt) touches only `agents.test.ts`, which drives `turn.step` itself.
- New for this project: `ui.render` for `component: "StatusLine"` (`text`, `isManaged`, `isWorking`, `maxRows` up to 5, `columns`). It is asked whether or not the settings name a `statusLine` command. A hook can rewrite `text`, hide the row or draw its own Box/Text/Link; terminal only. So a mod can add to the line's row, or draw a status line with no `statusLine` setting at all. Not built: the owner's 20.11 requirement (a first install from GitHub works on old Claude Code) and the fleet on 2.1.331 (`lsof`) stand in the way; question 1309.
- Also new: `ui.tip`, `ui.offer`; context breakdown fields (`systemTools`, `messageBreakdown`, `modelLabel`…); tool flags (`isReadOnly`, `isDestructive`…); `fs.stat`, `fs.exists`; `PreSkillShellCommand` hook input.
- Opus 4.5 retires from the API 22.01.2027: in this project only label tables (`hooks/rows.ts:69`, `subagent-statusline.sh:164`), nothing to change.
- To the hub: `exchange/2026-11-25__claude-code-statusline__to__hub__cc-2-1-332-flot.md` (asks: info) — `PreSkillShellCommand` in shared settings opens a dialog at start on 2.1.331 and older, the whole fleet is on 2.1.331; take 2.1.332 at the natural `/restart`. Knocked.
- `cc-watch.py --mark` not set: it is the hub's.

## 2026-11-25 — CANI at `/restart`: two tools instead of two recipes

**Why.** Two failed probe calls this session (a `git-subdir` source with `"path": "."` copied only the root's files; `marketplace add file://…repo.git` refused), both from a recipe in memory written for a plugin in a subfolder. The same class as 21.11 (the version check rebuilt from memory), so the step goes up from memory to a tool. And the gate went red in a fresh worktree on `tsc` for a reason of the place, not the code: the mod types are ignored by git.

**What.**
- `scripts/sandbox-install.sh <version> <plugin>…`: a fresh config without the fleet plugin dirs, the catalog from a clone of the committed HEAD. Checked: on 2.1.331 `pace-statusline` installs "(+ 1 optional dependency: pace-band)", on 2.1.330 the line alone. It does not measure `engines` (the clone folder is "Read from" directly), the header says so.
- `scripts/version-gate.sh` stops before `tsc` when a mod has no types, with the fix in the message. Reverse run: a worktree with the new script and no types → "RED — statusline-band has no mod types …", no `.js` left in `hooks/`; the main working copy → green.
- By the way: the gate is green on **2.1.332** (old 2.1.329). The rest of the 2.1.332 check (changelog, `mod-api-diff.py 2.1.331 2.1.332`) is not done yet.

**Not a step.** The Stop hook caught a `/clear` advice without `/restart` and `/cani` (24.11): the guard worked, nothing to add. The question number in RESUME was written before the reserve output (1254, real 1261), found and fixed by this session the same minute.

## 2026-11-25 — `optionalDependencies` probed in a sandbox (owner: «1252 Б»), not taken into `main`

**What.** A clone of `main` with `"optionalDependencies": ["pace-band", "report-check"]` in the root `.claude-plugin/plugin.json`, installed from fresh configs (`CLAUDE_CONFIG_DIR`, no fleet plugin dirs). Kit outside git: `scratchpad/optdep/` of session c7ce7884.

**Results.**
- 2.1.331: `plugin install pace-statusline@tsalkin` → "(+ 2 optional dependencies: pace-band, report-check)", all three enabled.
- 2.1.330 and 2.1.329: the field is ignored silently, only the line installs. `plugin validate` passes on all three (only the old "No version specified" warning).
- A mod can be removed on its own: after `uninstall report-check` and `disable pace-band`, `plugin update pace-statusline` keeps them out ("optional dependency left out: report-check@tsalkin (uninstalled or turned off earlier, install it by name to get it back)").
- **Existing users:** installed from the commit without the field, then the catalog moved: `plugin update pace-statusline` → "(+ 2 optional dependencies: pace-band, report-check)", both enabled. The background auto-update calls the same routine (`Plugin autoupdate: …` in the 2.1.331 code), so users on 2.1.331+ would get both mods at their next update without asking. The background path itself was not run.
- Not tested: the Anthropic plugin directory. The schema says bare names resolve against the declaring plugin's own marketplace and "one that cannot be installed is left out"; pace-band is not listed there.
- Probe trap: a `git-subdir` source with `"path": "."` copies only the root's files (no `.claude-plugin`), so the engine never saw the field. `marketplace add file://…repo.git` is refused ("Invalid marketplace source format"); a local clone folder as the marketplace works and keeps the relative sources.

**Then «1253 В»:** pace-band alone as an optional dependency (report-check changes what Claude reads in agents' reports, so it stays install-by-name). Branch `optional-pace-band`, `fc9ada6`: the field plus README paragraphs in both languages and the mod's README. Probed from the branch: 2.1.331 "(+ 1 optional dependency: pace-band)", 2.1.330 the line alone, an existing user's `plugin update` adds pace-band. Gate green in the worktree once the ignored `.claude-plugin/types/` were copied in (without them `tsc` is red and leaves `.js` files in `hooks/`). The README text went to the Redaktsiya before the merge (fleet rule 21.11). Then «1261 Б»: a Russian report-check section first (the Redaktsiya flagged it missing), proofread too; «1267 А»: squashed into `main` as `e70f238`. `plugin validate --strict .` of the root fails on `main` too ("No version specified"); the gate validates only the mod folders.

## 2026-11-24 — Claude Code 2.1.331 checked: nothing to change, nothing urgent for the hub

**Gate.** `bash scripts/version-gate.sh`: green on 2.1.331, old binary 2.1.329 (line 81/81, pace-band 217/217 on both, report-check 11/11 on both, `validate --strict` and `tsc` clean for both mods). The gate needed no step typed by hand.

**Mod API** (`python3 -I scripts/mod-api-diff.py 2.1.330 2.1.331`, 60 lines). New render components `BesidePrompt`/`BesidePromptList` (a slot beside the prompt: `maxColumns`, `floatRows`, `floatColumns`, `isWorking`) and `Underlay`/`UnderlayList`; `Beneath` regions with `isWindowFocused` and `isMotionReduced`; a `session.redact` event and `$.redact(text)`; `invalidate(event, { agentId })`; `tool.offer` can be invalidated. Nothing the mods call changed. `SessionRateLimit.kind` still `five_hour`, `seven_day`, `spend_limit`: no Fable window.

**Status line payload.** Keys around `exceeds_200k_tokens` the same as 2.1.330 (only `n_t` and an unrelated `tengu_cowork_shell_check` string nearby). The notes say nothing on `statusLine`, `subagentStatusLine` or `AgentRow`.

**Notes that touch this project.** Plugin manifests take `optionalDependencies` (a plugin that installs with the one listing it, and can be disabled on its own): `pace-statusline` could pull `pace-band` and `report-check` in one install. An idea for the owner, not taken. An interrupted plugin update no longer leaves a half-filled plugin folder (#102186). `BesidePrompt` is a possible home for a short pace figure; not taken.

**Fleet, checked here.** By `lsof`, 11 of 12 sessions already run 2.1.331 (one not read). Claude Opus 4.5 is deprecated on the API (retires 22.01.2027): the fleet's only mentions are the display lists in `subagent-statusline.sh:164` and `experiments/statusline-band/hooks/rows.ts:69`, harmless (`fleet-grep.sh`, 36 folders). No `PermissionDenied` hooks (its `retry: true` wording changed) and no `Agent(model:…)` rules in `~/.claude/settings.json`; no managed settings, so the 30.11 auto-update of managed marketplaces does not apply. The Stop-hook transcript fix (Claude Desktop) does not touch `waiting.py`: it reads `last_assistant_message`. Fixes worth having, already live: Workflow agents no longer leave background shells and MCP servers running; `/compact` no longer drops part of a summary that quotes XML tags. Nothing urgent, so no letter to the hub (as on 06.11); `--mark` is the hub's.

## 2026-11-22 — the version check as two scripts; CANI 21–22.11

**Why.** The 2.1.330 check was rebuilt by hand from this log, and it cost two rounds: plain `npx tsc` failed ("This is not the tsc command you are looking for"; the form `npx -p typescript tsc` has been here since 04.11), and the zstd unpacking of the mod API, described 19.11, was written again in the scratchpad. RESUME listed the steps as words, not commands.

**What.** `scripts/version-gate.sh` runs the whole gate: `tests/run.sh`, `plugin test` of both mods on the newest and the oldest installed binary, `validate --strict`, `tsc`. A mod below its own `engines["claude-code"]` floor is skipped on the old binary: a local folder loads regardless of the range, so report-check on 2.1.328 fails 7 of 11 by design. `scripts/mod-api-diff.py <old> <new>` prints the changed declaration lines and `SessionRateLimit.kind`. Reverse check: `STATUSLINE_SCRIPT=/usr/bin/true` → `RED — tests/run.sh`, exit 1. Green on 2.1.330 with 2.1.328 as the oldest (2.1.326 and 2.1.327 were removed overnight; by `lsof` the whole fleet is on 2.1.330 now).

**CANI 21–22.11** (self-started from `/restart`): two ledger rows to the hub by letter `2026-11-22__claude-code-statusline__to__hub__cani-21-22-11.md`. Besides the gate: a knock retold its letter (611 characters, `knock-guard.py` warned) and a reply knock from Redaktsiya-tsgs went without a receipt until the Stop hook held the turn. Memory: `knock-is-address-and-receipt.md`, `zsh-glob-no-match-aborts.md` (a zsh glob with no match aborts the whole compound command).

## 2026-11-21 — Claude Code 2.1.330 checked: nothing to change; settings, worktree and memory fixes to the hub

**Gate on 2.1.330.** Line 81/81 (`engine (2.1.330)` green), pace-band 217/217 on 2.1.330 and 2.1.326 (2.1.325 is no longer installed; 2.1.326 is now the oldest), report-check 11/11 on 2.1.330, `tsc` (`npx -p typescript tsc -p .`) clean for both mods on types "Written by Claude Code 2.1.330", `validate --strict` passed for both mod folders.

**Mod API, compared** (zstd frame "// Claude Code function hooks" from both binaries, script `scratchpad/modtypes.py`, `python3.15 -I`). Added: `vcs.*` hooks and `$.vcs` (`detect`, `diff`, `isolate`, `list`, `status`, `release`; marked "Experimental: may change") so a mod can serve version control other than Git, worktrees included; `onPress` and `onLinkPress` may now be async. Nothing the mods call changed. `SessionRateLimit.kind` still `five_hour`, `seven_day`, `spend_limit`: no Fable window.

**Status line payload.** The snake_case keys around `exceeds_200k_tokens` are the same in 2.1.329 and 2.1.330, except `plugins_sync_part_refused`, an unrelated plugin error code. From the notes: `claude plugin validate` no longer wrongly warns that an `AbovePrompt` hook never runs in VS Code (the band uses `AbovePrompt`, `register.tsx:856`); easel, a built-in chart mod, is new.

**To the hub** by letter `2026-11-21__claude-code-statusline__to__hub__cc-2-1-330-flot.md`, knocked. Decision asked: 2.1.330 at the natural `/restart` or earlier in the heaviest sessions. It fixes user settings lost when several processes save at once, `ExitWorktree` deleting a worktree another session works in, and Monitors keeping the earlier conversation in memory; 32 MB free, swap 89%. Info: `rm` aimed at the working folder now asks (refused where nobody can answer), `/loop` up to 30 days, skills with `model:` leave subagents on the session's model, the same-name agent choice is fixed. Checked here: no own `rm -rf` in the fleet's automation, no `model:` in `~/.claude/skills`, no project agent repeating a `~/.claude/agents` name. Sessions by `lsof`: 11 on 2.1.329, inbox-triage on 2.1.328, none on 2.1.330. `--mark` not set (the hub's).

## 2026-11-20 — report-check 0.1.0: the medium-agent note as its own mod, so pace-band stays installable on older Claude Code

**Why.** The owner chose «Б»: a note under a medium agent's report to check its negative claims with a command of your own (the global CLAUDE.md rule, now a mechanism). `agent.report` (2.1.329) lets a mod rewrite the report before the parent reads it. Then the owner set the constraint: "тот кто сейчас загрузит впервые мой мод из GitHub даже со старой версией Claude Code смог его использовать".

**Why not inside pace-band.**
- An engine before 2.1.329 refuses the whole module that hooks `agent.report` ("\"agent.report\" is not an event"): 136 of 223 red on 2.1.328.
- A plugin has one hooks module: two entries in `hooks.json` load none.
- A computed event name is refused on 2.1.328 and 2.1.329 alike ("the event name passed to on() is not a string literal").
- `engines` `>=2.1.329` on pace-band protects installed users: 2.1.328 `plugin update` says "Skipped — pace-band stays at 0.18.2". But it refuses a first install on an older client, which breaks the owner's constraint.

**What was built.** `experiments/report-check`, `engines` `>=2.1.329`, its own catalog entry.
- The level is taken from the agent's last request, else from the roster, else from the definition's `effort:`.
- The note is in pace-band's language when pace-band pins one, else in Claude Code's.
- Consumed, empty and unreadable reports pass through unchanged.

Sandbox: a probe marketplace with a `git-subdir` source over a bare repo and a fresh `CLAUDE_CONFIG_DIR`.
- On 2.1.328, pace-band 0.18.2 installs and passes 217/217. report-check is refused with "Run `claude update`".
- On 2.1.329, both install.

Gate:
- 11/11 on 2.1.329, `tsc` on 2.1.329 types, `validate --strict` for both mods, `tests/run.sh` 81/81.
- Squashed into main as `bf89f9f`. The owner pushed it (`origin/main` = `efb6e6e` by `git ls-remote`).

**Fleet.** The fleet loads mods from `CLAUDE_CODE_PLUGIN_DIRS`, which is split on `path.delimiter`, so `:` on macOS (read in the 2.1.329 binary). The hub prepared a `jq` line that adds the folder to the owner's settings and handed it to the owner. It will close the letter after a new session shows `[report-check]` under a `chitatel` report.

**Lesson (CANI 20.11).** Twice this session a question went out on a setting's property without reading the carrier:
- `onFailure` asked of the hub for three hooks that only advise;
- option «А» offered to the owner while `/pace` already names failed and stopped agents.

The version-check procedure in RESUME now reads the carrier first. Ledger rows went to the hub by letter `2026-11-20__claude-code-statusline__to__hub__cani-posylka-bez-nositelya.md`.

## 2026-11-20 — Claude Code 2.1.329 checked: nothing to change; memory and Code Mode guards to the hub

**Gate on 2.1.329.** Line 81/81 (`engine (2.1.329)` green), mod 217/217 on 2.1.329 and 2.1.325, `tsc` clean on types "Written by Claude Code 2.1.329", `claude plugin validate --strict experiments/statusline-band` passed. `validate --strict .` (the repo root) fails on "No version specified" in `.claude-plugin/plugin.json`, the same on 2.1.328: not a regression, and the gate has always been the mod folder.

**Mod API, compared** (zstd frames from both binaries, as 19.11). Added: the `agent.report` hook (a mod sees an agent's report before the waiting loop and may rewrite `text`; `status` `completed|failed|stopped`; a `review` field), `refusal: 'unanswered'`, theme ambience, cues and fills. Nothing the mod calls changed. `SessionRateLimit` still `five_hour`, `seven_day`, `spend_limit`; issue #101847 open, no comment after the owner's of 18.11.

**Status line payload.** The code around `exceeds_200k_tokens` holds the same snake_case keys in 2.1.328 and 2.1.329. From the notes: a status line script that never ends no longer freezes the prompt (ours ends); `autoCompactWindow` is now read from project settings in pre-warmed sessions; the line does not read `autoCompactWindow`, and the owner does not set it.

**Held idea:** `agent.report` could let pace-band stamp failed or stopped agents in `/pace`, or let a fleet mod append the "check negative claims" reminder to a medium agent's report. Not built; the owner's call.

**To the hub** by letter `2026-11-20__claude-code-statusline__to__hub__cc-2-1-329-flot.md`, knocked: (1) 2.1.329 at the natural `/restart`, earlier for the heaviest sessions (memory leak fixes; 31 MB free, swap 84%); (2) in Code Mode an erroring PreToolUse hook no longer refuses: seven guards carry `onFailure: block`, three do not (`gsd-prompt-guard.js`, `gsd-read-guard.js`, `knock-guard.py`). Sessions by `lsof`: eight on 2.1.328, chitometr and maximtsalkin-site on 2.1.327. `--mark` not set (the hub's).

**Answer, same day** (letter closed): the early restart is the owner's, asked by the hub in its chat; no `onFailure`: all three hooks only warn by design (`Advisory (does not block)` in the gsd headers, "ПРЕДУПРЕЖДЕНИЕ, не отказ" in `knock-guard.py`; no `exit(2)` or `deny` in any, checked here), so `block` would turn a crashed adviser into a refusal. `--mark 2.1.329` set by the hub. Lesson: before asking for `onFailure`, read the hook's header for whether it refuses at all.

## 2026-11-19 — Claude Code 2.1.328 checked: nothing to change; a Code Mode hook question to the hub

**Gate on 2.1.328.** Line 81/81 (`engine (2.1.328)` green), mod 217/217 on 2.1.328 and 2.1.325, `tsc` clean on types "Written by Claude Code 2.1.328", `validate --strict` passed.

**Mod API, compared.** The 2.1.327 and 2.1.328 declarations unpacked from the binaries (`python3.15 -I`, `compression.zstd`, scanning for zstd frames, the frame that starts "// Claude Code function hooks"). Additions only: the `tool.offer` hook and `$.tool.offer`, `$.session.machine`, `PluginHosts`, `NextOrigin` (`hookOwner`, `isOrganizations`). Nothing the mod calls changed. `SessionRateLimit.kind` still `five_hour`, `seven_day`, `spend_limit`: no Fable window; issue #101847 open, no new comment since the owner's of 18.11.

**For the line and the mod, from the notes.** Subagent token counts no longer count a retried reply twice (the agents' share gets more exact); a plugin's toast no longer shows another plugin's text; a mod saved just after a turn began no longer reloads mid-turn. Subagent progress summaries in the terminal are now written by the small fast model. Nothing to change.

**To the hub** by letter `2026-11-19__claude-code-statusline__to__hub__cc-2-1-328-flot.md`, knocked: 2.1.328 at the natural `/restart` (secret masking no longer crashes near out of memory; auto-compaction rebuilds the system prompt; zsh `=` words). A hypothesis, not tested: until 2.1.328 Code Mode ran `UserPromptSubmit` hooks on scripts' output, and `deploy-gate.py prompt` marks consent on a message that starts with `/deploy`; a reverse check is the hub's. `--mark` not set (the hub's).

**Answer, same day** (pool `74d87907`): 2.1.328 at the natural `/restart`. The `/deploy` hypothesis repeated our own finding of 15.11 (`2026-11-15__claude-code-statusline__to__hub__code-mode-zamer.md`, point 3(a)), already fixed by the hub (`deploy-gate.py:265` takes consent only with `source` absent, empty or `user`; `~/.claude` `6916fa5`, both checked by this session). Lesson: before a letter on a hook, grep the pool for the hook's name.

## 2026-11-18 (midday) — no 5-hour limit: the line shows the week alone, `/pace` drops a window past its reset

**Trigger.** Owner, 18.11: the Claude app no longer shows the 5-hour limit, only the weekly one and Fable's.

**Cause.** On 30.10 Max 20x became Ultra; a verified Ultra account has no 5-hour limit, only a weekly one for all models and a separate weekly one for Fable (support.claude.com, "What is the Ultra plan?", "How do usage and length limits work?"). The mod's store holds the last `five_hour` reading at 31.10 18:58 GMT+8; `seven_day` readings go on (18.11 11:24, 58 %).

**Broke here.**
- `statusline.sh` built the limits only when `five_hour` was there (`if [ -n "$rl_five_used" ]`), so since 31.10 the owner's line showed no limits at all, the week included. Seen with a fake payload: both windows give `Ч:94% 1ч46м Н:42% 1д0ч`, the week alone gave nothing.
- `/pace` kept drawing the stale 5-hour window: `5h  6% used · 100% elapsed · 94% under schedule … lasts to reset Tue 20:00` (the new test, red on 0.18.1).

**Decision.** Owner, 18.11: "Делай 1 — что бы если у аккаунта нет 5часового лимита — он не вводился."

**Fixed.**
- The line: with no `five_hour` and a `seven_day`, the weekly block alone (`W:25% 2d0h`, with its countdown and `⇡` when short). Cases `week-only`, `week-only-short`, both red on the old script. READMEs say so in the 5-hour row.
- pace-band 0.18.2: `forecasts()` leaves out a window past its reset, so `/pace`, the band, the hint and the notification never show one. A window that resets comes back with its next reading. Test `no 5-hour limit` in `refresh.test.ts`.
- Gate: line 81/81, mod 217/217 on 2.1.327 and 2.1.325, `tsc`, `validate --strict`.

**Not reachable.** The Fable weekly limit: Claude Code 2.1.327 puts only `five_hour`, `seven_day` (and a gateway's `spend_limit`) into the status line payload, and the mod's `SessionRateLimit` has the same kinds. Fable's window (`model_scoped`) reaches only `/usage`. Asked the same day (owner: "Делай 2", then "1"): no new issue, since #101847 (the mods API, "ideally the statusline" too) is open and the status line's own #89769 was closed by the stale bot on 23.10, #103033 as its duplicate. A comment with the Ultra argument and the 2.1.327 facts, plus a 👍, from the owner's account: https://github.com/anthropics/claude-code/issues/101847#issuecomment-6968424397.

**Also.** `tsc` in a fresh worktree has no types: Claude Code writes `.claude-plugin/types/` itself and git ignores it. Without them `tsc` errs on implicit `any` and emits `.js` next to the sources. Copy the types from the main working copy first.

## 2026-11-18 (restart) — CANI: a version check that never asked whether the engine still calls us

**Trigger.** Run by the session at `/restart`. The signs: the owner found what two version checks missed, and the Stop hook handed the turn back twice.

**Broke.** 2.1.323 removed `subagentStatusLine`, and the checks of 13.11 (2.1.323) and 14.11 (2.1.325) both wrote "nothing to change". The tests run the scripts directly, so they stayed green while Claude Code no longer called one of them. For about five days the sessions on those versions showed Claude Code's own agent rows, until the owner's screenshots of 18.11. Root: the check asked "does our code work", never "does the engine still run it". The notes were read for the line and the mod, and the line about the setting went by.

**Fixed now.**
- `scripts/check-engine.sh` reads the binary's strings. `statusLine` must be run; `subagentStatusLine` must be run, or `AgentRow` must be there for the mod. Exit 1 otherwise.
- The `engine` case in `tests/run.sh` runs it wherever Claude Code is installed. `STATUSLINE_ENGINE=2.1.325` gives a red case (78/79); 2.1.327 a green one (79/79).
- All installed versions were checked: 2.1.322 green, 2.1.323 and 2.1.325 red, 2.1.326 and 2.1.327 green.

**Also.**
- The Stop hook `waiting.py` caught, twice, a decision answered by number and not marked "✔ Решено". The guard worked.
- BSD sed with `\x1b` gave a false red: it neither strips ANSI codes nor leaves Cyrillic whole. Saved to project memory (`strip-ansi-not-bsd-sed`).
- The mods engine refused a module twice at load (an alias of `on`, `$.env.get` with a variable). `plugin test` caught both in the worktree.

**Previous entries.**
- 16.11 probe environment: worked (kits A–E).
- 23.10 shared mark: a case in its favour (`--mark` left to the hub).
- 17.10 single-suspect: mixed. The agent rows were separated; the bar glyphs were named "most likely" and marked unproven.

Ledger rows went to the hub by letter: `2026-11-18__claude-code-statusline__to__hub__cani-proverka-dvizhka.md`, knocked.

## 2026-11-18 (late night) — pace-band 0.18.1: one project hands its agent rows to the mod

**Decision.** Owner, 18.11: "3": try the mod's rows in one project first, through its local settings.

**Premise probed on 2.1.327.** In both probes the kit's `.claude/settings.json` holds the command, and the probe mod logs `body` and the merged setting.
- `kitD`, with `"subagentStatusLine": null` in `settings.local.json`: the merged setting still holds the command, the script ran (`body` arrived set), and the null unset nothing.
- `kitE`, with `{"type": "command", "command": ""}` there: the merged setting is the empty command, `body` never arrived set (three asks), and the mod's row was on screen.

**Change** (`b07bcc2`). `drawsRows()`: the setting counts only when its `command` is a non-empty string. New tests: the empty command makes the mod draw, and `drawsRows` cases. Mod 216/216 on 2.1.327 and 2.1.325, `tsc`, `validate --strict`, line 78/78. Reverse run: the empty-command test is red on 0.18.0's `register.tsx`. README in three places.

**Applied.** `/Users/maxipro/tsgs-projects/claude-code-statusline/.claude/settings.local.json` = `{"subagentStatusLine": {"type": "command", "command": ""}}`. The file was absent before, and it is ignored by the user's global git ignore. Only sessions of this project get the mod's rows. To undo, delete the file.

**Not yet:** the owner seeing the mod's rows in a session of this project.

## 2026-11-18 (night) — pace-band 0.18.0: the mod draws the agent rows where `subagentStatusLine` does not

**Decision.** Owner, 18.11: "1". The mod draws the rows only where no `subagentStatusLine` is set. The script stays, and the owner's settings are not touched.

**What changed** (`cdb2a1c`):
- `hooks/rows.ts` ports the jq program of `subagent-statusline.sh`: the name, the model and its check, the effort (the sent one wins) and its check against the definition, `CLAUDE_CODE_SUBAGENT_EFFORT`, `modelSettings` or the legacy `effortLevel`, the bar, tokens, sparkline, elapsed time and the task text cut to width. The `STATUSLINE_*` knobs come from the environment, not from `config.sh`. The language follows `STATUSLINE_LANG`, then the kit's option, then Claude Code's.
- `register.tsx` hooks `ui.render{component=AgentRow}`. When `body` arrives set, or the merged settings (`$.settings.read()`) hold `subagentStatusLine`, it passes. Otherwise it draws `body` from the props: `lastRequest.effort` is the sent effort, `columns` the width. Definitions are cached for 10 s.
- `parseDefinition` now reads `effort:` too.
- The word `inherit` (`inh`/`насл`) was added to both tables.

**Parity.** `tests/gen-rows-parity.py` runs the script over 38 scenarios mirroring `tests/run.sh` (104 rows): settings, definitions, env and the facts file. It writes `hooks/rows.parity.ts` with the raw inputs and the script's rows. `rows.test.ts` derives the context from those raw inputs, as the mod does, and compares byte for byte. All 38 matched on the first run. `tests/run.sh` gained `rows-parity`, which regenerates into a temp file and compares; changing one word in the script turns it red.

**What bit us.**
- The engine refuses a module that aliases `on` (`const onAgentRow = on`: "on is always on("<event>", hook)"), and one that calls `$.env.get` with a variable name (literals only: the engine lists what a module reads). Both are caught by `claude plugin test` at module load.
- The types of 2.1.325 have no `AgentRow`, and the types file follows whichever engine loaded the mod last. So the call carries `// @ts-ignore`, and the props are read through a local `AgentRowProps`. `tsc` was checked against both the 2.1.327 and the 2.1.325 declarations, the latter unpacked from the binary.
- On 2.1.325, `$.ui.mount` of `AgentRow` throws "is not a component". The hook tests treat that as nothing to check, so `plugin test` passes there too.

**Gate.**
- Mod 214/214 on 2.1.327 and 2.1.325; `tsc` on both engines' types.
- `validate --strict` passes on 2.1.327. 2.1.325 passes with one warning: AgentRow never runs there.
- Line 78/78.
- Reverse runs: the two drawing tests are red on 0.17.0's `register.tsx`; `rows-parity` is red after a word change in the script.
- Live: an isolated session (kit `docs/drafts/agentrow-probe/kitC`, no `subagentStatusLine`) showed `general-purpose · sonnet-5-5 ⚡inh · ▱▱▱▱ 0% 0 · 0s · Подождать 25 секунд`, then `⚡low · ▱▱▱▱ 4% 41K ▁█ · 5s`.

**Not yet:**
- In the owner's sessions nothing changes: `subagentStatusLine` is set, so the script's row stands.
- Removing the key would let the mod draw everywhere on 2.1.326+. That is the owner's call.
- Not pushed.

## 2026-11-18 (evening) — probe: a mod draws the subagent row (`AgentRow`)

**Decision.** Owner, 18.11: "3": probe before moving the rows into the mod.

**Kit.** `docs/drafts/agentrow-probe/`, outside git:
- `mod/` is a mod with one hook, `ui.render{component=AgentRow}`. It logs every ask to `$PROBE_LOG`. When `body` arrives unset, it draws `PROBE · <type> · <model> ⚡<effort or sent> · <tokens> tok / <window>`; otherwise it passes the body through.
- `bin/drive.py` is the pty driver of 15.11 with extra flags allowed.
- Two interactive sessions on 2.1.327: `--setting-sources project,local` (no pace-band, no fleet hooks), `--model sonnet --effort low`, `CLAUDE_CODE_PLUGIN_DIRS` set to the kit's mod. The prompt starts one `general-purpose` agent that runs `sleep 25`.
- Both kits sit under the trusted project folder. A scratch folder would stop at the trust dialog, and `subagentStatusLine` does not run without trust.

**A: no `subagentStatusLine`.**
- The hook was asked at the agent's start and again 5 s later; `body` arrived unset both times.
- On screen (pty log): `◯ PROBE · general-purpose · claude-sonnet-5-5 ⚡inh · 0 tok / 1000000`, then `… ⚡low · 41612 tok / 1000000`.
- So the mod's row replaces the engine's. The props carry what the script reads: `model`, `contextWindowSize`, `tokenCount`, `tokenSamples` and `columns` (74). They also carry `lastRequest.effort`, the effort actually sent ("low"), which the script gets only through pace-band's file.

**B: `subagentStatusLine` given by `--settings`.**
- The first ask came with `body` unset, and the mod's row was drawn for one frame.
- About 350 ms later the next ask brought the script's row as `body` (`general-purpose · sonnet-5-5 ⚡насл · ▱▱▱▱ 0% …`), and the screen showed it from then on.
- So "it arrives set where the person's settings already draw the row" holds only from the second ask. A mod that draws only when `body` is unset flashes its own row once beside the script.
- The script showed `⚡насл` while the agent ran at `low`: pace-band was not loaded, so the effort file was missing. The mod has the sent effort directly.

**For the move (option 2).** The mod can draw the whole row from its props. To avoid the one-frame flash it must not draw when `subagentStatusLine` is set: it can read the settings, or the setup can drop that key when the mod takes over. On 2.1.323–2.1.325 the script is not run at all, while the mod hook works on 2.1.326+ only (the `AgentRow` props are from 2.1.326). Not checked: the desktop and mobile surfaces, and rows of nested agents.

Cost: two sessions of about 16 s each on Sonnet 5.5 at low.

## 2026-11-18 (later) — two sessions, two lines: the fit bug, and `subagentStatusLine` gone in 2.1.323–2.1.325

**Context.** The owner sent two screenshots, yadro and tsalkin-ai, and asked why the line looks different. Both sessions run the same command from `~/.claude/settings.json`; neither project has its own status line settings.

**1. yadro: no GSD state and no last turn on line 2. Our bug, fixed (owner: "2").**
- yadro's `.planning/STATE.md` holds a status of ~150 columns.
- `fit` dropped the last turn first (rank 9), then the GSD state (rank 6), and never put the turn back, though it fit once the state was out.
- Reproduced with yadro's session id at `COLUMNS=145`: exactly the screenshot. The turn file was on disk.
- Fix (`9dbb1b8`): `fit` puts back dropped blocks that fit again, most important first (the reverse of the drop order). The GSD block of line 2, if still out, returns cut with `…` to the room left, at least 16 columns (`FIT_SHRINK_MIN`); less important blocks (higher rank) give way to it, and stay if that is not enough.
- Gate: line 77/77, with three new cases: `gsd-long-fit`, `gsd-long-yield`, `gsd-long-wide`. `fit-70` changed: it now keeps the session time, which fits once the cache block is out. Reverse run on the old script: `fit-70`, `gsd-long-fit` and `gsd-long-yield` are red.
- Checked under `/bin/bash` 3.2. 10 runs: 1.40 s before, 1.56 s after.
- Done in a worktree, fast-forwarded to `main`. yadro at 145 now reads `v1.0 · СЕССИЯ 17.11 — … следующ… | ⚑ M-012 +28 /49 | yadro | git:(main) | ход 48с · $+0.71`.

**2. tsalkin-ai: Claude Code's own subagent rows. Not our code: the engine.**
- tsalkin-ai runs 2.1.325, yadro 2.1.326 (`lsof`).
- The changelog of 2.1.323: "Removed the `subagentStatusLine` setting: subagent rows always use the default look".
- The code that runs the command ("Skipping subagentStatusLine execution", "its subagentStatusLine command will not run") is in the 2.1.322, 2.1.326 and 2.1.327 binaries and absent from 2.1.323 and 2.1.325 (`strings | grep -c`).
- 2.1.326 brought it back with a new string: "subagentStatusLine is deprecated in favor of mods and will stop working in a future release". The changelog of 2.1.326 does not say so.
- `subagent-statusline.sh` renders the same row in both projects' folders.
- **What bit us.** The checks of 2.1.323 and 2.1.325 said "nothing to change". The line's tests run the script directly, so they stayed green while Claude Code no longer called it. A version check should also ask whether the engine still runs the commands: the `strings` count above is the cheapest probe.
- **Ahead.** The rows have to move into the mod before Claude Code drops the setting for good. 2.1.326's mod API can rewrite an `AgentRow` (label, body, `isHidden`). To put to the owner.

**3. tsalkin-ai: the context bar drawn wide, eating the space before the %.** The script prints the same `▰▱` in both. Most likely 2.1.325's drawing: 2.1.326 "Fixed text being drawn out of place after … symbols … in terminals that draw them wider". Not proven beyond that; no other difference found.

Points 2 and 3 go away when tsalkin-ai restarts on 2.1.327 (its screen says "Restart to update"; the hub decided on the natural `/restart`).

## 2026-11-18 — Claude Code 2.1.327: nothing to change; fleet notes to the hub

**Context.** The owner asked what the new release changes, what the project could use, and to pass anything important and urgent to the hub. 2.1.327 is installed (`claude --version`).

**Gate on 2.1.327**, in the main working copy:
- line: 74/74;
- mod: 167/167 (`claude plugin test`);
- `tsc` clean against types "Written by Claude Code 2.1.327";
- `validate --strict` of the mod folder passed.

`validate --strict .` at the repo root fails on "No version specified" in `plugin.json` and the marketplace entry. It fails the same way under the 2.1.326 binary, so it is not new in this release.

**Mod API, compared.** The declarations ship inside the binary as a zstd asset (`claude-code.d.ts-*.txt.zst`); `strings` does not find them. Python 3.15's `compression.zstd` unpacked them from both binaries by scanning for zstd frames (839 frames; the file starts "// Claude Code function hooks"). The 2.1.326 → 2.1.327 diff has 65 lines, all in comments on plugin tiers (managed and unlisted plugins) and on `consent` for `$.tool.call`, which now counts only when the call answers a gesture on the plugin's own element. pace-band uses none of these. The extractor is in this session's scratch (`zx.py`); to repeat it, run it on two `~/.local/share/claude/versions/<v>` files and diff the results.

**Read for the line and the mod in the notes:**
- `$.model.complete`/`classify` at a usage limit now return the API's error at once. pace-band makes no such calls.
- Code Mode no longer refuses to start when a mod hooks tool calls. pace-band 0.16.0 already dropped its `agent.spawn` hook, and the roster now gives the model and effort, so nothing to win back.
- `/statusline` with `CLAUDE_CONFIG_DIR` now writes to the right folder. The README's install path is not affected.
- Subagents: a resumed agent no longer takes a sibling's model or effort, and the first agent on a model waits up to 1.5 s for that model's settings. Before this, such an agent could start without its `modelSettings`, at the wrong level. The 0.17.0 rows show the effort actually sent, so they will show this fix once it is seen live.
- Agent teammates on another model now compact at their own context limit. The subagent rows take their figures from the payload, so nothing changes here.

**For the fleet.** Sent by letter to the hub: `2026-11-18__claude-code-statusline__to__hub__cc-2-1-327-flot.md`, knocked. Nothing urgent.
- **Versions** (`lsof`). On 2.1.325: owners-code, Redaktsiya-tsgs, tsalkin-ai, zoom-pipeline. On 2.1.326: hub, Grow, maximtsalkin-site, tsgs-tunnel, yadro. Recommended: take 2.1.327 at the natural `/restart`, keep the floor.
- **Early shell start.** The shell profile can now run before the first Bash command is approved (`CLAUDE_CODE_DISABLE_SHELL_HEAD_START`). Recommended: keep it.
- **Auto mode.** The next release removes the billed classifier fallback. The fleet's transcripts of the last 7 days hold no such notice.
- **`/status`** now lists broken agent, skill and command files, and hook matchers that never match.
- **Symbolic links.** Seven project folders are links. Reading through one works on 2.1.327; writing through one was not checked.

The hub's `cc-watch.py --mark` not touched.

## 2026-11-17 (later) — pace-band 0.17.0: the agent rows show the effort actually sent

**Decision.** Owner, 17.11: "1". The choice was to move the agent rows onto what Claude Code 2.1.326 now reports per agent.

**Premise, checked in the 2.1.326 binary.** `$.agent.list()` builds each entry from the same task record that feeds the line's subagent rows: `QBe` gives `id: e.agentId`, and `model`/`effort` come from the task. A local agent's task is registered under its agent id (`_y(e,"local_agent",…)` with `agentId: e`). So the mod's agent id and the rows' task `id` are one key. The rows' payload carries `effort: qt.effort`, the level set, and none when the agent inherits. What a request actually carried is only in the mod API (`lastRequest.effort`). That a live engine fills `lastRequest` and `cost` was not observed: it is read from the types and the code path only.

**What changed:**
- **Mod, `/pace`.** An agent row reads `type · family ⚡effort · status · $cost`. The effort is the last request's, and the cost is the agent's `cost.usd` as `/cost` counts it. Before 2.1.326 the row falls back to the first request's model and the tokens of its ended turns, as in 0.16.0.
- **Mod, file for the line.** After each request of an agent (`turn.step`, once answered), an interactive session writes `<tmp>/pace-band-agents-<session>.json`: `{"<agent id>": {"model", "effort"}}`. It writes only when the content changed. A headless session, or an engine before 2.1.326, writes nothing.
- **Line, `subagent-statusline.sh`.** It reads that file by the payload's `session_id`. The effort it shows and checks is the one sent, which gives an inherited agent (`⚡inh`) its real level. A missing or broken file, an entry that is not an object, or an entry with no effort changes nothing.

**Gate.** Mod 167/167 (6 new), `tsc`, `validate --strict`; line 74/74 (2 new). Reverse runs:
- the two mod behaviour tests are red on 0.16.0's `register.tsx`;
- `subagents-facts` is red on the old `subagent-statusline.sh`.

**What bit us:**
- An apostrophe in a comment inside the single-quoted jq program ("agent's") closed the quote. The rows went silent, 7 cases red. The program's comments must not hold `'`.
- `objects` in a jq binding turns a non-object into an empty stream, which drops the whole row; replaced with `if type == "object"`.
- A heredoc append was stopped by Claude Code's removal guard ("can't be sure it read this command"); `Edit` did the same change.
- After the fast-forward, `tsc` in the main working copy went red on `lastRequest` and `cost`: within minutes a session on 2.1.325 had rewritten the gitignored types file ("Written by Claude Code 2.1.325"), and another rewrote it back. The types follow whichever Claude Code loaded the mod last, and nine of the owner's sessions still run 2.1.325. So the module reads the new fields through a local `RosterExtras` type, and the test fakes are asserted, not declared. Checked under both: `claude plugin validate --strict` and `~/.local/share/claude/versions/2.1.325 plugin validate --strict` both pass (the old binary checks against its own built-in types and writes no file), and `plugin test` passes 167/167 on both engines.

**Not yet:** seen live. The first agent in the owner's session will show it: `⚡<level>` in place of `⚡inh` on the agent rows, and `$` in `/pace`.

## 2026-11-17 — Claude Code 2.1.326: test fakes catch up with `AgentInfo`; the roster now carries each agent's model and effort

**Context.** The owner asked what the new release changes, what the project could use, and to pass anything important and urgent to the hub. 2.1.326 is installed (`claude --version`, binary of 17.11 06:11 GMT+8).

**Gate on 2.1.326.** First run in the main working copy: line 72/72, mod 161/161, but `tsc` and `validate --strict` red. Both failed on the same thing: `AgentInfo` in the types "Written by Claude Code 2.1.326" gained eight required fields (`kind`, `taskStatus`, `label`, `startTime`, `cwd`, `tokenCount`, `tokenSamples`, `hasRow`). The two roster fakes in `hooks/agents.test.ts` lacked them. The mod reads none of these fields. Fixed with an `agentInfo()` helper that fills defaults. After the fix: line 72/72, mod 161/161, `tsc` clean, `validate --strict` passed (only the known `ICON_MISSING` directory warning).

**What bit us.** `Edit` on `experiments/statusline-band/hooks/agents.test.ts` in the main working copy failed in auto mode: "classifier gave no verdict … hard failure". It is not a prompt, and a retry gets the same answer. The same edit in a worktree went through. This matches 2.1.326's "Changed edits in a session's mods folder to ask more often": the folder is in `CLAUDE_CODE_PLUGIN_DIRS`. So in auto mode the mod can now only be edited in a worktree, which was the rule anyway.

**New in the mod API, not in the notes.** `$.agent.list()` now gives, per agent: `model`, `effort` (the definition's or the call's, absent when it takes the session's), `lastRequest` (with the `effort` the request actually carried), `contextWindowSize`, `tokenCount`, `tokenSamples`, `usage` and `cost`. `tokenSamples` and `contextWindowSize` are absent from the 2.1.325 binary (`strings | grep -c`). pace-band 0.16.0 reads an agent's model from its first `turn.step` and guesses its level from definitions and `modelSettings`. The roster can now give both directly, plus each agent's cost. Held for the owner: no change made.

**Read for the line and the mod in the notes:**
- custom status line kept its old width, folder and session name after a resize, `/cd` or `/rename`; it also disappeared on Ctrl+C. Both fixed on Claude Code's side, nothing to change here;
- mods: `overflowX="scroll"` on `Box`, `maxLines` and `wrap="clip"` on `Text`; `wrap="truncate-end"` no longer loses rows on a line feed. The band uses `truncate-end` on single-line texts only;
- mods can use tools via `$.tool.call`/`$.tool.check` in Code Mode. pace-band makes no such calls.

**For the fleet.** Sent by letter to the hub: `2026-11-17__claude-code-statusline__to__hub__cc-2-1-326-pamyat-i-resume.md`, pool `c9e6d61e`, knocked.
- **Versions.** Nine sessions run 2.1.325 (`lsof`). 2.1.326 fixes lost history on `/resume` when memory is low, and the machine is short of memory today (37 MB free, swap 83%).
- **Recommendation.** Take 2.1.326 at the next natural `/restart` and raise the version gate's floor.
- **Hooks.** `"decision": "block"` now holds in more cases. The four fleet Stop hooks that print it do so only on a condition; their reverse run on 2.1.326 is the hub's.
- **Wildcard rules.** Auto mode now ignores some wildcard allow rules. None of the named kinds are in the fleet's settings.

The hub's `cc-watch.py --mark` not touched.

## 2026-11-16 — The hub installed rule 3 and the deploy-gate fix; CANI on the measurement

**Installed by the hub** (`~/.claude` `6916fa5`, checked on disk 15.11):
- `knock-reply-guard.py`, rule 3 ("ответ на любой стук, кроме помеченных отправителем"). `SINCE` 2026-11-14T19:34:13Z; the hash differs from the draft only by that date. Its Stop line is in `~/.claude/settings.json`. The hub ran 21/21; the old version goes red on the new tests.
- `deploy-gate.py` takes consent only from `source` none, empty or `user`. The new test is green, the old hook red on two.
- The hub closed the letters about the guard, rule 3, 2.1.323 with Code Mode, 2.1.325 and the measurement (pool `a21be91`, `cffce31`). The fleet's version gate is at 2.1.325. Two hub knocks since then were marked ("К сведению:", "Квитанция:") and got no reply, as the rule says.

**CANI on the measurement** (signs: a run wasted, two guard refusals). The lost T1 run and the request miscount are in the entry below. One ledger row went to the hub by letter `2026-11-16__claude-code-statusline__to__hub__cani-zamer-okruzhenie-proby.md`:
- class: a probe launched from inside a session, its environment not checked against what the measurement needs, and a wait with no fail-fast;
- carrier: `docs/drafts/cm-zamer/ref/drive.py` (drops the marker, `no_transcript` after 90 s) and `metrics2.py` (`requestId`), plus the project memory `probe-without-user-settings`;
- the driver's reverse run was not done, because it needs a live `claude` launch with the marker.

The guard refusals were the guards working: the secrets guard stopped `env | grep` (use `printenv NAME`), and the deploy-consent guard stopped `ls` on its folder (`DEPLOY_GATE_STATE` in scratch instead).

## 2026-11-15 — Code Mode measured on two fleet tasks; pace-band 0.16.0 lets it start

**Context.** The hub's task `code-mode-zamer` (amendment №1: the owner's full settings). The owner: "Делай А - замер сейчас", then "возобновляй замер" after a pause. Kit in `docs/drafts/cm-zamer/`, outside git.

**Result.** One run per cell; Opus 5.5, effort high, auto mode.

| Task | Mode | API requests | Total tokens | Turn time | Correct |
|---|---|---|---|---|---|
| T1 search, 1182 files | off | 3 | 195 754 | 22 s | 110/110 |
| T1 | Code Mode | 2 | 89 062 | 161 s | 110/110 |
| T2 edit, 21 files | off | 5 | 352 199 | 31 s | byte-exact |
| T2 | Code Mode | 4 | 183 077 | 37 s | byte-exact |

- Code Mode halved the tokens, almost all of it in cache reads.
- T1 ran 7× slower: its script made 1170 `Read` calls, each passing the fleet's hooks. That cause is not measured.

**Live facts.**
- With pace-band 0.16.0 and the full user settings, Code Mode starts ("Code Mode (experimental) is on"). Remote Control is skipped in that session.
- Code Mode only runs in an interactive terminal (2.1.325: "for now it only works in the interactive terminal"). Runs went through a pty driver.
- A child `claude` launched from a Claude Code session inherits `CLAUDE_CODE_CHILD_SESSION` and saves no transcript. The first T1 run was lost this way; the driver now drops the marker and stops after 90 s without a transcript.
- In a Code Mode transcript, calls inside the script are written as assistant entries without a `requestId`. Count requests by `requestId`.
- `--settings '{"env":{"CLAUDE_CODE_PLUGIN_DIRS":""}}'` turns pace-band off for one session: `/pace` → "Unknown command".

**Found for the hub.** `deploy-gate.py prompt` sets the deploy consent mark on any text that starts with `/deploy`, including `source: poll_event` (a background program's output) and `system`. Checked on the installed hook with its state in a scratch folder. Fix proposed: accept only `source` in `(None, "user")`.

**Sent:** `2026-11-15__claude-code-statusline__to__hub__code-mode-zamer.md` (`0c017c5`), knocked.

## 2026-11-14 (evening) — CANI: a hub knock left unanswered; a Stop guard for the fleet

**What happened.** The hub knocked at 14:16 with a task letter (`code-mode-zamer`) while the pace-band change was in progress. I read the letter and found its premises outdated (В1 "pace-band не трогать" overruled, `--setting-sources` no longer needed, low memory). I told only the owner, and tied the answer to the hub to an unrelated owner decision ("after your answer about the check"). Three turns later the owner asked: "ты получил и решил не делать. Написал ли ты автору стука?" The answer to the hub went at 14:29 (`576d7a2` in the pool). The second knock, at 14:30, got a receipt within 8 seconds.

**Root.**
- Two acts were merged: a receipt to the author (no decision needed, owed, one line) and the start date (the owner's).
- The harness delivers a mid-turn knock with "After completing your current task, decide whether/how to respond", and nothing tracks what is deferred.
- The rule lives in the global CLAUDE.md as words. The fleet watches outgoing knocks (`knock-guard.py`) and the owner's questions (`waiting.py`), but no one watches an incoming knock without a reply.

**Carrier built** (`docs/drafts/2026-11-14_knock-reply-guard/`, outside git through `.git/info/exclude`: fleet internals, the hub installs it). `knock-reply-guard.py` is a Stop hook. It blocks the turn while a knock that names a pool letter addressed to this project, or asks a question, has no `SendMessage` to its sender after it.

It skips:
- receipts;
- FYI knocks about other projects' letters;
- knocks quoted in tool output;
- agents' reports;
- knocks before `SINCE`;
- a second block in a row.

The project comes from `project_of_cwd.py`, compared with `address_matches()`.

Checks:
- tests 18/18;
- eight mutations, each red;
- reverse check on this session's transcript: cut at line 900 or 1070 blocks, naming the hub knock of 14:16 or 14:30; the whole transcript passes;
- time: 0.03 s on 2.8 MB, 0.3 s on the fleet's largest transcript (229 MB).

**Past coverage.** The fleet's transcripts since 01.11 hold 31 knocks about a letter to the receiver with no reply in the same session; yadro knocked tsalkin-ai four times in 26 minutes on 03.11. The first cut also flagged FYI knocks about others' letters, so the rule was narrowed to letters addressed to us.

**Sent to the hub** (`2026-11-14__claude-code-statusline__to__hub__strazh-otveta-na-stuk.md`, `0766aed`, knocked): install the hook, a ready line for `cross-session-messaging-fleet.md`, two ledger rows. Step −1 of the 23.10 entry: today's start hint offered `cc-watch --mark 2.1.325`, and it was not run.

## 2026-11-14 (later) — pace-band 0.16.0: no hook that keeps Code Mode off

**Context.** The owner: "думаю что надо внести изменения для обеспечения совместимости с новыми функциями для тех кому это важно. Делай." This reverses the morning's "вариант 3" for the mod. Code Mode itself stays off in the owner's sessions: it is opt-in, and `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE` is not set.

**The list, checked in 2.1.325's code.** It is the same fifteen events as in 2.1.323: `tool.call`, `tool.check`, `agent.offer`, `agent.spawn`, `session.send` and ten `classic.*`. pace-band hooked only `agent.spawn`.

**The change** (`hooks/register.tsx`).
- `agent.spawn` is gone.
- **Agent's turn start.** `turn.start` with `agentId` now calls `next(e)` first, then `noteAgent`: it lists the agent from `$.agent.list()` (type, task, name) among the turn's agents.
- **New `turn.step` hook.** On an agent loop's first request (`index === 0`) it calls `noteModel`: the model goes on the agent's row, and the toast comes when that model is a smaller family than the definition's. The step is passed on untouched (`return yield* next(e)`). Whatever fails in the mod is caught, so it never reaches the request.
- **One toast per agent.** A resumed agent, or a teammate's next turn, is not warned again: a `Set` kept by the load, as `interactive` is.
- **Fork.** No toast: it runs on its parent's model.
- **The row's model.** `TurnAgent.model` is optional now: the row reads `type · status` until the first request.
- **Engine rule.** `noteModel` sits at the top of the file. The engine refuses a `$` passed to a function declared inside `register`; the first run gave 121 red tests until it moved.

**What changes for the person.** The toast comes at the agent's first request instead of at the spawn: the same moment in practice. A spawn the person refused (`deny`) never reaches a turn, so it is no longer listed; before, it was not listed either.

**Floor raised to 2.1.318.** A mod hooking `turn.step` made a cut-off reply finish as success in headless runs until 2.1.318 (changelog 2.1.318, two lines). pace-band loads into `claude -p` too. Updated: README (both languages), the mod's README (a Code Mode section), `plugin.json` (0.16.0) and `marketplace.json`.

**Gate.**
- Line 72/72. The new case `mod-code-mode` greps the mod's non-test files for `on('<event>'` of the fifteen.
- Reverse check of `mod-code-mode`, all red:
  - the 0.15.1 `register.tsx`;
  - an added `on("tool.call", …)`;
  - a missing mod folder (`mod files: 0`).
- Mod 161/161: the agents' tests are rewritten on `turn.start` + `turn.step` with a roster, and three are new (the name, said once, the main loop's requests untouched).
- Mutations, each red:
  - no `announced` check: "said once";
  - no fork skip: the fork case;
  - no `try` around `noteModel`: three toasts;
  - the model not recorded: three `/pace` rows.
- `tsc` and `validate --strict` clean. The validator lists `turn.step` and no `agent.spawn`; its two `.catch` warnings (`config.set`, `ui.close`) were there before.

**Not checked live.** No session ran the new mod with an agent, or with Code Mode on: the machine is at 22 MB free with ten sessions, and Code Mode is opt-in. The check after merging: start any agent, then `/pace` lists it with its model. A launch with `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` no longer says "isn't available: … an installed mod".

## 2026-11-14 — Claude Code 2.1.325: nothing to change; the fleet runs 2.1.323

**Context.** The owner asked what the new release changes, what the project could use, and to pass anything important and urgent to the hub. 2.1.325 is installed (`claude --version`). It was built 13.11 18:52Z. 2.1.324 has no notes in `cc-watch.py --delta`.

**Gate on 2.1.325.** All green:
- the line, 71/71;
- the mod, 158/158;
- `tsc` on types "Written by Claude Code 2.1.325";
- `claude plugin validate --strict`.

**Read against the code** (2.1.323 and 2.1.325 binaries):
- **Status line payload.** 6000 characters around `effort:{level:`. Besides minifier names and the version stamp, one thing changed: the model lookup now takes `setting:` (the subagent/`opusplan` fix). The fields sent are the same.
- **Idle compaction.** The gate from `=200000,` to `near_limit` is 691 characters in both versions. Read side by side, the logic is the same; only the names differ. The `compact ~` mark stands.
- **The mod.** `$.session.usage()` now counts a mod's `$.model.complete`/`classify` calls. pace-band makes none. No mod in `~/.claude/plugins/cache` does either (grep), so the band's figures do not move.

**For the fleet.** By letter to the hub (`2026-11-14__claude-code-statusline__to__hub__cc-2-1-325-bezopasnost.md`, `9977f9e` in the pool, knocked):
- **Versions.** The hub and 8 sessions restarted 13.11 at 22:56 on 2.1.323 (`lsof`, `ps -o lstart`), so the 13.11 letter's restart happened. They miss 2.1.325's fixes:
  - the zstd security fix;
  - the Bash permission gaps;
  - relative deny/ask rules after `cd` (one in the fleet: owners-code's `Read(./.entire/metadata/**)`);
  - lost recent turns on `/resume` after an unclean exit, which matters under today's memory alarm.
- **Recommendation.** Take 2.1.325 at each session's next natural `/restart`, alongside the memory clean-up. Raise the version gate's floor to 2.1.325.
- **Checked, not touching the fleet:**
  - Sandbox prompts: no `sandbox` in `~/.claude/settings.json`.
  - Scheduled tasks and `/loop` asking before skills with `allowed-tools`/`hooks`: none outside the disabled `gsd-*`, and no launchd job runs `claude -p`.
  - Read-only git in untrusted repos: `/` is trusted in `~/.claude.json`. That this rule inherits trust from the parent is not checked.
  - Code Mode: three fixes, still an experiment; the owner's "вариант 3" stands.

The hub's `cc-watch.py --mark` not touched.

## 2026-11-14 — pace-band keeps `agent.spawn`; feedback to Anthropic instead

**Context.** The owner asked what Code Mode gives them and whether pace-band can drop `agent.spawn`. From 2.1.323's refusal list: Code Mode does not run with Remote Control (the hub is connected through it), in background jobs or agent teams, and a session started in it resumes only in it; its gain (several tool calls in one step, only the script's result back to the model) was not measured here. The rewrite is possible (`turn.start` with `agentId`, `$.agent.list()`, the agent's first `turn.step` for its model) and changes nothing on screen but a fraction of a second. It would raise the floor to 2.1.318: `turn.start` hears agents' turns only since 2.1.299, and a mod hooking `turn.step` made cut-off replies finish as success in headless runs until 2.1.318 (changelog); pace-band loads into background sessions. `engines["claude-code"]` would not help: only 2.1.323 reads it.

**Decision** (owner, 14.11: "вариант 3"). pace-band stays as it is; a feedback draft for Anthropic (an observe-only `agent.spawn` should not turn Code Mode off; the notice should name the mod) is queued in `/feedback`, sent by the owner. Come back to the rewrite when Code Mode leaves the experiment or its docs page answers. Dashboard slice: D16.

## 2026-11-13 (night) — Code Mode probe: the guards see the script and every call inside it

**Context.** Second and third runs by the owner in a ghostty tab, with `--setting-sources project,local` so `~/.claude/settings.json` (and with it pace-band) stays out; the kit's guard is a project hook, so it stays in. Haiku 5.5, effort medium. The consent dialog appeared and was accepted: `codeModeCaveatsAcceptedV1` and `codeModeAutoModeCaveatAcceptedV1` are now `true` in `~/.claude.json` (they turn nothing on without `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE`).

**Run 2 (markers written in the script).** One PreToolUse line, `tool: "REPL"`, input `{code, description}`: the whole script as text. The guard found `proba-cm-deny` in it and the script was refused before any step ran (`hook-log.run2.jsonl`).

**Run 3 (markers joined at run time, `"proba-cm-" + "deny"`, so the script's text holds neither whole).** `hook-log.jsonl`, in order:
- PreToolUse `REPL` (the script's text), passed;
- PreToolUse `Bash` `echo proba-control`, then PostToolUse: ran;
- PreToolUse `Bash` `echo proba-cm-deny`, **no PostToolUse**: the `deny` held;
- PreToolUse `Bash` `echo proba-cm-ask`, then PostToolUse: ran after the `ask`;
- PreToolUse and PostToolUse `Read` of `note.txt`: ran;
- PostToolUse `REPL`.

**So.** A settings-hook PreToolUse guard sees a Code Mode script twice over: once as the `REPL` call with its source, and again as each tool call the script makes, with the values computed at run time (`tool_name` is the real tool, `Bash`, `Read`), and its `deny` is obeyed inside the script. A fleet guard whose matcher names `Bash` or `Read` keeps working; one that wants the script's text must also match `REPL`. The `ask`: no prompt, by timing (the owner did not remember): the whole script ran in 2.4 s (`repl-eval` event, `ms="2394"`, in the probe session's transcript), and in run 1 on ordinary tools the batch with the `ask` marker took 2.8 s. That matches the fleet's own finding of 22.09 (`~/.claude/hooks/deploy-gate.py:19`): in auto mode a hook's `ask` goes to the classifier, not to a person. Code Mode behaves the same here as ordinary tools. Not tested: the fleet's own user hooks (left out by `--setting-sources`); they are the same kind of hook, so the same path. The blocker stays: while pace-band hooks `agent.spawn`, Code Mode does not start in the owner's sessions at all (entry above).

## 2026-11-13 (late) — Code Mode refuses to start: pace-band's `agent.spawn` hook

**Context.** The fleet was restarted on 2.1.323 (all ten sessions, `lsof`, started 22:43–22:58). The owner chose to run the probe after the restart and ran it in a ghostty tab with the rebuilt kit (session 867bc2f2's scratch folder). The server flag `tengu_rustling_blossom` is now true in both caches of `~/.claude.json` (on 13.11 earlier it was false in `cachedGrowthBookFeatures`).

**What came out.** At start: "Code Mode (experimental) isn't available: it doesn't yet work with an installed mod (a plugin with JavaScript hooks) that checks tool calls. Starting with the ordinary tools." No consent was asked (`codeModeCaveatsAcceptedV1` still unset). The session went on with ordinary tools, and the kit's guard behaved as for any session: the batch holding `proba-cm-deny` was denied twice (no PostToolUse line), the batch holding `proba-cm-ask` ran after the prompt, ToolSearch and the owner's `waiting.py` call were logged too. That says nothing about Code Mode.

**Why, from 2.1.323's code.** The reason code is `mods` (`NCo`). `XXo` loads every module that has a `modulePath` and is not skipped by source (`Rq`), and refuses if any hook it registers matches one of fifteen events: `tool.call`, `tool.check`, `classic.PreToolUse`, `classic.PermissionRequest`, `classic.PermissionDenied`, `classic.PostToolUse`, `classic.PostToolUseFailure`, `agent.offer`, `agent.spawn`, `session.send`, `classic.TaskCreated`, `classic.TaskCompleted`, `classic.Elicitation`, `classic.ElicitationResult`, `classic.WorktreeCreate`. A module that fails to load counts as one too. pace-band's only mod in `CLAUDE_CODE_PLUGIN_DIRS`, and its `on('agent.spawn')` (`hooks/register.tsx:497`) is on the list, although it only watches: it records the turn's agents for `/pace` and toasts an agent below its definition. pace-band's other hooks (`session.start`, `turn.start`, `turn.complete`, `session.measure`, `command.run`, `config.set`, `ui.close`, `ui.render`) are not on the list. So, while pace-band loads from this working copy, Code Mode is off in every session of the owner; not stated anywhere in the mod's types (no "Code Mode" in `index.d.ts`).

**A way around, not taken.** The same facts without `agent.spawn`: `turn.start` with `agentId` (a subagent's loop), `$.agent.list()` for `type`, `description`, `parentId`, and the first `turn.step` of that agent for `model`. Not built: the owner decides whether pace-band should give up the hook (it changes when the toast fires and adds a hook on the request path).

**Next.** Probe again without pace-band, so Code Mode can start: `--setting-sources project,local` leaves out `~/.claude/settings.json` (its `env` loads pace-band; the fleet's user hooks drop out too, the kit's project guard stays). Not run yet.

## 2026-11-13 — Code Mode probe: kit ready, waiting for the owner

**Context.** The owner said "проведи пробу Code Mode": does a fleet PreToolUse guard see the tool calls a Code Mode script makes? The hub, in its answer on the letter of 13.11, asked for the probe under the launch gate, not urgent.

**What the 2.1.323 code says** (binary, read by offsets, not run):
- **Not in `claude -p`.** The eligibility check returns `entrypoint` when the session is not interactive (`function he(){return!n().host.launchOptions.isInteractive()}`), and `unattended` for background, teammate and Remote Control sessions. So the probe needs a live terminal session; there is no tmux on the Mac.
- **Model:** Fable or Mythos 5.2 and up, any other family 5.5 and up (`claude-haiku-5-5` passes).
- **Turning it on:** `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE` set in the shell or in the settings `env`, plus a consent dialog whose answer goes to `~/.claude.json` (`codeModeCaveatsAcceptedV1`, `codeModeAutoModeCaveatAcceptedV1`). Also refused under OpenTelemetry, a third-party provider or an agent team.
- **Server flag `tengu_rustling_blossom`:** true in `cachedFeatureFlags`, false in `cachedGrowthBookFeatures` (read by a filtered `python3` over `~/.claude.json`; the secret guard blocks any `grep` that prints from that file). If the server says no, Code Mode refuses at start-up, before any model call: that would be the probe's answer.
- The docs page named in the changelog (`code.claude.com/docs/en/code-mode`) answers 404.

**The kit** (in this session's scratch folder `cm-probe/`, outside the tree, so no live session loads it): `.claude/settings.json` with PreToolUse and PostToolUse hooks on `.*` that run `.claude/guard.py`. The guard appends every call to `hook-log.jsonl` (event, tool, first 300 characters of the input), denies any input holding `proba-cm-deny` and asks on `proba-cm-ask`. Checked dry by piping two events into it. The owner's own fleet hooks fire there too.

**Waiting:** the owner's choice of who runs it (the owner in a ghostty tab, recommended, so the consent dialog is theirs; or this session through `expect`; or after the fleet restart). Profile: Haiku 5.5, effort medium, 1–3 requests.

## 2026-11-13 — Claude Code 2.1.323: nothing to change; the fleet runs 2.1.322

**Context.** The owner asked again what the new releases change, what the project could use, and to pass anything important and urgent to the hub. Installed: 2.1.323 (`claude --version`; binary of 13.11 06:12). The hub's `cc-watch.py --delta` adds the apps notes of 12.11 (Claude Meetings for Google Meet, Team and Enterprise) and the platform notes of 12.11 (self-hosted Managed Agents).

**Gate on 2.1.323.** Line 71/71 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean on types "Written by Claude Code 2.1.323", `claude plugin validate --strict` passed (one directory warning, `ICON_MISSING` on pace-band, which is not in the directory and changes nothing).

**Read against the code** (2.1.322 and 2.1.323 binaries, short names masked):
- **Status line payload.** 6000 characters around `effort:{level:`: only minifier names, the version stamp and the build time differ.
- **Idle compaction.** The gate from `=200000,` to `near_limit`: 691 characters in both, equal hash. The `compact ~` mark stands.
- **The mod.** The pane gains an optional `isPromptCovered` (a dialog, a search or a band field may take the keys). pace-band's hotkeys `p` and `c` are on the band, not the pane, so it needs nothing. "A multi-row status line pushed off screen by a long prompt in fullscreen" is fixed: the owner's two-line line is the case.
- **`validate --strict` now type-checks the hooks module, tests included.** Reverse check on a scratch copy: a type error in `register.tsx`, and one in `pane.test.ts`, each give exit 1 under `--strict` and exit 0 without it. So the gate's `tsc` step is now doubled by `validate --strict`; both stay, `tsc` is cheap.
- **`engines["claude-code"]` in `plugin.json`** would keep pace-band off older versions; not taken up: the minimal version is not measured, and any push makes a new directory version of pace-statusline.

**For the fleet.** By letter to the hub (`2026-11-13__claude-code-statusline__to__hub__cc-2-1-323-perezapusk-i-code-mode.md`, knocked): all 9 other sessions run `versions/2.1.322` (`lsof`) and miss about 25 permission and sandbox fixes, the fix for a running session undoing a hand edit of `settings.json` (the 11.11 `modelSettings` are still there, `jq`) and the memory-spike fix, under today's memory alarm; recommended a restart today and a version gate at session start. Code Mode is opt-in and off here (no `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE`); before anyone turns it on, a probe like the 11.11 one should show whether the fleet's PreToolUse guards see calls from its scripts. Bash allow rules with `*` in a variable's value: none in the fleet (`fleet-grep.sh`, 0 of 31, and `~/.claude/settings*.json` by `jq`). The hub's `cc-watch.py --mark` not touched.

## 2026-11-11 — For the hub: a mod's own tool calls still go through PreToolUse hooks

**Context.** The hub asked whether 2.1.321's "mods' own tool calls raise no permission prompt" lets a mod slip past the fleet's guards, which are PreToolUse hooks, not deny rules (`deny=0`, `ask=0`, `defaultMode=auto`, checked by `jq`).

**Answer: they do not slip past.** A probe in this session's scratch folder, not in the tree, so no live session loaded it. It had a project PreToolUse hook on `Bash|mcp__.*` that logs every call and denies anything holding `proba`; a UserPromptSubmit hook that blocks the prompt, so no model call (`total_cost_usd: 0`); a local stdio MCP server; and a `--plugin-dir` mod that on `session.start` calls Bash twice, `$.tool.check`, `$.mcp.call` and `$.tool.call` on the MCP tool. Results:
- The hook saw all four calls.
- Its `deny` came back to the mod as `{deny}`, and `$.mcp.call` threw `refused:`.
- Its `ask` came back as "wasn't run: this call needs a person's approval, and a mod's own call can't ask for it."
- The marker command and the MCP tool never ran; the control command ran with no prompt although `$.tool.check` said `ask`.

So the auto-mode classifier is not asked for a mod's calls (the types say so too: "asks no classifier"). In the build, `$.mcp.call` (`F9n`) goes through the same `tool.call` path (`L3`). The full report is in the hub's letter of 11.11 (`mody-i-strazhi-flota`). Nothing for the line or the mod: pace-band makes no tool calls.

## 2026-11-11 — Claude Code 2.1.321–2.1.322: the mod's test props, Fable 5.2 runs at medium

**Context.** The owner asked again what the new releases change, what the project could use, and to pass anything important and urgent to the hub. Installed: 2.1.322 (`claude --version`; binaries 2.1.321 of 10.11 03:19 and 2.1.322 of 11.11 11:40; there is no 2.1.320 in the notes or on disk). 2.1.319's notes are out now and were read too. Every one of the ten `claude` sessions on the Mac started after 11:40 today (`ps`), so all run 2.1.322 with 2.1.321's security fixes.

**Gate on 2.1.322.** Line 71/71 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `claude plugin validate --strict` passed. **`tsc` went red** on types "Written by Claude Code 2.1.322": `AbovePrompt` gained a required read-only `isCollapsed` (the person can now collapse the band with `[-]` or ctrl+x ctrl+a; "a tree still returns, and nothing of it is on screen"; types, line 11241). Only the two test fakes of the band's props lacked it (`hooks/pane.test.ts`, the same constant in `hooks/band.test.ts`); the mod reads none of the band's props by name. Added `isCollapsed: false` to both; `tsc` clean, 158/158. Not in the notes of either version.

**Read against the code** (2.1.319 and 2.1.322 binaries, short names masked):
- **Status line payload.** 6000 characters around `effort:{level:`: the same but for the minifier's names and the version stamp.
- **Idle compaction.** The gate from `=200000,` to `near_limit`: the same checks in the same order (607 against 605 characters, only names). The `compact ~` mark stands.
- **The agent rows and Fable 5.2.** The legacy list (models still held to the top-level `effortLevel`) is the same 19 ids in 2.1.322; `claude-fable-5-2` and `claude-mythos-5-2` are not in it. The catalog gives Fable 5.2 `default_effort:"medium"` (Fable 5.1: high), 1M context, pricing `tier_8_40_cache_read_0_20`. So a Fable 5.2 agent with no level of its own runs at its `modelSettings` level, else medium; `subagent-statusline.sh` already holds it to `modelSettings` and otherwise leaves it unchecked, as for any current model. The main line holds the session to `effortLevel`: a session on Fable 5.2 at medium reads `(≠high)` in red, which is the truth. Nothing to change.
- **The mod.** Mods Claude writes now turn on without asking in auto mode and do not load in `dontAsk`; a mod's own `$.tool.call`/`$.mcp.call` raise no prompt. pace-band calls neither (grep) and loads through `CLAUDE_CODE_PLUGIN_DIRS`. "Context usage estimates overcounting tool definitions" is fixed: the tools' share in `/pace` may read lower where exact counts are missing.
- **2.1.319's notes** (MCP tasks moved to the background, `permissions.denyInsteadOfPrompting`, auto mode's server check behind gateways): nothing the line or the mod reads.

**For the fleet.** By letter to the hub: since 2.1.321 the alias `fable` is Fable 5.2, its own default level is medium, and the owner's `modelSettings` hold xhigh only for `claude-fable-5` and `claude-fable-5-1` (`jq`); the canon (`library/models-and-effort-fleet.md:30`) and the `task-profile` skill still say `fable` = 5.1 at $10/$50. The hub's `cc-watch.py --mark` not touched. Owner, the same day: "А". `modelSettings.claude-fable-5-2.effortLevel = "xhigh"` added to `~/.claude/settings.json` (nothing else there touched); `subagent-statusline.sh` on a `claude-fable-5-2` agent now reads medium as `(≠xhigh)` in red and xhigh as quiet. No live Fable run (it spends the limit). The canon and `task-profile` are the hub's, by the same letter.

## 2026-11-06 — Claude Code 2.1.319: nothing to change

**Context.** The owner asked again what the new releases change, what the project could use, and to pass anything important and urgent to the hub. Installed: 2.1.319 (`claude --version`, binary dated 06.11 15:40). Its notes are not out yet: the public `CHANGELOG.md` on GitHub, fetched today, still starts at 2.1.318, which was checked here on 04.11. The hub's `cc-watch.py --delta` adds only the apps notes of 05.11 (Enterprise security and admin controls; Personal Finance, US only) and the platform notes of 05.11 (an IP allowlist for the Console organization, in beta; signing an Enterprise member out everywhere through the Admin API).

**Gate on 2.1.319.** Line 71/71 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.319", `claude plugin validate --strict` passed.

**Read against the code** (2.1.318 and 2.1.319 binaries side by side, short names masked):
- **Status line payload.** 6000 characters around `effort:{level:`: one change of meaning. The Claude apps gateway's `spend_limit` now carries `used_usd`/`limit_usd` only when the limit is not null. `statusline.sh` reads no `spend_limit`, `overage` or gateway field (grep), so nothing changes here.
- **Idle compaction.** The gate from `=200000,` to `near_limit` is the same in both: 701 characters, equal hash. The `compact ~` mark stands.
- **Mod API.** Not compared: the types file is ignored by git, and running 2.1.318's `plugin test` on a copy of the mod did not write one. `tsc` on 2.1.319's types is clean, so nothing pace-band uses moved.

**For the fleet.** Nothing urgent, so no letter. The IP allowlist would limit a leaked API key; five projects keep `ANTHROPIC_API_KEY` (`fleet-grep.sh`: inbox-triage, mcp-servers, tsalkin-ai, owners-code, Redaktsiya-tsgs). Turning it on is the owner's call: calls from the Mac's changing address would be refused. The hub sees the same notes in its own `--delta`. The letters of 03.11 and 04.11 to the hub are still `status: open`; the second asks for a decision on the claude.ai sign-in that ends 02.12 03:03 (GMT+8). The dashboard slice was behind since 23.10: tests 71/71, `prod_version` `13f3824` (by `git ls-remote`), pace-band 0.15.1, L1's last activity today. The hub's `cc-watch.py --mark` not touched.

## 2026-11-04 — Claude Code 2.1.318: nothing to change

**Context.** The owner asked again what the new releases change, what the project could use, and to pass anything important and urgent for other projects to the hub. Installed: 2.1.318 (`claude --version`, binary dated 04.11 08:04); 2.1.316 and 2.1.317 were checked here on 31.10 and 03.11, so only 2.1.318 is new. The hub's answer to the 03.11 letter has not come.

**Gate on 2.1.318.** Line 71/71 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.318", `claude plugin validate --strict` passed. Plain `npx tsc` fails with "This is not the tsc command you are looking for": the project has no `package.json`, so the `-p typescript` form is the one to use. The status line payload is built as in 2.1.317: 6000 characters around `effort:{level:`, minified names masked, hash equal.

**Read against the code.**
- **Idle compaction: the rule under `compact ~` did not move.** The changelog fixes "idle compaction replacing a conversation with a reply that was not a summary". The gate's text from `=200000,` to `near_limit` is the same in 2.1.317 and 2.1.318 once short names are masked (741 characters each; only two minified names differ): `200000`, floor `1e5`, fraction `0.9`, the same ten refusals in the same order. The fix is in what happens to the reply, not in when the compaction runs.
- **Mod API.** `$.model.fork` takes `effort`, `prompt.submit` attachments stay in the user's turn, a `turn.step` hook no longer turns a stopped headless reply into a success, and Claude Code records the answer when it asks to turn on mods it wrote. pace-band uses none of `model.fork`, `prompt.submit` or `turn.step` (grep over `hooks/`), and is loaded by `CLAUDE_CODE_PLUGIN_DIRS`, not written in a session.
- **Subagents stop instead of switching models** on a flagged message when the setting is "Ask each time". The owner's `switchModelsOnFlag` is `true`, so this does not apply.
- **Sign-in end date.** `claude auth status` now gives `loginExpiresAt`: the owner's is 2026-12-01T19:03Z (02.12 03:03 GMT+8); `claude -p` text output warns on stderr from 10 days before. The line could show it, but the payload carries no such field and the line runs no commands; not taken up.

**Passed to the hub** (letter `2026-11-04__claude-code-statusline__to__hub__cc-2-1-318-srok-vhoda-i-perezapusk.md`, knocked): the sign-in end date and the `claude -p` warning; 12 of 13 sessions on the machine started before 2.1.318 and miss its macOS fix for sessions stalling while memory grew, under today's memory alarm; background agents' shell commands moved to the background after 3 minutes; a broken `~/.claude.json` now stops `claude -p` instead of being reset; the platform notes (watermark on older models, which the fleet uses only as an eval judge in tsalkin-ai and an option in inbox-triage, `fleet-grep.sh`; message threads). The hub's `cc-watch.py --mark` not touched.

## 2026-11-03 — Claude Code 2.1.317: an agent on another model runs at that model's level

**Context.** The owner asked again what the new releases change, what the project could use, and to pass anything urgent for other projects to the hub. Installed: 2.1.317 (`claude --version`); 2.1.316 was checked here on 31.10, so only 2.1.317 is new. The platform note of 02.11 (message threads, beta) touches nothing here: the line makes no network call.

**Gate on 2.1.317.** Line 70/70 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean, `claude plugin validate --strict` passed. The status line payload is built as in 2.1.316 (around `effort:{level:`, minified names masked: only version, build time and commit differ).

**Read against the code.**
- **The agent rows go red on an agent Claude Code lowers on purpose.** Changelog: subagents on a different model from the main conversation use that model's saved effort level or its default, not the session's. In the code (`Gqn`, `odt`): when the session's effort is an explicit level (`/effort`, `/model` with a level, `--effort`) and the agent's model id differs from the session's (full id, not family), the session level is dropped to `inherit`, and the per-model table decides (`t9e`, `Nro`): `modelSettings.<model>.effortLevel`, else the model's default. The user-settings `effortLevel` is the table's `legacyUserEffort` and applies only to older models (the `Ie` list: `claude-opus-4-*`, `claude-sonnet-5`, `claude-fable-5`, `claude-fable-5-1`…), not to `claude-sonnet-5-5` or `claude-haiku-5-5`. For sessions that inherit their level from settings this was already so in 2.1.316 (`il(o,n)` with the agent's model). Catalog defaults in 2.1.317: Haiku 5.5 medium, Sonnet 5.5 medium, Opus 5.5 medium, Fable 5.1 high. The owner's `modelSettings` pins Opus 5 and 5.5 to high, Fable 5 and 5.1 to xhigh, nothing for Sonnet 5.5 or Haiku 5.5. So a `general-purpose` agent on Sonnet 5.5 with no level anywhere runs at medium, and `subagent-statusline.sh` holds it to `effortLevel`: reproduced on the real script, `general-purpose · sonnet-5-5 ⚡medium(≠high)` in red. A Fable agent runs at xhigh and reads fine (only lower is red). `ispolnitel` and `mekhanik` name their level; `Explore` and `Plan` run on the session's model (`model:"inherit"`); neither is touched. Fixed the same day, below.
- The account-email check (flag `tengu_wise_newt`) looks at a Bash, Monitor, WebFetch or WebSearch call's input for the account's address next to a network word. The line and the mod send nothing; the fleet's `mirror-to-drive.sh` holds the address inside the script, not in the call.
- The Read tool no longer stubs an unchanged file. The mod reads no files through tools.
- `Changed exit to skip the "Background work is running" prompt for plugin monitors`: the mod has no monitor.
- A project's `effortLevel` ignored by sessions an app starts ahead (desktop Code tab): the line reads the payload's `effort.level`, not the setting, for what the session runs at.

**Passed to the hub** (letter `2026-11-03__claude-code-statusline__to__hub__cc-2-1-317-uroven-agentov-po-modeli.md`, `asks: decision`, knocked): ad-hoc agents on Sonnet or Haiku now run at medium, against the fleet's "high when the result goes to the owner"; four options for the fleet; the email check, SendMessage arriving earlier, Ctrl+C no longer stopping background agents, Read without the stub and message threads as information. The hub's `cc-watch.py --mark` not touched.

**The fix** (owner: "1"). An agent with no effort in its definition and no `CLAUDE_CODE_SUBAGENT_EFFORT` is held to the level saved for its model (`modelSettings`, keys and row model normalized as Claude Code does: lower case, no `[1m]`, no date), else, on a model of the 2.1.317 legacy list, to `effortLevel`, else to nothing: a current model with no saved level runs at its own default, which the row cannot know. A broken `modelSettings` or a value that is no level counts as none. The settings are read by a second `jq` (`model_efforts`). On the owner's settings: `sonnet-5-5 ⚡medium` is quiet, `opus-5-5 ⚡medium(≠high)` stays red, as it should (Opus 5.5 saved at high). In a worktree; line 71/71; five goldens moved, all of one kind and read row by row: agents on `opus-5-5`/`sonnet-5-5` with no level of their own lose `(≠xhigh)` (the fixture's `effortLevel`, which those models do not take), and their descriptions get the freed columns; the new case `subagents-model-level` red on the old script (`STATUSLINE_SUB_SCRIPT`). Both READMEs say the new rule. Pushed the same day with the 31.10 fix (owner: "1", release now): `origin/main` = `13f3824`, checked by `git ls-remote`; a new version in the directory, whose review starts over on it.

**What bit us again.** A `'` in a comment inside the jq program (`user's`, `agent's`, `model's`) closed bash's quote, the script printed nothing, and every row test went empty, the same as on 31.10. Caught by running the plain tests before `--update`, as the 31.10 entry says. That lesson lives only in this log; a guard test (no `'` between the program's quotes) would hold it.

**Not settled.** No live agent was started to see the row: the launch gate needs the owner. Whether `Fas` (the legacy test) also covers a model missing from the catalog was not read through (its helpers' minified names collide).

## 2026-10-31 — Claude Code 2.1.316: the agent rows follow `CLAUDE_CODE_SUBAGENT_EFFORT`

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.316 (`claude --version`); 2.1.314 was checked here on 30.10, and there is no 2.1.315 in the changelog, so only 2.1.316 is new. The hub's digest counts eight versions from its own fleet-wide mark, not from this project's. The API and apps notes of 21–30.10 (Usage and Cost Analytics API, API version `2026-10-21`, fast mode for Opus 4.8 going away, Claude Duet) touch nothing here: the line makes no network call (guard test `no-network`), and it reads no fast-mode field.

**Gate on 2.1.316.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.316", `claude plugin validate --strict` passed for the mod.

**Read against the code.**
- The status line payload is built as in 2.1.314: 4300 characters around `effort:{level:`, minified names masked, differ only in version, build time and commit.
- **`CLAUDE_CODE_SUBAGENT_EFFORT` makes a false red in the agent rows, for whoever sets it.** It applies when the definition names no effort, no permission layer does, and the agent is not a fork (`ePo` in `yzn`); the level is merged into the definition, and the task takes it (`effort:w.effort`), so the row's `effort` carries it. `subagent-statusline.sh:184` holds such an agent to `effortLevel`, and it does not read the variable. Reproduced on the real script: row `effort: "medium"`, `effortLevel: high`, variable set: `⚡medium(≠high)` in red, the same with and without it. The owner's settings do not set it (`jq` over `env`), so nothing shows today. Fixed the same day, below.
- `tengu_harmonic_riddle` lowers an agent's effort by a remote flag when nothing names one. Not new, in 2.1.314 too; `null` in the owner's `cachedGrowthBookFeatures`. A row lowered that way would read `(≠high)`, which there is true.
- **Idle compaction's code moved; the rule did not.** `rollout:()=>"on"` is gone from the binary, which looked like a change to the rule under `compact ~`. It is the `keepalive` kind and its flag `tengu_bubbly_canyon` being removed: one rule remains, with the same `200000`, floor `1e5`, fraction `0.9`, `lastActivityAt+(expiresAt-lastActivityAt)*0.9`, `ttl === "1h"`, and the same `near_limit` refusal. `compact ~` stands as it is.
- The mod's types and the long form of the plugin-authoring skill, unpacked from both binaries (`.txt.zst` in the program; Node's `zlib.createZstdDecompress` scanning for the zstd magic; `claude plugin test` does not write the types, so an old binary in a copy of the mod gives none). Types: wording only, nothing to take. New in the guide, section "What a thread has sent is fixed": a changed `tool.describe` or `prompt.section` answer loses the thinking and the prompt cache. The mod invalidates only `ui.render` (`register.tsx:395`) and has neither hook; nothing to change.
- `$.prompt.media` no longer needs a managed install. The mod reads no media.
- A sub-agent that inherited its parent sub-agent's model no longer moves to the main model when woken. The rows read the model from the task, so a false `(≠model)` of that kind goes away by itself; it was not seen here.
- `CLAUDE_CODE_DISABLE_ULTRATHINK`: the line never saw `ultrathink` (DEVLOG 27.10), nothing to change.
- `/model <id>` now warns that an unknown model gets a 200K window. The line reads `context_window.context_window_size`; nothing to change.

**The fix** (owner: "А"). An agent with no effort in its definition is held to the variable when it names a level, else to `effortLevel`; the definition still wins (`subagent-statusline.sh`, `$ewant`). The value comes from the environment, else from `env` in `settings.json`, read last in the script's one jq so a free-form value cannot shift the language fields. It is spelled as Claude Code takes it (`HD`: trimmed, any case, `med` for medium); `inherit`, an unknown word or an empty value are no level and leave `effortLevel`, as they leave the engine inheriting. The row's own `⚡` shows the level as before. In a worktree; line 70/70, the 69 goldens that were there unchanged, `tests/expected/subagents-agent-default.txt` read row by row, and the new case red on the old script (`STATUSLINE_SUB_SCRIPT`). The mod is untouched, its gate stands from the check above. Not pushed: a push is a new version in the directory, so it waits for the next release.

**Not settled.** Whether the variable reaches this script's environment: the command gets `{...$o(), …}` with `extendEnv: false`, and `$o` is not resolved in the minified code. Reading `settings.json` too covers the usual place. Set only in the shell, and if `$o` does not pass it, the false red stays.

**What bit us.** A `'` in a comment inside the jq program closes bash's quote (`the agents' default`): the script printed nothing, and `tests/run.sh --update` wrote that nothing into five goldens at once. Restored from git. `--update` overwrites without judging: after a code change run the plain tests first, and use `--update` only for a new case's golden, with `git status tests/expected` showing nothing else moved.

**Ideas.** As a fleet setting the variable would give every agent without a level one default, but the fleet picks the level by who checks the result (global `CLAUDE.md`), and today such an agent inherits the base, so it is the hub's question, not this project's.

## 2026-10-30 — Claude Code 2.1.314: idle compaction for everyone, README only

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.314 (`claude --version`); 2.1.312 was checked here on 28.10 and there is no 2.1.313, so only 2.1.314 is new. Mostly gateway, cloud, VS Code, Slack, vim and auto-mode fixes.

**Gate on 2.1.314.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.314", `claude plugin validate --strict` passed for the mod.

**Read against the code.**
- The status line payload is built as in 2.1.312: around `effort:{level:` the two binaries differ only in version, build time and commit (`strings | grep -F`, minified names masked).
- **Idle compaction is no longer gated per account for a one-hour cache.** In 2.1.312 the `one_hour` kind took its mode, `minTokens` and `fireAtFraction` (0.5–0.95) from the remote flag `tengu_sunny_locket`, off unless the flag said `compact`. In 2.1.314 it is `rollout:()=>"on"`, the fraction a constant `0.9`, the threshold `max(1e5, CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS ?? 200000)`; only the `keepalive` kind still waits on a flag (`tengu_bubbly_canyon`). The changelog's "also run for subscribers with telemetry turned off" is this: with telemetry off the flag was never fetched. So `compact ~` (expiry − 360 s, 200K, floor 100K, `idleCompaction` and `autoCompactEnabled` off by settings, `DISABLE_COMPACT`/`DISABLE_AUTO_COMPACT`) now matches the rule for every terminal session on a one-hour cache; no code to change. The README's caveat "not on for every account" now holds only before 2.1.314; reworded in both READMEs.
- The same gate (`i5o`) refuses with `near_limit` when the quota status is not `allowed` (`ki()` = `currentLimits`, e.g. `allowed_warning`); 2.1.312 had it too. The payload's `rate_limits` carries `used_percentage` and `resets_at`, not that status, so near a limit `compact ~` can promise a compaction that will not come. Said in the README; not drawn.
- VS Code and Desktop now summarize while idle and use the summary on return if the cache has gone cold. Neither draws the status line.
- `/rename`'s name no longer vanishes during a permission or plan prompt. The line shows `session_name`; nothing to change.
- `FORCE_HYPERLINK=false` now turns hyperlinks off. The line's PR link is its own `STATUSLINE_LINKS`; it reads no `FORCE_HYPERLINK` (`git grep`: nothing).
- The Bash tool's shell drops inherited `which` functions; hook `if` on `Monitor(...)` matches like `Bash(...)`; Bash hooks now see Monitor's commands. The line uses no `which`, the mod is a module with no `if` hooks.
- `permissions.blockWritesOutsideWorkingDirectories` stops Write/Edit/NotebookEdit outside the working directories. The mod's bridge file in `$TMPDIR` is written by its own code, not by those tools.

**Ideas.** None to build. `near_limit` could be guessed from `rate_limits.*.used_percentage`, but the warning threshold is the server's (`surpassedThreshold`), not in the payload; a guess would trade one wrong mark for another. Held.

## 2026-10-28 — Claude Code 2.1.312: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.312 (`claude --version`); 2.1.311 was checked here on 27.10, so only 2.1.312 is new. Mostly gateway, VS Code, cloud, Slack and agent-view fixes.

**Gate on 2.1.312.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.312", `claude plugin validate --strict` passed for the mod.

**Read against the code.**
- The status line payload is built as in 2.1.311: the same fields in the same order, `effort:{level:LH(model, effort)}`, `rate_limits` when `five_hour`, `seven_day` or `spend_limit` is there (`strings | grep -F 'effort:{level:'` over both binaries, minified names aside).
- The spinner, OpenTelemetry and transcripts now name the effort level in force, not one picked mid-task before the model applied it. The status line is not named in that fix, and its payload code did not change, so whether `⚡` shows a level picked mid-task before it applies is not checked; the profile check `(≠…)` compares against the settings, which a mid-task `/effort` changes at once either way.
- Usage-limit messages call the 5-hour window the "5-hour limit", not the "session limit". The project already says "5-hour" (README, mod comments) and `5h`/`5ч` in the words; "session limit" appears nowhere (`grep -i`, DEVLOG aside).
- A subagent's `autoCompactWindow` now lowers `CLAUDE_CODE_AUTO_COMPACT_WINDOW`. The line reads neither (`grep`: nothing); `compact ~` is the main session's, from `context_window.context_window_size`, and `subagent-statusline.sh` draws no compaction mark.
- Prompt and agent hooks now run at most 24 at a time per session. The mod is a module (`hooks/hooks.json`: `{ "modules": ["./register.tsx"] }`), not prompt or agent hooks.

**Ideas.** None to build from 2.1.312.

## 2026-10-27 — Claude Code 2.1.311: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.311 (`claude --version`); 2.1.310 was checked here on 24.10, so only 2.1.311 is new. A long entry, mostly background sessions, MCP, Remote Control, VS Code and cloud fixes.

**Gate on 2.1.311.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.311" (regenerated 27.10 08:14), `claude plugin validate --strict` passed for the mod. The root passes only without `--strict`, on two old warnings: `version` unset on purpose (the directory tracks commits) and a `.DS_Store` on disk, git-ignored and not in the repo; 2.1.310 flags it the same way.

**Read against the code.**
- `ultrathink` now runs its turn at xhigh effort. The line will not see it: the payload's `effort.level` is built from the model and the session's setting (`effort:{level:IH(model, effort)}` in the 2.1.311 binary), while the boost is a local of the one request (`"xhigh"` → `ultrathink_boost`). So an ultrathink turn reads `⚡high`, with no `(≠…)`: the check shows only a shortfall, and this is a raise.
- Model ids drop the `[1m]` suffix where it has no effect. The profile check compares families (`haiku|sonnet|opus|fable`), so `"model": "opus[1m]"` in the owner's settings against `claude-opus-5-5` stays quiet. `subagent-statusline.sh` turns `[1m]` into ` 1M` only when it is there, and `belowDefinition` in the mod ranks families too; at worst an agent's label loses its ` 1M`.
- `DISABLE_COMPACT` in settings files and a mod's `$.env.set` can now only turn compaction off. The line already reads it that way (any truthy `DISABLE_COMPACT` or `DISABLE_AUTO_COMPACT` drops `compact ~`); the mod sets no env (`git grep DISABLE_COMPACT -- experiments`: nothing).
- Standard-context sessions over 200K now compact instead of stopping on "Usage credits required for 1M context". The line reads the window from `context_window.context_window_size` and the share from `used_percentage`; the fix changes neither.
- Status line links stay links in background sessions opened from a terminal that supports them. The PR number is an OSC 8 link (`STATUSLINE_LINKS=1`); it now works there too, with nothing to change.
- `SubagentStop` hooks fired about twice a minute per running agent. Nothing here hooks it (`hooks/hooks.json`); the mod hears agents through turn events.

**Ideas.** None to build from 2.1.311. A mark for a turn raised by `ultrathink` would need a signal the payload does not carry; held.

## 2026-10-24 — Claude Code 2.1.310: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.310 (`claude --version`); 2.1.306–2.1.309 were checked here on 21–23.10, so only 2.1.310 is new. Mostly gateway, sandbox, VS Code, cloud and Slack fixes.

**Gate on 2.1.310.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.310" (regenerated 24.10 10:34), `claude plugin validate --strict` passed.

**Read against the code.**
- A mod's `Image` now draws inside tmux and in kitty, Ghostty and iTerm2 3.5+ with fullscreen rendering, where it showed only its `alt` text. The mod draws no `Image` (`git grep -w Image` over `hooks/`: nothing); `/pace` is text bars.
- Background cleanup deleted some recent files when `cleanupPeriodDays` was very large. The owner's settings set no `cleanupPeriodDays` (`grep -c`: 0 in `settings.json` and `settings.local.json`); the line's own file under the config dir is a cache it rebuilds (`.effort-check.json`), and the bridge file lives in `$TMPDIR`.
- Retry without the `effort-2025-11-24` beta behind gateways that reject it. A request header; the line reads effort from the payload (`.effort.level`), not from it.
- Compaction after "Prompt is too long" keeping too much dense text; less memory for non-interactive sessions during compaction. Neither changes the payload the line reads or the mod's turn events.
- Monitor tool on Bedrock, Vertex, Foundry and with telemetry off. The owner runs the first-party API; nothing here waits on a condition.

**Ideas.** None to build from 2.1.310. `Image` now drawing in Ghostty opens a picture in `/pace` (a chart of the week's pace instead of bars) — held, not proposed: the bars already read in a glance, and it would be a new feature, not a fix.

## 2026-10-23 — Claude Code 2.1.309: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.309 (`claude --version`); checked here up to 2.1.308 (earlier today), so only 2.1.309 is new. A long entry, almost all of it sandbox, permission, VS Code, cloud and Slack fixes.

**Gate on 2.1.309.** Line 69/69 (`bash tests/run.sh`), mod 158/158 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, no output) on types "Written by Claude Code 2.1.309" (regenerated 23.10 14:53), `claude plugin validate --strict` passed.

**Read against the code.**
- A mod's `turn.step` hook that names a model by alias no longer fails every request. The mod has no `turn.step` hook (`grep` of `hooks/`); it reads models only from agent definitions (`agents.ts`, `parseDefinition`) to compare families.
- Worktrees and checkouts that Claude Code creates now ignore git replace refs. The line already does so for its branch (`statusline.sh`, `git -c core.useReplaceRefs=false … branch --show-current`); Claude Code came to the same rule.
- `claude remote-control`'s own status line showed `HEAD` outside a git repository. Not this line: `branch --show-current` gives nothing there and `git:()` is not drawn.
- Long tool output previews no longer cut through an emoji and break `jq` on the transcript. The line reads the transcript only for its birth time (`stat`), never parses it.
- `/rename` names reach other sessions after a VS Code reload or a non-interactive `--resume`. The fleet in `/pace` takes its names from the payload's `session_name` written by the line (`fleet.ts`, the line's file), not from that channel.
- A mod's "From the … plugin" label drawn over the menus in VS Code; a clearer error for a hooks module nested too deep. Neither seen here: the owner runs the terminal, and the module loads.
- `sed -i` now runs as an ordinary Bash command and is not restored by `/rewind`. A habit for edits, not the code.

**Ideas.** None to build from 2.1.309.

## 2026-10-23 — pace-band 0.15.1: stale readings, a bar that gives way, «расход»

**Context.** Twenty minutes after 0.15.0 the owner's `/pace` read `7д … ниже графика на 17%` over `→ при 10%/ч (за 16м) кончится 10:56, на 5д 1ч раньше сброса`; each row's last words had wrapped (`ниже графика на` / `45%`, a lone `·` on a line of its own) and the weekly bar had lost its `┃`. The owner asked for «расход» in place of «потрачено» and to check the formatting.

**Root cause, the rate.** The limit history is one store for every session of the machine. Idle sessions, refreshed on their `/pace <seconds>` timer, write their last answer's figures into it: at 01:33 and 01:44 the weekly history took 4, 5 and 1 among the live 6s (`~/.claude/plugins/store/pace-band_inline-6be894aecb28.json`). Each fall and rise read as a change of value, two points in 12 minutes. The same pollution fed the old 10–90-minute rate too. Within a window use only grows, so `withReading` keeps the saved window when a reading is below it, and the first sightings follow the rise only, skipping what is already stored.

**Root cause, the layout.** The bar was `width − 48`, sized for the old words. The new Russian row is 50 characters of words; the row overflowed and the engine squeezed single cells and words out of it. The bar now takes what the longest row's words leave (`width − label − words − 1`, 10 to 40).

**Also.** `потрачено 6%` → `расход 6%` (owner). `notified:seven_day` is already set for this week's reset: the once-per-reset notification most likely went to a false alarm, and a real shortage this week would get the band but no notification. Left as it is: the store is written by live sessions.

**Gate.** Mod 158/158 (4 new: a lower reading not stored, the stale history of 23.10 makes one point an hour, a 70-column pane in Russian keeps every row within 70 and its `┃`, both surfaces), `tsc` clean. Reverse check: on the old `pace.ts` and `register.tsx` the 4 new tests fail.

## 2026-10-23 — pace-band 0.15.0: each figure named, the forecast's condition first

**Context.** After the rate fix the owner found the two lines ambiguous as worded and chose the proposed variant A, asking for it shorter, spans without minutes past two hours, and both languages checked. The ambiguities: `запас 16%` read as 16 % of the limit left (94 % was); `кончится Ср 05:13` stood as a fact, with no subject, against the reserve beside it; the basis (`темп за час`) came last, after a `·`, with no figure; `22% времени` named no time.

**Decision** (owner: "Бери А"). Before → after, on the readings of 23.10:
- `6% лимита · 22% времени · запас 16%` → `потрачено 6% · прошло 22% · ниже графика на 16%` (`расход` in 0.15.1); `6% used · 22% elapsed · 16% under schedule`. Ahead: `выше графика на 12%`, `12% over schedule`; even: `по графику`, `on schedule`.
- `→ кончится Ср 05:13 (через 5д 3ч), за 6ч 47м до сброса · темп за час` → `→ при 0,77%/ч (за 1ч 30м) кончится Ср 05:13, на 7ч раньше сброса`; `at 0.77%/h (last 1h 30m) runs out Wed 05:13, 7h before reset`. The `через …` span is dropped: the clock time says it, and `на 7ч раньше сброса` no longer collides with a second `за`.
- `→ хватит до сброса Ср 12:00 (~19% лимита) · …` → `при 0,12%/ч (за 9ч) хватит до сброса Ср 12:00, будет ~22%`; `at 0.12%/h (last 9h) lasts to reset Wed 12:00, ~22% used by then`. The window's average reads `(среднее)`, `(average)`.
- The band's warning takes the same words: `7д ниже графика на 30% → кончится Пн 12:00`; `⇡+12` stays for a window over its time.
- Spans (`fmtSpan`, used only by the forecast): minutes under two hours (`45м`, `1ч 30м`); past that, to the nearest hour (`7ч`, `5д 4ч`, `2д`).
- Russian writes a decimal comma in /pace (`0,12`, `6,5%`; `fmtPct` and the new `fmtRate` take the words). The turn line keeps its dot: it sits beside the status line's `$+0.63`.

**Gate.** Mod 154/154 (`pace.test.ts`: spans, decimals; the pane tests carry the new words in both languages and check that no English word is left in Russian), `tsc` clean, `validate --strict` passed, line 69/69. Version 0.15.0 (0.14.0 before); both READMEs and the mod's README follow the words. The screenshot `docs/screenshots/pace-pane.png` still shows the old words.

## 2026-10-23 — The weekly forecast: rate from tick to tick

**Context.** The owner's `/pace` read `7д 6% лимита · 22% времени · запас 16%` over `→ кончится Ср 05:13 (через 5д 3ч), за 6ч 47м до сброса · темп за час`, and asked whether that is a mistake. It was. The weekly window comes in whole percents. The stored readings (`~/.claude/plugins/store/pace-band_inline-6be894aecb28.json`) had 5 % first seen Thu 16:42 and 6 % at Fri 01:09: one point in 8.5 hours, about 0.12 an hour. The rate took the oldest reading 10–90 minutes back (5 % at 00:07), so the one tick inside it read as 0.77 an hour, six times the real one, and that ran out before the reset. Not a chance case: early in a week any tick in the last 90 minutes is at least 0.67 an hour, over 130 hours more than the limit; with no tick the rate is 0 and the forecast says the limit lasts at today's use. It jumped between two wrong answers.

**Decision** (owner: "вариант 1"). The rate runs between first sightings, the moments a value changed: from the earliest one in the lookback to the latest one, and when nothing changed in the lookback, from the change before. Since the latest change it is no faster than one point in the time gone without one. For the owner's readings: one point in 507 minutes, the limit lasts, about 21 % at the reset. The 5-hour readings, in tenths, change at almost every reading, so they keep their old rate. The words for a recent rate name how far back it is measured (`темп за 8ч 43м`, `8h 43m rate`), since it is no longer an hour.

**Gate.** Mod 153/153 (3 new in `pace.test.ts`, the readings of 23.10 among them), `tsc` clean, `validate --strict` passed, line 69/69. Reverse check: on the old `pace.ts` the 3 new tests fail, and so do 4 pane tests that now expect the span.

**Open.** The owner found the two lines ambiguous as worded: reworded in 0.15.0, above.

## 2026-10-23 — Claude Code 2.1.307 and 2.1.308: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.308 (`claude --version`); checked here up to 2.1.306 (21.10), so 2.1.307 and 2.1.308 are new. 2.1.308 says only "bug fixes and reliability improvements".

**Gate on 2.1.308.** Line 69/69 (`bash tests/run.sh`), mod 150/150 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.308" (regenerated 23.10 01:14), `claude plugin validate --strict` passed.

**Read against the code.**
- Subagent transcripts no longer record placeholder token usage and an empty stop reason for streamed responses. Seen in the files: the agents' transcripts of 15–16.10 (2.1.296) carry `stop_reason: null` and `output_tokens` of 2, 3, 8 or 16 on every assistant line. Nothing here reads them: the line takes the session's `transcript_path` only for its birth time (`statusline.sh`, session time), `subagent-statusline.sh` reads no transcript, and the mod's agents' share takes `e.usage` from `turn.complete` (`register.tsx`, the `turn.complete` hook), an event, not the file. Whether that event carried the same placeholder before 2.1.307 is not known; the 18.10 reading (`agents 3.2% tok` against an agent of 43.8K tokens by its task notification) does not look like one. The open premise in RESUME stands as written.
- With `CLAUDE_CODE_DISABLE_1M_CONTEXT` set, a `[1m]` alias no longer fails as model-not-found. The owner's settings and environment do not set it (`grep` of `~/.claude/settings.json`, `env`, 23.10); the line only shortens a `[1m]` tag for display (`subagent-statusline.sh`, `short_model`).
- Fork subagents launched together are told which launch is their own; tool calls that do not parse are retried up to twice; the `claude_code.safety_event` OpenTelemetry event. None reaches the line or the mod: no OpenTelemetry here, and the mod hears agents by their events, not by how they were launched.
- Fewer "Autocompact is thrashing" errors in turns heavy with PDFs and images. The `compact ~` mark is worked out from the idle rule and does not depend on it.

**Ideas.** None to build from 2.1.307 or 2.1.308.

## 2026-10-21 — Claude Code 2.1.305 and 2.1.306: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.306 (`claude --version`); checked here up to 2.1.304 (20.10), so 2.1.305 and 2.1.306 are new.

**Gate on 2.1.306.** Line 69/69 (`bash tests/run.sh`), mod 150/150 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`, exit 0) on types "Written by Claude Code 2.1.306" (regenerated 21.10 18:34), `claude plugin validate --strict` passed.

**Read against the code.**
- A mod's docked pane now stays within 45% of the terminal's width. `/pace` lays itself out from `e.props.bodyColumns` (`register.tsx`, the `Pane` render: `width = max(30, bodyColumns)`, bar `min(40, max(10, width − 48))`), so it follows the narrower pane; the band beside it gets the rest of the row (`bodyColumns` is the transcript's column beside a docked `Pane`, per the types). The floor of 30 now bites sooner: below about 67 columns the pane is under 30 cells and the tree is laid out wider than it, left to the engine to wrap or cut. Not seen; the owner's terminals are wider.
- `/effort` and `/autocompact` now apply when the model name differs from a `modelOverrides` value by case or a `[1m]` tag. The line's profile check reads `effortLevel` and `model` from the settings, not `modelOverrides`, and the owner's settings have no `modelOverrides` (`grep` of `~/.claude/settings.json`, 21.10): nothing to follow.
- Claude no longer names the wrong model for a subagent that fell back to another one. That is what Claude is told; the mod's toast for an agent below its definition reads the agent's own events, and the subagent rows read the payload.
- A mod's `Image` now draws in iTerm2 3.5+: the mod draws no `Image`.
- 2.1.306: no needless compaction in sessions with many MCP tools. Fewer surprise compactions; the line's `compact ~` mark is worked out from the idle rule and does not depend on it.

**Ideas.** None to build from 2.1.305 or 2.1.306.

## 2026-10-20 — Claude Code 2.1.304: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Installed: 2.1.304; checked here up to 2.1.303 (19.10), so only 2.1.304 is new.

**Gate on 2.1.304.** Line 69/69 (`bash tests/run.sh`), mod 150/150 (`claude plugin test`), `tsc` clean (`npx -p typescript tsc -p .`) on types "Written by Claude Code 2.1.304", `claude plugin validate --strict` passed.

**Read against the code.**
- `CLAUDE_CODE_AUTO_COMPACT_WINDOW` now takes `k`/`M` suffixes. The line does not read that variable. The one it reads, `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`, is parsed the same in 2.1.303 and 2.1.304 (`strings` of both: `a.CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS??e?.minTokens`, a finite number or the default, floor kept), so the line's plain-digits check still matches the engine.
- Mod buttons with the same label and no `key` lost clicks: every `Button` in `register.tsx` has a `key`, so the mod was not hit.
- `settings.read` hooks now get each settings layer: the mod registers no such hook; it only calls `$.settings.read()`, and `tsc` is clean on the new types.
- A failed mod reload no longer removes the tools and commands of the version that stays loaded: a broken edit in this working copy now leaves running sessions on the old `/pace`. New sessions still load the broken code, so the worktree rule stands.
- A transcript line now names a plugin that, running first, skips one of the mod's hooks: a ready sign if the mod is ever loaded twice (working copy and an installed `pace-band@tsalkin`).
- Pro/Max get a warning when resuming an idle conversation would cost a noticeable share of the 5-hour window. The fleet in `/pace` already shows whose cache went cold and how many tokens a re-read costs, for every session and before anyone resumes; the engine's warning comes at the resume itself. They overlap, they do not replace each other.
- `tool.check` gets `decider: "person"` and `e.isReadOnly`; the mod checks no tools.

**Ideas.** None to build from 2.1.304.

## 2026-10-19 — Claude Code 2.1.303: nothing to change

**Context.** The owner asked what the new releases change and what the project could use. Installed: 2.1.303 (`claude --version`). The hub's watcher lists 2.1.295 → 2.1.303 fleet-wide; this project checked up to 2.1.302 on 17.10, so only 2.1.303 is new here. Its changelog entry reads "Bug fixes and reliability improvements", nothing more.

**Gate on 2.1.303.** Line 69/69 (`bash tests/run.sh`), mod 150/150 (`claude plugin test`), `tsc` clean on types "Written by Claude Code 2.1.303" (regenerated 19.10 06:56), `claude plugin validate --strict` passed.

**The binary, 2.1.302 against 2.1.303.** The places the line rests on, compared by `strings` with short names masked: the status line payload's `rate_limits` builder (`five_hour`, `seven_day`, `spend_limit` behind a gateway only), `used_percentage`, `prompt_cache`, `refreshInterval`, `idleCompaction`, `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`, `autoCompactEnabled` and the idle-compaction timer (`fireAtFraction`, 0.9). Same code in both; only the bundle's chunk names differ.

**Seen on the way, not new.** The payload's `rate_limits` still carries only the five-hour and weekly windows. The per-model weekly windows (`seven_day_sonnet`, `model_scoped` such as "Fable") live in Claude Code's own usage schema and `/usage`, not in what the status line gets; the line cannot show them until the payload does. Already so in 2.1.302.

**Ideas.** None from 2.1.303.

## 2026-10-18 — pace-band 0.14.0: the language and the refresh in one /pace

**What.** The owner typed `/pace 20 en`, then `/pace en 20`: both got the usage text, and only a following `/pace 20` took, so the language stayed as it was. The owner: "сделай что бы можно было задавать оба значения одной командой через пробелы в любой последовательности". Now `/pace` takes a language word, a number of seconds, or one of each, split on spaces, in either order. Two of a kind (`en ru`, `20 30`), a word it does not know, or a period out of range sets nothing and answers the usage, so a half-applied command cannot happen on a typo. The language is set first and the refresh answers in it; the two answers are joined with ` · `. Each change is its own `$.config.set`, as before; a set that took opens the pane when it is closed. The usage text and the command hint (`[en|ru|auto] [seconds]`) say it.

**Tests.** 150 (4 new, all red on 0.13.1): both orders set both rows and open the pane once; `0 ru` answers the refresh in Russian; `en ru`, `20 30`, `20 de`, `3 en`, `en 7200`, `en20` set and open nothing; a refused pair says so twice and opens nothing. Gate in a worktree: mod 150/150, `tsc` clean on types written by 2.1.302, `validate --strict` passed. The line is not touched.

**Not seen yet.** Two `/config` changes in one command each reload the module (the types: "a change to them reloads the plugin"); the tests' engine does not reload. 0.13.1 already wrote `/config` and then opened the pane in the same handler, and the owner saw `/pace 20` work, so a call after a set holds; whether the second set lands live is shown by the owner's first `/pace en 20`.

## 2026-10-18 — pace-band 0.13.1: /pace with a parameter opens the pane too

**What.** The owner ran `/pace 20` live: the answer came ("refresh every 20s"), `refresh: 20` landed in `pluginConfigs.pace-band@inline.options` of `~/.claude/settings.json`, and no pane opened. The owner: "запуск команды /pace в первый раз с параметром - должен запускать мод, сейчас команда просто установила параметр и не запустила мод". Now `/pace <seconds>` and `/pace en|ru|auto`, once the change is set, also open the pane when it is closed; an open pane stays open (a parameter never toggles it shut, as bare `/pace` does). A refused change or a parameter it does not know opens nothing and answers as before. `setLanguage` now says whether it set the language, as `setRefresh` already did.

**Tests.** 146 (3 new): `/pace 20` opens the closed pane and a second `/pace 10` neither opens again nor closes it; out of range or refused opens nothing; `/pace ru` opens, `/pace de` does not. The two that open were red on 0.13.0. The language tests' writer now answers `ui.open`, since a set language opens the pane. Gate in a worktree: mod 146/146, `tsc` clean on types written by 2.1.302, `validate --strict` passed, line 69/69.

**Not seen yet.** Whether the pane opened by the command survives the reload a `/config` change brings: the state keeps `paneOpen`, the pane itself is the engine's. The owner's next `/pace 20` in a session with the pane closed shows it.

## 2026-10-18 — pace-band 0.13.0: the band and /pace refresh while the session is idle

**What.** The owner asked for a monitor that keeps updating while its session sits idle, then: "делай оба и проверь можно ли включить в командную строку /pace параметр обновления в секундах". Two timers, one per layer:
- *The line.* `"refreshInterval": 30` added to `statusLine` in the owner's `~/.claude/settings.json` (Claude Code re-runs the command every N seconds; changelog: "Added `refreshInterval` status line setting"). The READMEs already advised it (README line 136); the owner's settings did not have it. New sessions take it.
- *The mod.* `$.clock.every` (engine types, `clock.every`) restarted at `session.start` and at each main-loop `turn.start`, interactive sessions only. A tick reads the limit readings every session stored, the fleet when `/pace` is open, and asks `$.ui.invalidate('ui.render')`: the band, the hint and `/pace` measure their forecasts against the clock while drawing, and the engine draws them again only on its own events. A new option `refresh` (number, seconds, default 30; 5–3600, 0 off, anything else the default), a `/config` row, and `/pace <seconds>` sets it as `/pace en|ru|auto` sets the language. The timer restarts at once on the command; the reload the change brings restarts it the same way.

**Why at each turn too.** A `/clear` starts the session's state over with no `session.start` (0.8.2), while the module goes on. A timer started with the old `$` would write to the old state. The next main-loop turn's `$` is the one that writes to the new state, so the timer restarts there; the module keeps one timer and cancels it before starting another.

**Can `/pace` set the line's `refreshInterval`?** No. `$.settings` only reads; `$.config.set` takes `/config` rows (the panel's own and plugins' `userConfig` fields), and `statusLine` is not one. Writing `settings.json` with `$.fs.write` would work, and is not done: the owner's settings are changed by the owner's act. So `/pace <seconds>` sets the mod's timer; the line's stays in `settings.json`, and the READMEs say so.

**The agents' share, seen live.** A `mekhanik` agent spawned in this session ended inside the main turn; the turn file then read `last turn 72s · $+0.63 · ctx +2% · agents 3.2% tok` (the agent: 43.8K tokens by the task notification). So the share reaches the line when the agent ends before the main turn does. RESUME's premise, whether the main loop's `turn.complete` usage leaves out its agents' tokens, stays open: at 3.2 % the two readings differ by under a tenth of a point; it needs a turn where the agents do most of the work. Not yet seen either: an agent that ends after the main turn. In the terminal agents run in the background and their result arrives as a new main-loop turn, whose `turn.start` empties the agents' list, so the share would live on the line only until that turn ends. The 13 turn files of 17–18.10 had no share; the only one of their sessions with real agent calls (`628e51e2`) started 16.10, before 0.12.0.

**Gate.** Mod 143/143 (11 new in `hooks/refresh.test.ts`), `tsc` clean, `validate --strict` passed (a `number` `userConfig` field accepted), line 69/69. Reverse checks: no `cancel` before a restart → 2 red (doubled ticks, `/pace 0` still ticking); no `invalidate` → 6 red; no store read on a tick → the pane test red; the timer in a headless session → 1 red.

## 2026-10-17 — Claude Code 2.1.302 checked; the compaction mark follows auto-compact

**What.** The owner, of the three gaps below: "вариант 1", the documented ones. `compact ~` now also needs auto-compact on: not `DISABLE_COMPACT` or `DISABLE_AUTO_COMPACT` (`1`, `true`, `yes`, `on`, any case, as Claude Code reads them), and no `autoCompactEnabled: false` in the first settings file that names it, the global config (`${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json`) last, as Claude Code falls back to it. A `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS` under 100K counts as 100K. The experiment is left alone: the READMEs say the line cannot see it and name `STATUSLINE_SHOW_IDLE_COMPACT=0`.

**Gate.** Line 69/69 (5 new: auto-compact off in the user's settings, in the global config only, on in the settings over off in the global config, `DISABLE_AUTO_COMPACT=True`, the 100K floor), no other expected output changed. Reverse check: on the old `statusline.sh` the 4 that expect `→` are red; the one that expects the mark green on both.

**Gate on 2.1.302, before the change.** Line 64/64, mod 132/132, `tsc` clean on types written by 2.1.302 (`.claude-plugin/types/claude-code/index.d.ts`, 08:24), `validate --strict` passed. No mod API change in the changelog.

**The `Idle compaction` row in `/config`.** It writes `idleCompaction` to the user's `settings.json` (the binary: `P({idleCompaction:e})`, the row shown only when the setting's source is `userSettings` or default), the file the line already reads. Nothing to change for the switch itself.

**Found in the binary, not handled by the line.** Whether a session is compacted when idle hangs on two more things the `compact ~` mark ignores:
- Auto-compact. The check returns `compaction_off` when auto-compact is off (`DISABLE_COMPACT`, `DISABLE_AUTO_COMPACT`, or `autoCompactEnabled: false`, read from the user's settings or the legacy `~/.claude.json`). With auto-compact off the line still says `compact ~HH:MM`, and the cache goes cold.
- A server experiment, `tengu_sunny_locket`, with `mode` one of `off`, `log`, `compact`, `compact_on_return` (anything else counts as `off`), plus optional `minTokens` and `fireAtFraction` (0.5–0.95, default 0.9, i.e. the 54 minutes). The owner's cached value is `{"mode": "compact"}`, so the owner's line is right; a user outside the `compact` arms gets a mark for a compaction that never comes. `compact_on_return` was already in 2.1.301.
- `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS` has a floor of 100K in the engine; the line takes a lower value as given.

Taken: the first and the third (above). The experiment is not read: `cachedGrowthBookFeatures` in `~/.claude.json` is an internal cache, not a documented interface. The lasting way is a field in the payload, to ask Anthropic for.

## 2026-10-17 — the line: a compaction mark for sessions compacted when idle

**Context.** The last of the three ideas stopped on a fact: since Claude Code 2.1.290, a conversation of 200K tokens or more left idle about 54 minutes is compacted before its one-hour cache expires, so for such a session `◈ →HH:MM` names an event that never comes. The payload still carries no signal of it. The owner, on waiting for one or working it out from the rule: "считать по правилу".

**What.** In the warm cache block, `→HH:MM` becomes `compact ~HH:MM` (`сжатие ~HH:MM`), six minutes before the cache's `expires_at`, when: the payload's `prompt_cache.ttl` is `1h` (a five-minute cache has no idle compaction, and the payload says which: no guessing at the TTL); the context is at or over the threshold (`context_tokens`, the line's own `used_percentage × context_window_size`, within half a percent of the window; `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`, else 200 000); that time is still ahead; and `idleCompaction` is not `false` in the settings (the project's local, the project's, then the user's: the first that names it wins). `STATUSLINE_SHOW_IDLE_COMPACT=0` keeps `→`. The `~` says it is the rule's time, not the engine's word. If the engine changes the rule, the check of each new Claude Code version (line L1) is where it shows.

**What bit us.** The first draft read the settings with `jq -s '… | .[0] // true' local project user` and printed `true` with the owner's `false` in the user's file. The fault: `false // true` is `true` in jq, so a `false` could never win; now the first value is taken with `if length == 0 then true else .[0] end`. The draft blamed a second fault as well, `jq` stopping at a missing file. The CANI of 17.10 tried the two one at a time and cleared it: jq 1.7.1 reads past a missing file, exits 2 and still prints the result. The false `true` came from `//` alone. Only existing files still go to jq, which keeps it from exiting 2. Test 49 holds the real fault: with `.[0] // true` back it goes red; passing the missing files again keeps it green, as it should.

**Gate.** Line 64/64 (6 new: the mark in English and Russian; `→` kept when turned off in the user's settings beside a project file that does not name it, below a raised threshold, on a five-minute cache, and with the block hidden), no other expected output changed. Reverse check: on the old `statusline.sh` the two that expect the mark are red, the four that keep `→` green. Mod 132/132 untouched.

## 2026-10-17 — pace-band 0.12.0: the agents' share of the turn, in tokens

**Context.** The second idea stopped on a fact: the agents' cost. The engine reports a subagent's turn in tokens (`turn.complete` `usage`: input, output, cache read, cache write, and the model), with no dollars, and `AgentInfo` has no cost. The owner, on tokens or dollars: "В токенах".

**What.** Each agent the turn started keeps the tokens its loop's `turn.complete` events report, summed (a teammate ends more than one turn). The main loop's own tokens come from its `turn.complete`. The turn line gains `agents 60% tok` (`агенты 60% токенов`): the agents' tokens against theirs plus the main loop's, every kind together. An agent that ends after the main loop rewrites the line; an agent of an earlier turn does not count toward the next one (a background agent that outlives its turn is dropped from the share, as from the list). `/pace` shows each agent's own tokens once it has ended (`ispolnitel · opus · done · 1.2k tok`).

**Not checked.** That the main loop's `usage` leaves its agents' requests out. The contract says "its real requests' token counts" and no more. If the main count included them, the share would read low. To see live: a turn with one agent, the agent's tokens in `/pace` against the share on the line.

**Gate.** Mod 132/132 (5 new in `hooks/agents.test.ts`), `tsc` clean, `validate --strict` passed, line 58/58. Reverse check: on 0.11.0's `register.tsx` the 4 tests that expect a share or a count are red; the one for an earlier turn's agent green on either.

## 2026-10-17 — pace-band 0.11.0: the quiet hint, under the prompt instead of in it

**Context.** Of the three ideas stopped on a fact, the first: `virtualText` is not drawn in the empty prompt box, so the hint goes where it can be drawn. The owner: "делай Дописывать в конец строки подсказок под полем".

**What.** A `ui.render` hook on `PromptHint` sets its `tail` (`next({ ...e, props: { ...e.props, tail } })`): the terminal keeps its own line, pills and all, and draws the tail dim at its end. One word per window that is spent ahead of its time (`5h ⇡6 · ~94% at reset`) or runs out before its reset (`5h out 14:20`), then `· /pace`; nothing for a window on pace or in reserve that lasts. Another mod's tail stays first. English and Russian (`5ч ⇡6 · к сбросу ~94%`, `5ч кончится 14:20`). The band is unchanged: it stays for what needs action; the hint line says what the status line's `⇡` says, with the forecast.

**Gate.** Mod 127/127 (5 new in `hooks/pane.test.ts`), `tsc` clean on types written by 2.1.301, `validate --strict` passed, line 58/58. Reverse check: with the hook on another component, the 4 tests that expect a word are red; the "on pace" one green on either.

## 2026-10-17 — pace-band 0.10.0: five of the eight held ideas; three stopped on a fact

**Context.** The owner, on the eight ideas of Claude Code 2.1.295–2.1.300 held in RESUME: "возьми восемь идей в работу". Each was checked against the types written by Claude Code 2.1.301 (`.claude-plugin/types/claude-code/index.d.ts`) before any code. Five hold as written and are built; three rest on a premise the contract does not bear, and stop there for the owner (below). Work in a worktree on the branch `mod-ideas`; on the owner's word ("включай 0.10.0 Перенеси в main") fast-forwarded into `main` the same night, gate re-run in the main working copy (mod 122/122, `tsc`, `validate --strict`, line 58/58). Live in every session of the owner from then on; not pushed; not yet seen live.

**Built (pace-band 0.10.0).**
- **A native notification** (2.1.295, `$.ui.notify`): when a limit window starts to run out before its reset (the band's own condition, `runsOutEarly`), one notification per window and reset, in the band's words (`5h ⇡+12 → out 14:20`, title `pace`). The reset already told is kept in the store, shared by every session of the machine, so two sessions do not both say it. Interactive sessions only. A refusal (a hook's deny, `notifications_disabled`) is swallowed: the band still says it. The owner's settings have no `Notification` hooks and no `preferredNotifChannel` (auto: Ghostty).
- **The band's warning as one pressable row** (2.1.295, `Button` with `Text` children): the warnings are now a plain Button, hotkey `p`, that opens `/pace`; a second press while it is open does nothing. The compact button and `×` stay as they were.
- **`bold` → `weight`** (2.1.299): every `bold` in the pane is `weight="semibold"`, which is what `bold: true` already read as.
- **The turn's agents in `/pace`** (2.1.300, `$.ui.view({ agentId })`): every agent the last main turn started (an `agent.spawn` hook keeps them; a main `turn.start` starts the list over, a subagent's does not), with its type, model family and status from `$.agent.list()`, the description dim. A press opens the agent's transcript in the main view. The cost column of the idea is not built: see "agents' share" below.
- **A warning, never a fix, for an agent below its definition** (2.1.300, `agent.spawn`): after the spawn starts, its resolved model is held to the definition's `model:` (`~/.claude/agents/`, or `$CLAUDE_CONFIG_DIR/agents/`, then the project's `.claude/agents/`, which wins; by `name:`, else the file name), with the line's own scale: haiku < sonnet < opus, Fable off the scale, `inherit` held to nothing. Smaller: a 10-second toast, `agent ispolnitel starts on sonnet, its definition names opus`. The spawn is returned as the engine answered it. Forks, resumes and headless runs are not checked. Effort cannot be checked here: `agent.spawn` carries no effort; the line's subagent rows still do that.

**What bit us.** `claude plugin validate --strict` listed `agent.spawn` as a gating hook without `.catch`. The mod loads in every session of the owner, so a hook on every agent's start is the riskiest thing it has. It now ends in `.catch(($, e, next) => next(e))`: whatever fails in the mod, the spawn goes on. A test breaks the state write and expects the spawn's own answer; that test is green with the `.catch` removed as well (the engine already passes over a failed hook), so it guards the behaviour, not the `.catch` itself.

**Gate.** Mod 122/122 (`claude plugin test`; 101 before, 21 new in `hooks/agents.test.ts` and `hooks/pane.test.ts`), `tsc` clean on types written by 2.1.301, `validate --strict` passed, line 58/58. Reverse check: on the old `register.tsx` 11 of the new tests are red (notification, the pressable row, the agents in `/pace`, the warning in both languages); the rest are the "nothing said" cases and the pure parser, green on either. Minimum Claude Code now 2.1.300 (`$.ui.view`), in both READMEs, the mod's README and the marketplace entry.

**Stopped on a fact, for the owner.**
- **A quiet hint in the empty prompt box (`virtualText`, 2.1.300).** The contract says of `virtualText`: "Not drawn in the empty box, by a remote host, or in screen-reader mode" (`PromptDecoration`). The idea was the empty box, so it cannot be built as written. What can: `PromptHint`'s `tail`, dim text at the end of the hint line under the prompt (`? for shortcuts`), drawn on the terminal only. Not built: a change of the idea is the owner's.
- **The agents' share of the turn's cost (2.1.299), and the cost column of the agents in `/pace`.** A subagent's `turn.complete` carries `usage` in tokens (input, output, cache read, cache write) and the model, no dollars; `AgentInfo` carries no cost. Dollars mean a price table in the mod, kept by hand against every price change (2.1.296 changed Sonnet 5.5's cache reads, for one). Tokens need none. Not built: which unit is the owner's.
- **A compaction mark instead of the cache-expiry mark (2.1.299).** The idea waited "once the payload shows it". It still does not: the compaction triggers are `manual | auto | plugin | precompute`, none idle, and nothing in the status line's payload says a session will be or was compacted while idle. A mark computed from the changelog's rule (200K tokens, about 54 minutes, `idleCompaction`, `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`) would be a guess at the engine's timing. Not built.

## 2026-10-16 — Claude Code 2.1.301: nothing to change

**Context.** The owner asked what the new releases change and what the project could use. Installed: 2.1.301 (`claude --version`). The hub's watcher lists 2.1.295 → 2.1.301 fleet-wide; this project checked up to 2.1.300 on 15.10, so only 2.1.301 is new here.

**Gate on 2.1.301.** Line 58/58 (`bash tests/run.sh`), mod 101/101 (`claude plugin test`), `tsc` clean (`bunx -p typescript tsc --noEmit -p .`) on types "Written by Claude Code 2.1.301" (regenerated 16.10 07:21), `claude plugin validate --strict` clean for the mod.

**What touches us, and does not break.**
- A mod hook's `.catch` now runs only when the hook throws or times out. The mod has no hook-level `.catch`; its one `.catch` is on a promise (`$.session.id()` in the `Pane` render).
- `$.env.set` resolves differently: the mod does not call it.
- `fable`/`best` now retry once on the previous Fable model when the newest is not available. The line compares families only (`family()` in `statusline.sh`), so such a retry shows no drift; `best` names no family and is not compared. The owner's settings say `opus[1m]`: no effect today. A drop to an older generation of the same family stays invisible to the line; noted, not taken.
- Dim text fixed again on the dark ANSI theme and 16-colour terminals (faint inside filled boxes): `/pace`'s dim labels may look a little different there.
- A switch to a model with a smaller window is now summarised by the previous model first: the line reads the new window from the payload, nothing to do.
- Not ours: `Input` with `rows`, the tree above the question dialog (Markdown, 48 rows outside the terminal), `$.model.fork`, OpenTelemetry fields, `CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS` (unattended runs; a fleet matter for the hub, not this project).

**Ideas.** None new from 2.1.301. The ideas of 2.1.295–2.1.300 still wait for the owner (RESUME, "Loose ends").

## 2026-10-16 — released during the directory review

**Context.** The plugin has been with Anthropic's reviewer since 03.10 with no decision. On 16.10 the owner lifted the hold on pushes: "учитывая сколько прошло времени и все нет прогресса в статус лини на антропике — делай выкат".

**Gate before the push.** Claude Code 2.1.300. Line 58/58 (`bash tests/run.sh`), mod 101/101 (`claude plugin test`), `tsc` clean, `claude plugin validate --strict` clean for the mod; the root plugin fails `--strict` only on the known `version` warning (Claude Code tracks it by commit).

**Released.** The owner pushed `main`: `6dfff89..3a6f2b3`, 20 commits, checked by `git ls-remote`. Out with it: the profile-drift marks (12.10), the agent's type on nameless subagent rows (08.10), pace-band 0.9.0 (the fleet in `/pace`) and 0.9.1 (a subagent no longer restarts the last turn's count).

**The directory.** The push is a new version of the submission; the queue does not reset (portal, 06.10). "Uses a credential" on the guard test and on `plugin.json` will likely come back on it, left for the reviewer by the owner's word of 06.10. Nothing is published there yet.

## 2026-10-15 — Claude Code 2.1.300: nothing to change, three ideas for the mod

**Context.** The owner asked what the new releases change and what the project could use. Installed: 2.1.300 (`claude --version`); the hub's watcher lists 2.1.295 → 2.1.300 as unreviewed fleet-wide, but this project checked up to 2.1.299 already, so only 2.1.300 is new here. The changelog cache (`~/.claude/cache/changelog.md`) now starts at 2.1.300.

**Gate on 2.1.300.** Line 58/58, mod 101/101, `validate --strict` clean, and `tsc` clean in the main working copy: the generated types now say "Written by Claude Code 2.1.300", so the red of the morning (types written by a 2.1.296 session) is gone, as expected.

**What touches us, and does not break.**
- Local transcripts now also record each request's system prompt, tools and parameters, so they grow faster. The line reads only the transcript's birth time (`stat`), and the fleet reads its own `pace-band-*` files, not transcripts: no cost to us.
- `dimColor` fixed again under the dark ANSI theme and on 16-colour terminals: `/pace`'s dim labels.
- A note about mod hot-reloading no longer shows in the transcript as if the owner typed it: the mod loads from this working copy and reloads on every saved edit.
- `/autocompact` no longer warns when a smaller auto-compact window is chosen; the subagent rows' `autoCompactWindow` gap (10.10) stays as it was.
- `updatedInput` of PreToolUse/PermissionRequest hooks is now validated, and SessionEnd hooks run on exit with a background command: neither plugin has such hooks.

**Ideas, not taken.**
- `virtualText` in the prompt's decorations: a quiet hint in the empty prompt box (`5h runs out ~14:20 · /pace`) for a window running ahead, softer than the band, which stays for what needs action.
- `$.ui.view({ agentId })`: with the agents' share of the turn (idea of 2.1.299), `/pace` could list the turn's agents with their cost and open one's transcript on a press.
- `agent.spawn` may now rewrite a workflow agent's `model` and `prompt`. The line already shows an agent run below its definition; the mod could correct it at spawn. That would be a silent change to what the owner chose, so it is a warning or nothing, and only on the owner's word.
All three wait for the owner and for the directory's decision.

## 2026-10-15 — Claude Code 2.1.299: subagent turns broke the last turn's cost (pace-band 0.9.1)

**Context.** The owner asked what the new release changes and what the project could use. Installed: 2.1.299 (`claude --version`). On their word ("Да исправь сейчас") the fix below went in the same day.

**The break.** `turn.start` now fires for subagents' and teammates' runs too, told apart by `e.agentId` (absent on the main loop). The changelog says so, and so does the generated contract at `TurnStartInput`: "a hook that follows the main loop alone returns `next(e)` first when `e.agentId !== undefined`". The mod's handler assumed the main loop only (its own comment said so) and reset the turn's starting figures on every start. A subagent spawned mid-turn therefore restarted the count, and the line showed only what was spent since the last agent started. The new test shows it: a turn of $1.00 shown as `$+0.58 · ctx +2% · 5h +1`. The gate was green on 2.1.299 before the fix (line 58/58, mod 99/99, `validate --strict` clean): no test ran a subagent's `turn.start`. Live in every session of the owner from 2.1.299 on, since the mod loads from this working copy.

**Fix.** `turn.start` returns `next(e)` first for a subagent's run (`register.tsx`). A test runs a subagent's start, measurement and completion inside a main turn and expects the whole turn's cost. Reverse check: the test was written first and was red on the old handler (2 of 101, terminal and desktop); with the fix, 101/101. `tsc` clean (the generated types are gitignored, so a fresh worktree needs them copied from the main working copy before `tsc`), `validate --strict` clean, line 58/58. pace-band 0.9.1. Not yet seen in a live session.

**What changes but does not break.**
- Idle compaction: a conversation over 200K tokens left idle about 54 minutes is compacted before its one-hour cache expires (`idleCompaction: false` turns it off; the owner's settings do not). For such sessions the line's `◈ →HH:MM` (when the cache goes cold) now names an event that will not come: the session is compacted about six minutes earlier instead. The compaction also spends without a turn; the mod counts a measurement after a turn toward that turn, so it probably lands on the last turn shown. Not checked: whether the compaction raises `session.measure`, and whether the status line's payload says a session was compacted while idle.
- `Text`'s `bold` is deprecated for `weight` (`bold: true` reads as `semibold`); `validate --strict` does not warn. Change it at the next touch of the pane. `tabular` and `mono` do nothing in the terminal.
- `dimColor` now dims under the dark ANSI theme and on 16-colour terminals: `/pace`'s dim labels get the look they were written for.
- `/usage`, the limit warning and the status line no longer show over 100 % (anthropics/claude-code#92238). The line clamps context already; nothing to change.
- Mods switched off remotely now unload between turns (see the `tengu_plugin_hooks_modules` note in RESUME).
- `claude plugin test`: render trees carry `part: { plugin }`, and a served `$` method has ten seconds to answer. No test compares whole trees and the mod serves no methods.

**Ideas, not taken.** With subagents' turns now visible, the turn line could say how much of the turn the agents spent (`$+1.00, agents $0.42`): the line already shows totals, and attribution is what only the mod sees. The cache-expiry mark could become a compaction mark for sessions over 200K, once the payload shows idle compaction. Both wait for the owner's word and for the directory's decision.

**At the restart, same day.** `/restart` ran the hub's new step 0 on this very session, and the skill text arrived with `${CLAUDE_SESSION_ID}` already replaced by the session's id: the substitution works live. `compacted-history.py` found one compaction and returned all four of the owner's messages word for word and the four failed calls. The gate at the restart: line 58/58, mod 101/101, `validate --strict` clean, but `tsc` red in the main working copy (`agentId` does not exist in `TurnStartInput`). The code is not at fault: the generated types are rewritten by whichever session loads the mod last, and at 02:14 a session still on Claude Code 2.1.296 wrote them (the file's first line says so); `tsc` was clean at 18:12Z on types written by 2.1.299. A `tsc` red on a field the code reads from a newer release is to be checked against the types file's first line before anything else. Claude Code 2.1.300 is installed since 02:32; its changelog is not in the cache yet and is not checked.

## 2026-10-12 — Profile drift and the fleet: two directions from the prior-art pass

**Context.** A web pass (PRIOR-ART, update 12.10) found the limits-and-pace niche crowded: 3,382 mods in awesome-claude-code-mods, a dozen on limits (`headroom` forecasts by regression, notifies on reset, speaks Russian), and claude-hud (~28.5k★) now shows pace and cache expiry. What stayed ours: the line says whether what was meant is what runs. The owner chose two directions (12.10: "делай 1 и 2"): profile drift, and the fleet.

**1. Profile drift.** The line now checks the model as well as the effort: `[Sonnet 5.5](≠opus)` when `model.id` is of another family than `model` in the settings, red when smaller (haiku < sonnet < opus), yellow otherwise (fable is not ranked; `opusplan` and `default` are not checked). The settings are read as Claude Code layers them, the project's local file, then the project's, then the user's, for the effort check too: a project that pins `effortLevel: high` no longer shows `(≠xhigh)` against the user's level. The subagent rows hold each agent to its own definition (`model:` and `effort:` in `~/.claude/agents/<type>.md`, the project's `.claude/agents/` winning; a file without `name:` by its file name), looked up by `agentType`, else `name`. The old rows compared every agent's effort with the global `effortLevel`, so `mekhanik`, defined `effort: low` on purpose, was always red; README's own example showed it. The payload's `effort` is the configured value (definition or invocation, per the docs' task fields), so a shortfall against the definition means an invocation lowered it. `.effort-check.json` now caches both answers, keyed by model, effort and project.

**2. The fleet.** All sessions of one account spend one 5-hour window, and the owner runs about ten. Each interactive session's mod writes `$TMPDIR/pace-band-fleet-<session>.json`: its project, start, and cost samples over five hours plus one baseline before them (samples a minute apart merge; a lower cost starts them over). One writer per file: `$.store` is one JSON file for all sessions, and per-session keys in it would race. The mod has no prompt-cache figures (`SessionUsage` has none), so the line writes `pace-band-line-<session>.json` with the session's name and cache, only when the mod's turn file exists and the content changed, renamed into place. `/pace` lists the sessions that moved in the current window (from the 5-hour limit's reset, else the last five hours), by what each spent in the last hour, with its share, the window total, when it last moved and its cache; shown only with two sessions or more. Spend is each session's own `/cost` figure, so the split is exact; limit points are account-wide and are not split.

**What bit us.**
- An apostrophe in a comment inside the subagent script's single-quoted jq program closed the quote; the script printed nothing and the tests showed it as empty output. Comments inside that program stay free of `'`.
- The pane's render asked `$.session.id()` on every draw; the older pane tests stub no `session.id`, and the hook was skipped. Asked only when there is a fleet to draw, with a `.catch`.
- In a mod test, stubbing `command.run` takes the whole command family away from the engine; `command.register` then fails. Stub only what is missing (`command.register`, `ui.open`, `session.usage`).
- `old` matched inside `cold`: a negative `toContain` needs a word that occurs nowhere else.
- `tsc` in a fresh worktree needs the generated `.claude-plugin/types/` (git-ignored), copied from the main working copy.

**Checks.** Line 58/58 (six new: model smaller, other family, project settings over the user's, `opusplan`, subagent rows against their definitions with both checks off, the fleet file with a quote, a backslash and a tab in the name, none without the mod or switched off). Mod 99/99 (13 new), `validate --strict` clean, `tsc` clean, root `validate` with the known `version` warning. Reverse: without the project's settings files → `model-project` red; subagents held to the global level → `subagents-profile` red; the name not escaped, or the file written without the mod → `fleet-line` red; records written by headless sessions → the headless test red. The mtime filter on fleet files is a saving only: a stale record is also out by its own time, so removing it keeps the tests green.

**Not seen live yet.** A `(≠model)` mark in a real session; the fleet section with real sessions (needs the mod reloaded in each, and one turn in each, before their records exist).

## 2026-10-10 — Claude Code 2.1.296: nothing to change, one gap in the subagent rows to watch

**Context.** The owner asked again what the new release changes and what the project could use. Installed: 2.1.296 (`claude --version`); the mod's generated types were rebuilt by it (`.claude-plugin/types/claude-code/index.d.ts`, 10.10 12:24).

**Nothing breaks.** Each item that touches what we built, checked against the code:
- Sonnet 5.5 cache reads now priced at $0.10 per million (was $0.20) in `/cost`, the status line and the SDK. The line keeps no price table, and the mod's turn cost is Claude Code's own figure (`u.cost?.usd`, `register.tsx:47`), so a Sonnet 5.5 turn now shows its lower, correct cost with no change here.
- Fixes for a mod's `$.agent.register`, `$.http.fetch` (`HEAD`), served `$` methods, `prompt.submit` on Esc and toasts held behind `/diff`: the mod uses none of them (`grep` over `hooks/`: no `agent.register`, `http.fetch`, served methods, toast or notify; its `on(...)` list unchanged since 09.10).
- Token counts for Haiku 5.5 and other adaptive-thinking-only models: a counting fix behind gateways; the subagent rows read `tokenCount` as given and have no model-specific branch.
- `CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL`: workflow agents may now share one model; the rows print whatever `model` arrives.

**The gap: `autoCompactWindow`.** A subagent's frontmatter (and `--agents`) can now set `autoCompactWindow`, 100K–1M tokens, at which it compacts earlier than its model's window. The rows' bar is `tokenCount / contextWindowSize` (`subagent-statusline.sh:139–141`), and `contextWindowSize` is the model's window, "computed the same way as the main status line's `context_window.context_window_size`" (code.claude.com/docs/en/statusline, the `tasks` table); the payload has no `autoCompactWindow`. So an agent on a 1M window with `autoCompactWindow: 200000` compacts at a bar of 20 %, never reaching yellow or red. Latent today: no agent definition in the fleet sets it (`grep` over `~/.claude/agents` and the projects' `.claude/agents`: none). Not fixed: reading the agent's definition file by `agentType` misses plugin and `--agents` agents and costs a file read per row per tick; the right carrier is a field in the payload. Watch the changelog for it.

**Gate on 2.1.296.** Line 52/52. The mod's `claude plugin test` not re-run: the mod-facing fixes touch nothing it uses, and the machine had 23 MB free.

## 2026-10-09 — Claude Code 2.1.295: nothing to change, two ideas for the mod

**Context.** The owner asked what the new release changes and what the project could use. Installed: 2.1.295 (`claude --version`).

**Nothing breaks.** Each item that touches what we built, checked against the code:
- `/model`, `/fast` and `/output-style` now go through a plugin's `config.set` hook. The mod's one `config.set` hook is filtered to `{ key: 'language' }` (`register.tsx:309`), so those settings never reach it.
- A mod's hook could get a deeply nested tool input cut short. The mod has no tool hooks: its `on(...)` list is `session.start`, `turn.start`, `turn.complete`, `session.measure`, `command.run`, `config.set`, `ui.close`, `ui.render`.
- Tab stops now count from where a text starts. Neither script prints a tab (`grep -c $'\t'`: 0 and 0).
- `/model` no longer claims a Max pick is saved as the default. The effort check (`(≠…)`) shows only a shortfall against `effortLevel`, and max is above every level, so a session on Max shows `⚡max` with no mark — as before.
- Background sessions no longer inherit `FORCE_COLOR=3`; the line writes its own escapes and `git branch --show-current` prints no colour, so nothing changes.
- `claude plugin validate` now advises an install line when a plugin's README has none. Both READMEs have one (`README.md:100`, `:225`; the mod's `README.md:51`).

**Ideas, not taken.** `$.ui.notify` raises a native notification through the person's own setting: the mod could say so when a limit window nears its end while the terminal is out of sight — the band's "show only to act on", carried outside the terminal. `Button` now takes `Text` children: the band's warning and its compact button could be one pressable row. Not to `main` while the reviewer has the plugin.

**Gate on 2.1.295.** Line 52/52. The mod's `claude plugin test` not re-run: the mod-facing fixes (hot reload, `session.append` in `plugin test`, `config.set` for `/model`) touch nothing it uses, and the machine had 26 MB free.

## 2026-10-08 — Claude Code 2.1.294 and Haiku 5.5: nothing to change

**Context.** The owner asked again what the new releases change and what the project could use. Since the 2.1.293 check: Claude Code 2.1.294 (installed) and the platform notes of 07.10 and 08.10.

**2.1.294.** Two fixes, both for hooks of type `prompt` and `agent` (an instruction-style hook let through what it should block; Stop and SubagentStop prompt hooks judged better). The line and the mod have no hooks of that kind, and neither has the owner's `~/.claude/settings.json` (`jq` count 0, 08.10). Nothing for us.

**Haiku 5.5 (07.10).** Now has the effort setting and a 1M window. Nothing in the code is tied to a model: the subagent row shortens any id and reads the window size from the payload. Checked with the fixture's `a3` set to `claude-haiku-5-5[1m]` at `low`: `Explore · haiku-5-5 1M ⚡low(≠high)`, as it should be. The mod's cost is Claude Code's own measure, so the cheaper Sonnet 5.5 cache reads (07.10) reach `$+…` with no change on our side.

**Gate on 2.1.294.** Line 52/52. The mod's `claude plugin test` not re-run: nothing in 2.1.294 touches mods, and the machine had 24 MB free that morning.

## 2026-10-08 — awesome-claude-code: the submission closed as "not planned"

**What happened.** The owner submitted `pace-statusline` to hesreallyhim/awesome-claude-code through its form on 2026-10-06 13:12 UTC (issue #3090, category Status Lines). The form bot passed it 20 seconds later (`validation-passed`; per the list's CONTRIBUTING it checks the form only, not the resource). On 2026-10-07 15:38 UTC the maintainer, hesreallyhim, closed it by hand as "not planned", with no comment (timeline event 32703565358).

**Not a rule failure.** The ground rules: at least 14 days since the first commit with work after the first day, or 100 stars. The first commit is 2026-09-22, so the submission came on day 14; a submission that fails the rules is closed by the bot and labelled `auto-closed`, and this one was not.

**The maintainer's usual practice.** Of the closed `resource-submission` issues read on 08.10, 193 are "not planned" and 104 completed; on 07.10 they triaged dozens in one pass, closing most without a word. Why this one was declined is not known. Likely: the Status Lines section already lists eight (ccstatusline, claude-powerline, Claude HUD and others), and the repository has 0 stars, while CONTRIBUTING asks for users first and a submission after.

**Decision (owner, 08.10: "делай 1").** Accept it and record it here; no resubmission and no question to the maintainer now. Coming back to such lists is for after the Anthropic directory's decision and once the project has users or stars. The awesome list is not tied to the directory review.

## 2026-10-08 — Claude Code 2.1.293: one field for the subagent rows, nothing else to change

**Context.** The owner asked again what the new releases change and what the project could use. Since 07.10 one new version, 2.1.293 (installed), and the platform notes of 06.10 to 08.10.

**The subagent rows: `agentType`.** 2.1.293 adds `agentType` to each task of the `subagentStatusLine` payload: the subagent type the task runs as (`Explore`, or a custom one such as `ispolnitel` or `mekhanik`), the same value hooks get as `agent_type` (docs, "Task fields", read 08.10). `subagent-statusline.sh` does not read it yet. Today an agent started by the Agent tool usually comes without `name`, so the row shows the description, and two agents of different types on one model look alike. Taken the same day by the owner's word ("делай 1"): local only. The name slot now takes `name`, then `agentType`, then the description; the label still goes to the row's tail, so a nameless `mekhanik` reads `mekhanik · sonnet-5-5 ⚡low … · Bumping the version…`. On an older Claude Code the field is absent and the row is as before. The fixture got a nameless typed agent (`a7`); the four subagent goldens gained its row and nothing else changed; against the old script 47/52 (red), with the change 52/52. Committed to `main` locally; not pushed, as nothing goes to `main` on GitHub while the reviewer has the plugin. The live payload is not seen yet: the first agent after the change shows it.

**The mod.** It uses none of what 2.1.293 fixed for mods: no `classic.*` hooks, no `$.session.append`, no `$.tool.register` (so the new `isDeferred` is not ours either). On 2.1.293: `claude plugin test` 86/86.

**The line.** No release touches the main status line payload. Haiku 5.5 (`claude-haiku-5-5`, now the default Haiku) needs nothing: the line has no price table and shortens any model id the same way. The cheaper Sonnet 5.5 cache reads (platform, 07.10) are not ours either: the line shows Claude Code's own cost. `tests/run.sh` 52/52.

## 2026-10-07 — Claude Code 2.1.288–2.1.292: nothing to change, three ideas

**Context.** The owner asked what the new releases change for the project and what it could use. Checked the changelog (`~/.claude/cache/changelog.md`, 2.1.288 to 2.1.292; installed 2.1.292) and the platform notes of 01.10 and 05.10 against what `statusline.sh` reads and what the mod calls.

**The line.** No release touches the status line payload (`rate_limits`, context, cost): `statusline.sh` is not affected. The Models API's new `line` and `capabilities.thinking.types.disabled` fields are not ours: the line takes the model's name from Claude Code's payload.

**The mod, gate on 2.1.292.** `claude plugin test` 86/86. Since 2.1.292 a failed `expect` inside a hook the test registered, or a stub answer the engine refuses, fails the test instead of passing silently, so these 86 are real. `claude plugin validate --strict` clean. Its new `gatingHooks` report (2.1.290) lists two hooks without `.catch`: `config.set{key=language}` and `ui.close`. Left as they are: per the plugin-authoring reference of 2.1.292, a failing hook is skipped and the chain goes on, and `.catch` is for a hook whose answer refuses something. Ours only watch and pass on, so a failure in them still saves the language and still closes the pane.

**Fixed for us by Claude Code.** Redraws stalling on long multi-line text that is not Latin (2.1.290: the Russian `/pace`); right-aligned text drawn under a pane's close mark (2.1.288–289: the percentages column of `/pace`); endless redraws of a band or pane whose height changes (2.1.290); GitHub plugin installs without an SSH key now fall back to HTTPS (2.1.288–289); `claude plugin test` no longer reports mods turned off remotely from an out-of-date saved setting (2.1.288), nor refuses to run after an upgrade for the same reason (2.1.292).

**The remote switch, read again.** Both sightings of 03.10 (11:03 and 22:39, entry below) read `tengu_plugin_hooks_modules: false` saved in `~/.claude.json`, on 2.1.288. The two `claude plugin test` fixes say that saved value can lag the live one. Whether it lagged on 03.10 is not known. From now on the saved flag alone is not proof that mods are off; `claude plugin test` in a folder with no mod, on 2.1.292 or later, is the check.

**Ideas, not taken.** (1) `prompt.autocomplete` (2.1.292): offer `en`, `ru`, `auto` while `/pace ` is typed. (2) `claude plugin install … --marketplace <owner>/<repo>` (2.1.292): one install command in the three READMEs instead of two. (3) `ThemeKey` and `Color` types (2.1.290) for the `/pace` palettes, at the next edit of the mod. None of them goes to `main` while the plugin is with the directory's reviewer: each push is a new version, and its holds come back.

## 2026-10-06 — the usage-limits fallback removed; image paths out of backticks

**Context.** The directory's scan held every version of pace-statusline for a reviewer on two findings. "Uses a credential from the user's machine" (`MCP_FORWARDS_CREDENTIAL_ENV`, 5 findings: README.md, README.ru.md, statusline.sh, tests/run.sh, plugin.json): the fallback read Claude Code's OAuth token from the Keychain or `.credentials.json` and sent it to `api.anthropic.com/api/oauth/usage`. And `UNREAD_ASSET_REFERENCED` on this file: the checklist holds a version whose text writes a bundled image's path in backticks (lines about the screenshots and the icon). On 03.10 the owner chose to remove the fallback only if the reviewer objected; on 06.10 they chose to remove it now, in one version (owner: "делай одну версию").

**What the portal showed (06.10, Versions tab and activity).** A new commit does not put the submission back in the queue: "submitted 3 days ago" stays, the log has no reset event, and "In review" moves to the newest version while the older ones become "Scan passed". The scheduled check runs about every 6 hours and takes only the newest commit: six versions in three days, not one per push. The docs say a version's hold can come back on each new version, and that the tracked branch cannot change while the plugin is with a reviewer. So: no pushes of small things to `main` during the review, and a tag to track only after it.

**What changed.** `fetch_usage`, `get_usage`, `STATUSLINE_USAGE_API`, `_TTL`, `_CACHE` gone from `statusline.sh`; the config example and both READMEs lose them, and Privacy now says the line never reads the stored login. Claude Code sends `rate_limits` since 2.1.80; an older one shows no `H:`/`W:` block. The three fallback tests and their fakes go; one guard stays, `no-network`: fake `curl` and `security` first on PATH leave a mark if called. Reverse-checked: a `curl` line put at the script's top level turns it red (`ran: curl-ran`). Image paths in this file lose their backticks.

**Checks.** Line: 52/52. `claude plugin validate .` passes with the known `version` warning only.

## 2026-10-05 — the last turn gone after a /clear

The owner sent a screenshot: the line's second line ended at `git:(main)`, no last turn. The session had started with `/clear`. Of today's transcripts, the three `cli` sessions begun by a `/clear` had no turn file, the fourteen begun afresh all had one.

**Why.** The plugin-authoring types of 2.1.289 (`SessionEndInput.reason`): at a `/clear` the session ends, the process goes on under a new id, and no `session.start` fires. 0.8.1 kept `isInteractive` in `$.state`, set only at `session.start`, and the state is the session's. After a `/clear` it read `false` and nothing was written. The module itself stays loaded across a `/clear`; a reload raises `session.start` again.

**The fix, pace-band 0.8.2.** `isInteractive` moves from `$.state` to a variable of the module, set at `session.start` (the contract loses the key). And `turn.start`, finding no figures in the session's state (the first turn after a `/clear`), takes the engine's own from `$.session.usage()`; without that the first turn after a `/clear` would still be lost.

**Pitfalls.**
- *The test kit keeps `$.state` across `$.session.end({ reason: 'clear' })` and has no `$.state` noun to reset it.* The test puts a small store beneath the plugin (`state.get` / `state.set` answered from a `Map`, emptied by its `session.end`). A test stand-in for a `$` call answers `{ value: … }`: `state.get` gets `{ value: { value, version } }`, `session.usage` `{ value: SessionUsage }`.
- *A stand-in registered after the test's first `$` call is refused* ("the hooks beneath the plugins are registered before that").

**Checks.** Mod: 86 tests (new: after a `/clear` the next turn still goes to the file, on terminal and desktop), `tsc` clean, `validate --strict` passed. Line: 54/54. Reverse: 0.8.1's `register.tsx` → both new tests red; the `$.session.usage()` seed alone removed → both red. Live: not seen yet; a session that loads 0.8.2 and then runs `/clear` is the check.

## 2026-10-05 — the last turn at the end of the line; the mod's file only where there is a screen

The owner tried the split live (`/pace ru`, `/pace en` both switched) and asked what `⚠ pace-band: last turn 47s · $+0.54` means, then whether it could sit at the end of the line's second line instead. The `⚠ pace-band:` is not the mod's: `grep` finds no `⚠` under `hooks/`; Claude Code puts the mod's name, with that sign, in front of every `$.ui.status` line. The plugin-authoring reference of 2.1.289 does not say why. The owner chose option 1 of three: the line shows the turn, the mod's own status line goes.

**How the two talk.** The bash line cannot tell where a turn ends; the payload has the session's total cost and no turn boundary. The mod can. pace-band 0.8.0 writes the same text it used to show (`last turn 43s · $+0.30 · ctx +1%`, in the kit's language) to `pace-band-turn-<session>.txt` in the temporary directory, by `$.fs.write`: `$.env.get('TMPDIR')`, else `TEMP`, else `/tmp`, and `$.session.id()` checked against `^[\w-]+$`. Both processes run under Claude Code's environment, so the line finds the file at `${TMPDIR:-/tmp}`. `statusline.sh` reads it with `read` (no process), strips backslashes and control characters (the text reaches `printf %b`), cuts it at 60 characters and adds it dim at the end of line 2 with drop rank 9: the first block a narrow terminal loses. `STATUSLINE_SHOW_TURN=0` hides it. At `session.start` the mod clears any status line an earlier version left (`$.ui.status(undefined)`).

**What the first night showed.** By the next morning `$TMPDIR` held 94 turn files, 85 of them written in nine minutes (03:23–03:32) by short sessions somewhere in the fleet, about `last turn 8s · $+0.35` each. Every session the owner's settings start loads the mod from this working copy (`CLAUDE_CODE_PLUGIN_DIRS`), headless ones included, and their hooks run though they draw nothing. pace-band 0.8.1 keeps `session.start`'s `isInteractive` in state and writes only when it is true. The 94 old files are left for macOS to clear (not checked that it does).

**Pitfalls.**
- *`$.session.start` in a test needs the full input.* `{ cwd, surface, isInteractive }`; without `cwd` the engine skips the mod's hook ("next() passed an argument with no { cwd }"), and the test's own `session.start` stand-in must answer `{ cwd }` too. `tsc` caught a `source` field that does not exist.
- *A hook refused a grep.* A pattern with the word `env` in it read as an environment dump to the fleet's secret guard; the whole call was cancelled. Spell the filter without it.

**Screenshots.** docs/screenshots/pace-pane.png is the owner's own capture of `/pace`. pace-last-turn.png is not a terminal capture: the real `statusline.sh` on a sample payload with a turn file, drawn to PNG by headless Chrome (`--screenshot`, JetBrains Mono, Ghostty's default palette and background). Sample figures, real rendering.

**Checks.** Line: 54/54, five new: this session's file shown, another session's file not, an ESC, a BEL, a backslash and a control byte stripped, `STATUSLINE_SHOW_TURN=0`, a 60-column terminal drops the turn and keeps the branch. Reverse: no stripping → `turn-escape` red; rank 1 instead of 9 → `turn-narrow` red. Mod: 84 tests (the four turn tests rewritten against the file; new: the `TEMP` fallback and an odd session id, the cleared status line, a headless session writes nothing), `tsc` clean, `validate --strict` passed (it lists `env reads: TEMP, TMPDIR` and `$.fs.write`). Reverse: the `isInteractive` guard removed → the headless test red. Live: this session's file is rewritten after each turn; from 0.8.1 (05.10 10:50) to 11:33 only six existing files changed and no new one appeared, but no headless burst ran in that time.

## 2026-10-04 — the band only to act on; the last turn on the mod's status line

The owner saw the band in Russian (`ход 47с · $+0.84 · контекст +1% · 5ч +16  5ч ⇡+1.6 → кончится Пн 02:15  7д ⇡+-32 → кончится Пн 22:52`) and asked where it belongs: above the prompt, in the status line, or in the mod's own line. Of four options the owner chose the split: each fact in one place.

**What moved.** *The last turn's cost* is now `$.ui.status(text)`, the mod's pinned line under the prompt beside Claude Code's own notices: plain text, no colour, no buttons, one per plugin. It is set when a main-loop turn ends, again when a measurement arrives after that (it still counts toward the turn), and at `session.start` (a reload for a new language keeps the state, so the line comes back in the new words). During the next turn it keeps the last one until that turn's figures are in. *The band* shows only to act on: the `compact` button past 80 % context, or a window that runs out before its reset at this rate. A window spent ahead of its time that still lasts to its reset no longer warns there (`AHEAD_WARN` removed): the bash line's `⇡` says it.

**The `+-32` fix.** The warning wrote `⇡+` before any number, so a window in reserve read `7d ⇡+-32`, in red. Now: ahead by a point or more `5h ⇡+12 → out …` in red; in reserve `7d 30% to spare → out …` (`7д запас 30% → кончится …`) in yellow; within a point, `on pace`, yellow. The tone follows `moodOf`, the same split the pane's palettes use.

**Note on `5ч +16`.** The turn's limit figure is the account's: in a 47-second turn the other six sessions' spending counts too. Said in the mod's README now; the figure itself is unchanged.

**Checks.** Mod: 78 tests (the four band tests of the turn cost rewritten against the status line, one new for the next turn; four new for the band's warning: ahead but lasting → no band, ahead and running out → red, in reserve and running out → the reserve in yellow, the same in Russian), `tsc` clean, `validate --strict` passed. Reverse: the old filter (ahead ≥ 5 also warns) → the "lasting" pair red; the sign hard-coded → the four reserve tests red; always red → the yellow pair red; no status at turn end → four status tests red.

**Not checked:** how the mod's status line sits beside the owner's bash status line on screen.

## 2026-10-04 — one language switch for the kit, apart from Claude Code's

The owner: the line and `/pace` need a language of their own, independent of Claude Code's global one, switched for both at once. Of five ways offered (Claude Code's language; two separate pins; one `/config` row for both; `/pace en|ru|auto`; a button in the pane) the owner chose the `/config` row plus the command.

**Where the value lives.** The kit's language is the pace-band mod's own `language` option, which Claude Code keeps in `settings.json` under `pluginConfigs.<plugin>.options.language` and draws as a `/config` row. The key is `pace-band` for a mod loaded from a folder (the owner's `CLAUDE_CODE_PLUGIN_DIRS`), `pace-band@inline`, or `pace-band@<marketplace>` once installed (types of 2.1.289: "A `--plugin-dir` plugin's key is its plugin.json `<name>` (or `<name>@inline`)"); the line accepts all three. A status line script has no `/config` row of its own, so the mod's row is the one visible switch.

**The line.** Order: `STATUSLINE_LANG` when it pins `en`/`ru`, then the kit's language when it pins one, then Claude Code's. Claude Code's own top-level `language` is still read by bash builtins; a `"language"` anywhere else (the mod's option) takes one `jq` that reads both, as a hand-laid file already did. The settings scan now reads the whole file instead of stopping at the first match. Timing on a copy of the owner's settings (385 lines): 17.3 ms before, 16.1 ms after, 16.5 ms with the kit's option set (20 runs each, noise-level). Subagent rows: the same key added to their one `jq`. The jq filter tolerates a `pluginConfigs` of the wrong shape (`objects` at each step), so a broken entry cannot cost the subagent rows their effort check.

**/pace (pace-band 0.6.0).** `/pace en`, `/pace ru`, `/pace auto` (any case, spaces trimmed) set the row through `$.config.set`, as the person would in `/config`, which reloads the module with the new option. The row's key is looked up in `$.config.list()` (`pace-band…language`), falling back to `pace-band.language`. The answer is in the new language (`Язык строки статуса и /pace: русский`); a refusal is reported in the old one; anything else prints the usage; `/pace` alone still toggles the pane. `argumentHint: [en|ru|auto]`.

**Pitfalls.**
- *A reverse check that restored too much.* `git checkout` of the broken file brought back the committed version, dropping the uncommitted feature with it; the next two checks then ran against old code and proved nothing. Redone from a copy of the good file (`cp` back, `cmp` to confirm).
- *A test stand-in that the test needs.* Without an `on('ui.open', …)` answer (`{ value: { isPlaced: true } }`), `/pace` with no arguments fails in a test with "no implementation for command.run": the hook's `$.ui.open` call throws and the hook is skipped.
- *`CLAUDE_DIR` is derived, not read.* The line sets it from `CLAUDE_CONFIG_DIR`; a timing run that set `CLAUDE_DIR` measured the owner's real settings three times.

**Checks.** Line: 49/49 (six new: kit ru over English Claude Code, kit en over Russian, kit auto, `STATUSLINE_LANG` over the kit, a broken `pluginConfigs`, subagent rows; case 39 now uses another plugin's `language` and keeps its English golden). No existing golden changed. Reverse: line ignoring the kit → `lang-kit-ru`, `lang-kit-en` red; any plugin's `language` taken → `lang-nested-only`, `lang-kit-ru` red; subagent rows ignoring the kit → `lang-kit-subagents` red. Mod: 68 tests (six new), `tsc` clean, `validate --strict` passed. Reverse: the listed row ignored → its test red; arguments not trimmed or lowercased → that test red; arguments ignored → all five language tests red.

**Not checked:** the live `/pace ru` in a session (whether `$.config.set` on the mod's own row writes `pluginConfigs` and reloads the module, as the types say); the row's key for an installed copy.

## 2026-10-04 — /pace: the language switch in a running session, tested

The entry below left `config.set` untested, on the belief that the test engine has no `/config`. It has one. The test's `$.config.set(input)` raises `config.set` the way the engine does, through the plugin's hooks, and the test's own `on('config.set', …)` stands in for the writer beneath them. Two tests, on terminal and desktop: with the language on auto and Claude Code in English, an open pane shows `12% ahead`; the person picks Russian in `/config` (`origin: { kind: 'composer' }`), and the same mounted pane, then the band, show Russian with no new mount. A refused change (`{ deny }`) leaves the words English.

**Pitfalls.**
- *A test's stand-in hook takes `($, e)`, like a plugin's.* `on('config.set', e => ({ value: e.value }))` got `$` as `e`; the hook was skipped ("returned a value that is not a boolean, a string, a number or a list of strings"), and the call failed with "no implementation for config.set".
- *The test's `$.config.set` takes the whole event input*, `key`, `value`, `previous`, `provider`, `origin`, not the plugin's two-field `ConfigSetArgs`. The test ran green with two fields; `tsc` caught it.
- *`npx tsc` installs an unrelated package named `tsc`.* Use `npx -p typescript tsc -p .`. A fresh worktree has no `.claude-plugin/types/` (written by the engine, ignored by git): copy it from the loaded working copy before type-checking.

**Checks.** Mod: 62 tests (58 + 4), `tsc` clean, `validate --strict` passed. Line: 43/43. Reverse: the `config.set` hook not writing the language → exactly the two new switch tests red.

**Still not checked:** Russian on the owner's screen, and the live `/config` → Language in a session (the test stands in for the writer, so it proves the mod's half only).

## 2026-10-04 — Russian for the line and for /pace

The owner: a setting to switch the line and the plugin to Russian. Chosen of three options: one switch for the whole kit, Claude Code's own `language` setting (`/config` → Language), with an override in each part.

**What Claude Code offers (checked).** `language` is a setting of its own since its changelog entry "Added `language` setting to configure Claude's response language"; the owner's is `"Russian"`. In the 2.1.288 binary the `/config` row is `{id:"language", label:"Language", type:"managedEnum", optionsHint:"Any language name or ISO code (e.g. 'ja'); use 'default' for English."}`. The status line payload carries no language (not in the fixtures). A mod reads the merged settings with `$.settings.read()` (every source, in Claude Code's precedence), hears `/config` changes as `config.set`, and declares options of its own with `userConfig` in the manifest (`code-modernization`, Anthropic's own plugin, has the same `auto` + `options` shape).

**The line.** `STATUSLINE_LANG=auto|en|ru`. Auto reads the top-level `language` of `settings.json` with bash builtins only (Claude Code writes top-level keys two spaces in): no process per render, which costs ~40 ms on Windows. A file laid out otherwise, or with a nested `"language"` only (a plugin's options), falls back to one `jq`. Any name or code of Russian counts (`Russian`, `ru`, `ru-RU`, `rus`, `Русский`); anything else is English. The words are a `key|English|Russian` table read by a builtin loop into `W_*`: `H:`/`W:` → `Ч:`/`Н:`, `d h m` → `д ч м`, `cold` → `остыл`, `tools system ttl server` → `инстр сист срок сервер`, GSD `ph` → `ф`. Subagent rows: one `jq` now reads both `effortLevel` and `language`; `h m s` → `ч м с`, `inh` → `насл`.

**/pace (pace-band 0.5.0).** Option `language` (`auto` | `en` | `ru`), shown in `/config` as `pace-band.language`. Auto: `$.settings.read()` at session start, kept in state, replaced on `config.set` for `language`. Every word of the pane and the band is in `hooks/words.ts`, one `Words` type for both tables; spans and weekdays take the table (`fmtSpan(ms, w)`, `fmtClock(at, now, w)`). `/context` category names have Russian for the known ones; others are shown as they come.

**Pitfalls.**
- *Drawing is pure.* The first version cached the language in state from inside `ui.render`; the host refused the write ("drawing is pure … write from a handler") and skipped the band's hook. Reading `$.settings.read()` while drawing is allowed.
- *An op event answers `{ value }`.* A test hook on `settings.read` returning the settings object was skipped ("returned neither { value } nor { deny }"); `{ value: { language: 'Russian' } }` works. The test engine's own `$` has no `settings`.
- *`[...].map(fmtSpan)`* passed the index as the words table once `fmtSpan` took a second parameter; `tsc` caught it in a test.

**Checks.** Line: 43/43, of which six new language cases (auto from settings, pinned ru, pinned en over a Russian Claude Code, a one-line settings file, a nested `language` only, subagent rows) and a gate on both word tables (three fields per row, unique keys); English output byte for byte as before. Reverse: a Russian word removed → the table gate and `lang-ru-auto` red; auto not reading the settings → two cases red. Mod: 58 tests, `tsc` clean, `validate --strict` passed. Reverse: a Russian word removed → `tsc` error and the words test red; auto ignored → the two auto tests red.

**Not checked:** `config.set` switching the language in a running session (the test engine has no `/config`), and Russian on the owner's screen.

## 2026-10-03 — pace-band: the mod as a plugin in the tsalkin marketplace

The owner kept the line for both bars and asked to build the plugin for the `tsalkin` marketplace (the RESUME's option 2).

- *Both bars are lines.* The track style and its eighth-cell edge are gone from the code (`limitBar(f, width)`); each window keeps its own hues.
- *Renamed `statusline-band` → `pace-band`*, to pair with `pace-statusline` and the `/pace` command: manifest, the state keys (`plugin: 'pace-band'` in every atom and in `types/index.d.ts`), the tests. Version 0.4.0, with author, homepage, repository, licence and keywords. The folder stays `experiments/statusline-band/`: `CLAUDE_CODE_PLUGIN_DIRS` in the owner's `~/.claude/settings.json` points there, and moving it would take `/pace` out of every session of the owner.
- *Marketplace.* A second entry in `.claude-plugin/marketplace.json`, `source: ./experiments/statusline-band`. A `README.md` in the plugin folder; a short section in both READMEs.
- *Checks.* `claude plugin validate --strict` on the plugin: passed. On the marketplace: passed with one warning that predates this (pace-statusline's manifest has no version). 48 tests, `tsc` clean (6 files of the mod checked). Install in a sandbox `CLAUDE_CONFIG_DIR` from the local marketplace: `pace-band@tsalkin` 0.4.0 installed and enabled, and `validate` on the installed copy lists `register.tsx` with its 8 hooks. `claude plugin details` shows `Hooks (0)`: it counts classic hooks, not mod modules.
- *The rename broke `/pace` in sessions already running.* They registered `/pace` under `statusline-band`; the reloaded module is `pace-band`, and the owner got "statusline-band registered /pace but no command.run hook answered it". A new process loads `pace-band@inline` and works; the open sessions need a restart. A plugin's name is its identity for every running session that loaded it: renaming a live-loaded mod means warning the owner first.
- *After the push (`9c632d9`):* install from GitHub in a sandbox `CLAUDE_CONFIG_DIR`: `pace-band@tsalkin` 0.4.0 installed, enabled, `validate` lists `register.tsx` with its 8 hooks. *Not checked:* the installed copy drawing in a live session. Every push to `main` is also a new directory version of pace-statusline (only docs and the marketplace file changed for it).

## 2026-10-03 — `/pace`: two palettes, and the line for the bars

The owner: red on the weekly bar reads as a shortage, yet the window had 31 % to spare; the bar itself looked dull. Asked for two palettes, one for a reserve and one for a shortage, and a better-looking fill.

- *Palette by the fact, not the forecast.* `moodOf`: spent faster than time (`ahead ≥ 1`) is short, otherwise in reserve. Reserve: an emerald → teal → cyan ramp, and the stretch between the fill and the time mark tinted dark teal: the reserve is visible on the bar. Short: amber → orange up to the time mark, red beyond it: the overshoot is the red piece.
- *The forecast line.* Lasts to the reset: quiet. Runs out while still in reserve (the weekly case: 31 % to spare, but the last hour's rate empties it 15 h early): amber, a caution. Runs out while short: red. Red now means one thing, a shortage already there.
- *Fill.* Five styles were printed in the owner's terminal (`█░`, `━` line, `▰▱` pills, braille dots, a solid track with eighth-cell edges). Tried live: the 5-hour bar as the line, the weekly one as the track; the owner kept the line for both (entry above).
- Colours are raw `rgb(r,g,b)` (the mod API takes "a theme key or a raw color"); a ramp needs one per cell, so each cell is its own `Text`. Fixed colours tuned for a dark theme; a light theme is not checked.
- `limitBar` and `PACE_COLORS` live in `pace.ts` with the arithmetic, so tests check the cells and their colours directly; pane tests check the word and forecast colours on the drawn pane. Checked backwards: with the amber rule or the reserve tint broken, 4 tests go red. 48 tests.
- The band's own warning (`toneOf`) is unchanged.
- *Each window its own hues* (owner: the two bars must differ without reading). `PALETTES` by window kind: the 5-hour one green → cyan in reserve, amber → orange when short; the weekly one sky → indigo → violet in reserve, pink when short. The red overshoot, the amber caution and the red forecast stay shared: they carry meaning, not the window. Checked backwards: with the weekly window on the 5-hour palette, the test goes red. 49 tests.

## 2026-10-03 — `/pace`: shorter forecast lines

The owner looked at `/pace` live (limits section, screenshot) and asked for clearer, shorter texts, without "at this pace". The weekly line `→ at this pace runs out Mon 07:04 (in 1d 8h), 2d 4h before reset · last hour` did not fit the pane and was cut off.

| Was | Now |
|---|---|
| `ahead +12 pts` / `behind -52 pts` | `12% ahead` / `52% to spare`: the owner did not read "pts"; `%` matches the status line's `⇡40%`, and one word says the fact |
| `at this pace runs out 22:10 (in 2h 11m), 49m before reset · last hour` | `runs out 22:10 (in 2h 11m), 49m before reset · 1h rate` |
| `lasts to reset Sun 00:40 · ~25% by then · last hour` | `lasts to reset Sun 00:40 (~25% used) · 1h rate` |
| `window average` | `avg rate` |
| `not enough readings for a forecast yet` | `no forecast yet: too few readings` |

The rate source moved from a bare `last hour` to `1h rate`: the old tail did not say what it referred to. Tests check the new wording and that "at this pace" is gone.

## 2026-10-03 — submitted to the plugin directory

Submitted from the owner's claude.ai account (Max plan) at `main @ 4bc254b`. Each step was taken on the owner's word: the four Compliance acknowledgements ticked by the owner, auto-publish switched off at their request.

**What the portal asked, and what bit us.**
- *Reserved name* (`claude-…`): renamed to `pace-statusline@tsalkin` (entry below).
- *Icon only once*: the portal takes .claude-plugin/icon.png on the first save or submission and never again. Added before the first save (`docs/icon/icon.py` redraws it).
- *Listed on*: the portal ticked Claude Code, Cowork and the Claude apps. A status line works only in Claude Code, so the owner unticked the other two. The agent's clicks on those checkboxes collapsed the row instead, and setting them through the form did not reach the page's state.
- *Documentation link*: with no `documentationUrl` the portal took the first link in the README, Claude Code's credential docs. `documentationUrl`, `supportUrl` and `privacyPolicyUrl` are now set; the directory reads them, though `claude plugin validate` calls them unrecognised.
- *"No local code execution"*: the portal derives this label itself (no hooks or MCP servers), although the status line runs bash. No manifest field changes it. The README's Privacy section says what runs.
- *Compliance item 3* ("does not exfiltrate credentials or execute code outside its declared MCP servers") read badly next to the credential fallback, so the fallback went off by default first (entry below). The policy hold stays: the scan looks at the code, not the default.
- *A pushed fix needs a re-validation*: a validation result belongs to one commit. One push typed inside a chat message never ran; `git ls-remote` showed it.

**State.** Waiting for the scan and a reviewer. Auto-publish off. The webhook is chosen but not set up.

## 2026-10-03 — the usage-limits fallback is off by default

**Context.** Submitting to the plugin directory, the Compliance step asks to confirm that "the plugin does not exfiltrate credentials or execute code outside its declared MCP servers". The validator had put the listing on policy hold: "Uses a credential from the user's machine" (5 findings), meaning the fallback that reads Claude Code's OAuth token and sends it to `api.anthropic.com/api/oauth/usage`. The owner chose to switch the fallback off by default rather than submit as it was.

**What changed.** `STATUSLINE_USAGE_API` defaults to `0` (`statusline.sh:79`). The payload has carried `rate_limits` since Claude Code 2.1.80, so only older versions lose the `H:`/`W:` block, and `STATUSLINE_USAGE_API=1` brings it back. The Privacy section now opens with what the plugin runs (its own bash scripts, nothing downloaded) and that by default nothing goes over the network. `curl` in the script is the fallback's alone, checked by grep. The section is called "Privacy" now, and `privacyPolicyUrl` points at `#privacy`. Test 17b `usage-default-off`: a stored login is present, the switch is unset, and fake `curl` and `security` leave a mark if they run. Neither does. Reverse check: with the default back at 1, exactly this test goes red and shows both marks. 36 of 36.

**Open.** The code that reads the token is still there, behind the switch. Whether the directory's scan still flags it can only be seen on re-validation.

## 2026-10-03 — renamed for the plugin directory: pace-statusline@tsalkin

**Context.** The owner asked to submit the line to Anthropic's plugin directory. `claude plugin validate .` refused: *Plugin name "claude-code-statusline" is reserved: it passes as one of Anthropic's own… cannot start with "claude-"… Name it for what it does.* A plain install still worked (checked on 2.1.288 in a sandbox `CLAUDE_CONFIG_DIR`), so only the directory needed the rename.

**Decision (owner, option 3 of three).** Plugin `pace-statusline`, after what sets the line apart: the pace of spending the limits and what a session costs. Marketplace `tsalkin`, so the owner's other public plugins can join it later under one install point. `displayName` "Claude Code Status Line" became "Pace Status Line": it read as Anthropic's own product. The repository, the config path `~/.config/claude-code-statusline/` and the environment variables keep their names, so no user's settings move.

**What changed.**
- `.claude-plugin/plugin.json`, `marketplace.json`: the names. Install is now `/plugin install pace-statusline@tsalkin`, setup `/pace-statusline:setup`.
- `scripts/install.sh`: `ours()` recognised its own command by the substring `claude-code-statusline`. The launcher now lives in `…/plugins/data/pace-statusline-tsalkin/`, so a second run of the installer would have called its own line "set to something else" and asked for `--force`. It matches both names now: the old one still covers clones and launchers from before the rename, so `setup` replaces an old install without `--force`.
- Test 34 `install-plugin-again`: a second run in the plugin layout is "Already up to date". Reverse check: with `*pace-statusline*` dropped from `ours()`, exactly this test goes red. Test 32 moved to the real new layout (`cache/tsalkin/pace-statusline/…`). 35 of 35.
- READMEs: the new commands, a line on why the plugin and the repository differ in name, and how to move from the old install.
- End to end in a sandbox config: marketplace add, install, the installer, a line rendered through the launcher, a second run with nothing to write.

**Not done here.** `version` is still unset (a warning, not an error). Without it Claude Code tracks the plugin by commit, so every push reaches users with no version bump to remember.

## 2026-10-03 — Claude Code 2.1.284–2.1.288: ultracode, Claude Mods

**Context.** The owner asked whether recent Claude Code releases open anything new for the line. Checked the changelog against what `statusline.sh` reads, then the payload builder in the 2.1.288 binary itself.

**Findings.**
- *Ultracode cannot be shown.* Since 2.1.284 ultracode is a toggle of its own, separate from the effort level. The payload carries only `effort.level` (builder in 2.1.288: `...rw(Pe)&&{effort:{level:cT(Pe,ke)}}`), nothing in `settings.json`, `~/.claude.json` or the session registry names it, and the mod API has no `ultracode` either. Nothing to build until a release adds the field.
- *`remote: { session_id }` in the payload* is set from the session's `remote` context (`caps.controlChannel`), which looks like a session hosted remotely rather than a terminal session under Remote Control. Not checked live; the `📡 RC` badge stays on `bridgeSessionId`.
- *`rate_limits.spend_limit`* (2.1.251, dollars since 2.1.284) exists only behind a Claude apps gateway. Not for subscription users.
- *Claude Mods (2.1.287)* do not replace `statusLine`. A mod can pin its own one-line text under the prompt (`$.ui.status`), draw a band above the prompt (`AbovePrompt`: boxes, colours, Buttons with hotkeys) and a pane. It gets the status line's own figures, pushed: `$.session.usage()` / the `session.measure` event (context %, rate-limit windows, cost), plus `$.agent.list()`, and `session.attach`/`detach` for clients joining from the phone or desktop. It is distributed the same way as this plugin (`hooks/hooks.json` in a plugin folder).

**Probe.** `experiments/statusline-band/`: a band with pushed figures, attached surfaces, running subagents, a `compact` button from 80 % context (the line's red threshold) and a dismiss button. Its own row goes on top, and what the mods after it draw stays underneath: the band is shared, and a tree without `await next(e)` hides theirs (the built-in `You should know` notes included). `claude plugin validate` passes, `tsc` (strict, the engine's tsconfig) is clean, `claude plugin test` gives 12 of 12 on terminal and desktop. Reverse checks: threshold set to 101 → the two compact tests go red; `{theirs}` dropped → the two shared-band tests go red. Not loaded into a live session yet.

**Rebuilt as a companion (owner saw the first band live, then asked for it).** The figures the line already shows are gone (context, limits, cost), and so are the subagent list (the subagent rows show it) and the attached surfaces (the `📡 RC` badge says it). What is left is what only a mod can do. *What the last turn cost*: `last turn 12s · $+0.42 · ctx +3% · 5h +1`. The line shows totals, and only a mod sees where a main-loop turn starts and ends. *A compact button* from 80 % context while Claude is idle. The band stays out of the way when neither applies. How the turn cost is taken: `turn.start` keeps the latest `session.measure` reading, `turn.complete` (main loop only, `agentId` absent) keeps the length, and the difference is worked out while drawing, so it holds whichever of `turn.complete` and the after-turn measurement arrives first. A subagent stop button is not possible: `$.agent` has `spawn`, `list` and `register` only. Stubbing what the plugin's `$.session.usage()` returns did not work in `claude plugin test` (two tries, with an `on('session.usage')` stand-in; the getting-started post says test hooks can stub it — unresolved), so the band reads `session.measure` alone and calls `usage()` only once, at `session.start`. Checks: 16 of 16 on terminal and desktop, `tsc` clean. Reverse checks, each turning exactly its pair red: `agentId` filter off, threshold 101, `{theirs}` dropped.

**`/pace`: limits forecast and context by category (owner's request: "how long the session and the weekly limit last at this pace, whether spending runs ahead, by how many %, and when the limit ends").** A pane opened and closed by `/pace`, two sections:
- *Limits.* For the 5-hour and the weekly window: a bar of the share used with a `│` at the share of time gone, `52% used · 40% of time · ahead +12 pts`, and the forecast line `→ at this pace runs out 22:10 (in 2h 11m), 49m before reset · last hour`, or `→ lasts to reset Wed 08:00 · ~60% by then`. The rate is the last hour's (a reading 10–90 min old) when there is one, else the window's average, and the line says which. Readings live in `$.store` under `pace:<kind>`: the store is shared by every session on the machine, and they all spend one account's limits, so the forecast counts all of them. A new reset time starts a window's history over.
- *Context.* `$.session.usage({ breakdown: 'summary' })`, which estimates locally and makes no request: a bar split by category in `/context`'s own theme colours, the free space dim, the compaction buffer `░`, and a legend with tokens and shares. Refreshed while the pane is open, when the context moves.
- *The band* now also warns, only for a window spent ahead of pace (≥ 5 pts, the line's `⇡` threshold) or running out before its reset: `5h ⇡+12 → out 22:10`.

The arithmetic is a module of its own with no `$` (`hooks/pace.ts`), tested directly. Checks: 40 of 40 (forecast, history, formatting, bar layout; the pane and the band on terminal and desktop with a mock clock and store), `tsc` clean. Reverse checks: the stored history ignored → the four "last hour" tests go red; the sign of `ahead` flipped → eight go red; the band's filter dropped → the four band tests go red. Local time shows as GMT+8 in tests too. **Not checked by tests:** the context section. It needs the breakdown that `usage()` returns, and stubbing that did not work (above). The live run is the check.

**A remote switch, seen flipping.** Around 11:03 on 03.10 `~/.claude.json` was refreshed with `tengu_plugin_hooks_modules: false`, and `claude plugin test` refused with "hooks modules are turned off in this process". Per the docs (troubleshoot page) that means Anthropic has turned installed mods off remotely, and no setting on the machine turns them back on. By 11:10 the same morning the flag was `true` again, and the docs' check (`claude plugin test` in a folder with no mod) answered "no hooks module to load", meaning mods can load. Before trusting a mod result, run that check. Seen off again the same evening: saved `false` at 22:39, while the owner's every session was just set to load the mod (`CLAUDE_CODE_PLUGIN_DIRS`). While the switch is off, no session loads it, whatever the settings say.

**From the announcement and docs (01.10, `code.claude.com/docs/en/plugins/mods/`).**
- Mods are on by default from 2.1.287. They stop with `disableAllHooks`, `--safe-mode` or `--bare`. `disableAllHooks` also stops the custom status line.
- Render sites: `Pane`, `AbovePrompt`, a one-line `$.ui.status` under the prompt, plus Claude Code's own `Spinner`, `ToolProgress`, `TurnDuration`, `InfoNotice`, `SessionMode` (the footer's mode labels), `PromptHint`, messages, tool rows and `AskUserQuestion`. The custom `statusLine` output is **not** a render site. A mod sits beside it and cannot restyle it.
- Drawing shows only in the terminal and the Desktop app's Code tab. Under Remote Control from the phone, a mod's hooks run on the Mac, and what it draws appears **in the Mac's terminal only**, not on the phone. VS Code, `claude -p` and cloud sessions draw nothing.
- Anthropic's sample `token-weather` (`anthropics/claude-code-playground`, `claude-code/mods/`) already draws a context forecast above the prompt: icon by fill, a 12-turn sparkline, the delta per turn. Prior art for a context band. A band from this project should not repeat it.
- Mods are not sandboxed and run with the user's permissions. `claude plugin validate` lists their hooks and calls before install.

**Pitfalls.**
- *`$` may only be passed to top-level functions* (`claude plugin validate`): a helper `const` inside `register` that takes `$` is refused.
- *zsh `PIPESTATUS`* is empty: `tsc | tail; echo ${PIPESTATUS[0]}` printed nothing. Run the check as its own command.

## 2026-09-28 — after the merge: two fixes from the live line

**Context.** Merged, pushed by the owner, subagent rows switched on in the owner's settings (`scripts/install.sh --subagents`, backup `settings.json.bak-statusline-20260928-164753`). The owner sent screenshots from the Mac.

**What happened.**
- *Session name twice.* Sessions are started as `claude --name <project>`, so `session_name` equals the project block: `✎ zoom-pipeline | zoom-pipeline`. The name is now left out when it equals the project (shown if the project block is off). Test `name-is-project`, reverse-checked.
- *Subagent rows named "local_agent".* Agents started by the Agent tool come **without `name`** in the row data — the docs list the field, live data leaves it out — and the fallback was the task type. The description stands in now, cut at `STATUSLINE_SUBAGENT_NAME_MAX` (32); the label is dropped when it repeats it. Two fixture tasks shaped like the live ones.
- Plugin install checked from GitHub itself (sandbox `CLAUDE_CONFIG_DIR`): marketplace add `tsalkin/claude-code-statusline`, install, `setup` listed, render through the launcher.

**Pitfalls.**
- *An apostrophe in a jq comment.* The jq program sits in single quotes; "Claude Code's" in a comment closed them, and for a couple of minutes the live subagent script printed nothing (Claude Code then draws its own rows, so no harm). Every subagent test went red at once.
- *Restoring after a reverse check.* `git checkout -- file` after breaking the fix on purpose restored HEAD — without the fix. Reapplied. Keep a copy of the fixed file, not of HEAD, when reverse-checking before a commit.

**Verified live (owner's Mac, Ghostty).** Cache clock, limits, no duplicate name; subagent rows with names from descriptions, ✓ on a finished agent, sparkline on a growing one. **Not yet:** a narrowed window dropping blocks; Linux and Windows runs of the new tests.

## 2026-09-28 — payload blocks, subagent rows, plugin

**Context.** The owner took all three options from the prior-art survey (below): the payload batch, `subagentStatusLine`, plugin packaging. Branch `feat/payload-subagents-plugin`, built in a worktree so the owner's live status line (run from the main working copy) stayed on `main`.

**What happened.**
- *Payload batch* (`statusline.sh`): pace on `H:`/`W:` (`used % − elapsed % of the window`, `⇡` from 5 points; claude-pace's idea), weekly countdown once `W:` is not green; `◈95% →14:32` from `prompt_cache.expires_at`; `✗tools` etc. from `last_miss_cause` for 15 min after a miss; `session_name`; PR/MR badge from `pr.*` as an OSC 8 link; blocks dropped by rank to fit `$COLUMNS`. One python3 start still covers both limit windows.
- *Subagent rows* (`subagent-statusline.sh`): one jq program; the main line's effort check carried to subagents; `tokenSamples` as a sparkline.
- *Plugin*: `.claude-plugin/` (the repo is its own marketplace), `/claude-code-statusline:setup`, `scripts/install.sh`, `scripts/launch.sh`.
- Tests 20 → 33.

**Decisions.**
- *Cache expiry as a clock time, not a countdown.* Claude Code does not redraw the line while you are away (only on events, `refreshInterval`, `resets_at`, `expires_at`), so "47m" would freeze exactly when it matters.
- *Weekly countdown only when `W:` is yellow or red* — days away rarely matter, and the line is long.
- *Pace shows only the warning (`⇡`)*, not headroom (`⇣`): the line answers "will I run out", not "how well am I doing".
- *A launcher, not a path to the plugin.* A plugin's root is `cache/<mkt>/<plugin>/<version>/`, new per version, deleted 14 days after an update; `${CLAUDE_PLUGIN_ROOT}` is not expanded in `statusLine`. The launcher lives in the plugin's data directory and reads `installPath` from `installed_plugins.json` on each run.
- *Setup only on the user's word.* The plugin cannot set `statusLine` itself (plugin `settings.json` honours only `agent` and `subagentStatusLine`); the skill runs a dry run first, asks, keeps a backup, and has `disable-model-invocation: true`. No SessionStart hook that rewrites settings.json after updates — that would be silent automation of the user's settings.
- *Subagent rows via the setup, not the plugin's own `settings.json`*: whether `${CLAUDE_PLUGIN_ROOT}` expands in a plugin's `subagentStatusLine` is undocumented, and the code of 2.1.283 runs the command as written.

**Pitfalls.**
- *bash 3.2 and negated classes.* `${s//[^⚡📡]/}` matched Cyrillic byte by byte, so a session name measured 57 columns instead of 34 and a block that fitted was dropped. Literal removal (`${s//⚡/}`) instead; caught by the `fit-70` golden.
- *jq escapes in a shell string.* `"[\\u0000-\\u001f]"` inside single quotes became a class that ate letters; `"[\u0001-\u001f\u007f]"` is what jq's regex needs.
- *Subshells in a loop.* Width by `$(cols_of …)` per block per pass cost 8–14 ms; counted once, into a variable: ~1 ms.
- *The push guard applies to sandboxes too.* Simulating a plugin update by pushing to a scratch bare repo was blocked by the hook; pointed the scratch marketplace at a clone and committed there instead.

**Verified.** 33/33 on macOS (bash 3.2). The plugin end to end with the real CLI in a sandbox `CLAUDE_CONFIG_DIR` (install from a git source, setup, render through the launcher, update to a new commit, old directory removed, plugin gone). Render time: 63 ms `main` → 65–66 ms with every new block and fitting on.

**Not verified.** Linux and Windows runs of the new tests (`date -d @` is the GNU branch; `cygpath -m` in the installer); the subagent rows and OSC 8 link by eye in a live session; `claude plugin marketplace add tsalkin/claude-code-statusline` from GitHub (the branch is not pushed); shellcheck (not installed here).

## 2026-09-28 — prior-art survey

**Context.** The owner asked what other Claude Code status lines do — ideas and code worth taking.

**What happened.** Read the official status-line docs and ~12 projects (ccstatusline, claude-hud, CCometixLine, claude-powerline, claude-pace, kcchien, claudeline, claude-watch, rz1989s, daniel3303, cship, ccusage). Result in `docs/PRIOR-ART.md`: payload fields this script does not read yet, a project table, ideas ranked by fit, things to avoid. No code changed.

**Insight.** Little *code* is worth copying; the useful ideas are fields already in the payload that the script ignores — `prompt_cache.expires_at` / `last_miss_cause`, `rate_limits.seven_day.resets_at` (pace for `W:`), `session_name`, `pr.*`, env `COLUMNS` — plus the new `subagentStatusLine` setting, which none of the surveyed projects uses. The one formula worth taking (claude-pace: `used% − elapsed% of window`) is ~10 lines of bash, easier rewritten than copied.

**Open.** Owner's choice pending: (1) payload batch — pace, cache expiry + miss cause, session name, PR badge (recommended first); (2) `subagentStatusLine` script (strategic); (3) plugin packaging.

## 2026-09-28 — three platforms, one tested main

**Context.** Until today the script had only ever run on macOS, while the README promised Linux and was silent about Windows. A second session on a Windows 11 machine (Git Bash) had prepared two branches; a proofreading pass for a blog post had found three defects in the published commit.

**What happened.**
- `windows-fixes` (3 commits) verified on macOS and merged: the tests run under Git Bash (`.gitattributes` pins LF; the sandbox PATH picks up this machine's `jq`/`git`/`python3`); session time counts from the transcript's *birth* (`stat -f %B` on macOS, `stat -c %W` on GNU, `%Y` as a fallback) instead of its mtime, which was always "now" on Linux and Windows; render is ~2× faster on macOS and 3× on Windows (one `jq` via `@sh` + `eval`, one `awk` for STATE.md instead of ~12 grep/sed pipes).
  The STATE.md rewrite was checked by a diff run of the old and new script over 10 STATE.md variants (apostrophes, both quote kinds, `$(…)` and backticks, CRLF, two frontmatter blocks, duplicate keys, `null`): byte-identical output.
- The context bar drew the same `━` for the filled and the empty part, so only colour showed the fill. Now filled `▰` bright (`\033[9Xm`), empty `▱` dim (`\033[0;2;3Xm`), and cells round to the nearest (15% of 6 → 1). A full bar now starts at 92%.
- `examples/config.sh` was missing `STATUSLINE_SHOW_RC` and `STATUSLINE_USAGE_CACHE`.
- `fallback-and-paths` merged: the usage-limits fallback reads the login where Claude Code keeps it (macOS Keychain, then `$CLAUDE_DIR/.credentials.json`; Linux/Windows the file only — `secret-tool` and `Get-StoredCredential` removed); the token reaches `curl` on stdin (`-H @-`), never argv; the GSD context bridge writes to `${TMPDIR:-/tmp}`, which is where the hook's `os.tmpdir()` reads — on macOS `/tmp` was the wrong directory, so the context-monitor warning never fired there.
- Test suite: 19 cases, passing on macOS (bash 3.2, BWK awk), Ubuntu 24.04 (bash 5.2, gawk, ext4) and Windows 11 Git Bash (bash 5.3).

**Pitfalls.**
- *Executable bit that only one platform ignores.* The fake `curl`/`security` for the usage tests were committed 644. Git Bash ignores the x bit, so the tests passed on Windows; macOS and Linux skip a non-executable file in PATH lookup, so the **real** `curl` and `security` ran — the test token went to the real endpoint. Fixed with mode 755 and a gate in `run.sh` (`usage_bin_ok`): a non-executable fake fails the case before anything renders. Reverse-checked: 644 → red with the reason. That gate alone stays green on Windows (Git Bash reports any `#!` file as executable), so a second one, `fixture-modes`, checks the **git index mode** (100755) of every `tests/fixtures/*bin/*` — it goes red on the machine that made the commit. Reverse-checked the same way.
- *A check that checks nothing.* The "only the bar changed in the goldens" diff masked `[━▰▱]` with Perl without `-Mutf8`, i.e. as a byte class. It happened to be right; re-verified with `perl -CS -Mutf8`.
- *Claims ahead of runs.* The README said "Works on Linux" with no Linux run; it was narrowed first, then restored with the environment named once the suite had passed there.

**Verified live (not only in tests).** The fallback on macOS with a real Keychain login: the endpoint answered, `H:`/`W:` rendered, and a logging shim showed `curl`'s argv carried `-H @-` and no token. The bridge file of a live session moved from `/tmp` to `/var/folders/…/T`.

**Not verified.** The fallback with a real login on Linux and Windows (`.credentials.json`); the ▰▱ glyph width by eye in a Windows terminal (Unicode EAW says narrow).
