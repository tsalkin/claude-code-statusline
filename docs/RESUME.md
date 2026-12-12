# RESUME — where to pick up

**Now (12.12, after `/restart` with CANI; Claude Code 2.1.346).** Nothing in progress; tree clean. Gate green on 2.1.346 (DEVLOG 12.12); `tests/run.sh` 108/108 at the restart. Today: pace-band 0.23.8 (BL-6) pushed by the owner; BL-5, BL-24 closed; column «Решение» (hub «2564 А»); `scripts/worktree-new.sh` (CANI).
- **Next (the session's, *not started*):** BL-1 — after key № 2 (week 09.12–16.12, due 16.12) read `pace:seven_day.keys` (DEVLOG 08.12, «To read after key № 2»). Check whether the key came: the field `keys` inside `pace:seven_day` of `~/.claude/plugins/store/pace-band_inline-*.json` — absent on 11.12 12:50 and on 12.12 12:45 (key № 1 of 07.12 came before 0.23.7 wrote the journal); if key № 2 came, `keys` exists with at least one entry; if it is still absent, no key yet.
- **Push:** `origin/main` = `0f3c67c` (pace-band 0.23.8 in the catalog, pushed by the owner 12.12). After it, local only: BL-24 closed, `scripts/worktree-new.sh`, docs — no mod or line code: hold the push until the next code change (`git log --oneline @{u}..`).
- **Backlog:** `docs/BACKLOG.md` is the one list of open items (12 open: P1 BL-1, the rest P3). Column «Решение» (hub «2564 А», 12.12): every owner decision that needs work gets a row within 7 days, with its «N Б» there; done at once — a closed row with it. BL-24 (the push «2563 А») closed 12.12. After any change: `python3 scripts/backlog-slice.py`, then commit the slice in the pool by name (Working notes).
- **Letters to the hub.** 2.1.346 notes — closed (pool `e7e96d3d`, `--mark 2.1.346` by the hub). «2564 А» — answered (pool `b7310b8f`), the hub said it closes it. CANI 12.12 — closed by the hub (pool `9fa6dab2`; lines in the ledger `6a2ebe86`; the `merge-base` false refusal is the hub's H-218, a guard edit on the owner's word).
- Older handoff blocks (01.10–10.12, the decisions table, old loose ends): `docs/RESUME-archive.md`.

**Each new Claude Code version.** `bash scripts/version-gate.sh <new> <old>` runs the whole gate (`tests/run.sh`, `plugin test` of both mods on both binaries, `validate --strict`, `tsc`); it refuses during a meeting. Mod API diff: `python3 -I scripts/mod-api-diff.py <old> <new>`; `scripts/check-engine.sh <new>`. Then read the notes for the status line, `AgentRow` and mods. Fleet notes to the hub by letter; `cc-watch.py --mark` is the hub's. Before a finding goes to the hub or the owner as a decision, read its carrier (a hook's header and exits, the mod's own code).

**Loose ends.**
- Left untracked on purpose (hidden by `.git/info/exclude`): `docs/posts/` — the 08.11 LinkedIn/Slack post draft; the owner decides whether it goes into the repo.
- Linux and Windows runs (BL-4), the push webhook (BL-2): in the backlog. Branch `r-sl1` deleted 12.12 (BL-5 closed).

**Mods: the pace-band plugin.** `experiments/statusline-band/` is the plugin `pace-band@tsalkin`, a second entry in the marketplace, separate from pace-statusline. What it does:
- The last turn's cost goes into `$TMPDIR/pace-band-turn-<session>.txt` (interactive sessions only), and the line prints it dim at the end of its second line, with the agents' share in tokens.
- A band above the prompt shows only when there is something to act on; press `p` to open `/pace`.
- `/pace` is a pane with each limit window's forecast, the context by category, the fleet, and the turn's agents (press one to view it).
- A notification and a quiet hint under the prompt.

It speaks English or Russian (`hooks/words.ts`), switched for the mod and the line by `/pace en|ru|auto`. 407 tests (12.12). Every new session of the owner loads it (`env.CLAUDE_CODE_PLUGIN_DIRS` in `~/.claude/settings.json`; remove the variable to unload), so a broken edit in `experiments/statusline-band/` reaches all of them. Work in a worktree, and fast-forward `main` only on a green gate. If the owner installs `pace-band@tsalkin` as well, the mod loads twice; keep one of the two.

**Working notes.**
- **Backlog → slice:** a new, changed or closed item goes into `docs/BACKLOG.md` and then `python3 scripts/backlog-slice.py` (writes the slice through the pool's `slice-save.py`), commit the slice in the pool by name; at every `/restart`, step 2, run it too.
- The fleet dashboard reads this project's slice `~/.claude/shared/dashboard/slices/claude-code-statusline.json`. Its `work` field (contract: `~/.claude/shared/library/dashboard-contract.md`, section 3) holds the directions N1 (directory) and N2 (pace-band), the line L1 (each new Claude Code version) and the owner's key decisions. In the same move as taking or closing a direction, a line or a key decision of the owner, or a backlog item decided next: add or update its entry (`horizon`, `finished`, `result` in the owner's words) and move `updated`. The project has no phases (`absent: ["phases"]`).
- The live status line on the owner's Mac runs straight from this working copy (`~/.claude/settings.json` points at `statusline.sh` here), so checking out a branch changes it immediately.
- `git push` and remote branch deletion are done by the owner (a hook blocks them for the agent).
- Edits to `statusline.sh` or the mod reach the owner's live sessions at once. Make the worktree with `scripts/worktree-new.sh <scratchpad>/wt-… <branch>` (it copies every mod's types) and fast-forward `main` only when the gate is green.
- Run a gate as its own command and read its exit code: `check | tail && next` goes on after a red check (a hook refuses such a line).
- Mods can be switched off remotely by Anthropic (`tengu_plugin_hooks_modules` in `~/.claude.json`). Seen off on 2026-10-03 at 11:03 (back on by 11:08) and at 22:39; on again by the night of 03.10 (the owner used `/pace`). While it is off, no session loads the band or `/pace`, and `claude plugin test` refuses ("hooks modules are turned off in this process") — that is not a code failure. Check with `claude plugin test` in a folder with no mod, on Claude Code 2.1.292 or later: "no hooks module to load" means mods can load. The flag saved in `~/.claude.json` alone is not proof: it can lag the live value (fixes in 2.1.288 and 2.1.292; whether it lagged on 03.10 is not known, DEVLOG 07.10).
