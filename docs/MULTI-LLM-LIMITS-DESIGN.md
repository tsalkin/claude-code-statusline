# All the owner's LLM subscriptions on one pane — design draft (18.12, not built)

**Owner, 18.12:** think through how to put the day-share chart on the session pane together with the limits that
apply to the owner's GPT and Gemini accounts, so the whole picture and the spread of tasks are seen; the aim is to
use the subscriptions better and make the hub the coordinator between all the LLMs in use.

**Status:** «3204 А»: sources studied (Sl-I5, `docs/research/2026-12-18_llm-limits-sources.md`); the Codex row below holds, the Gemini rows are corrected by it. ChatGPT's allowance is shared with Codex since December, so the Codex reading is the chat's too, as of Codex's last run. Nothing built beyond pace-band 0.26.0
(the Claude week by day, `071e307`).

## 1. What each subscription lets us measure (checked 18.12)

| Subscription | Windows | Source on this Mac | Kind | Checked by |
|---|---|---|---|---|
| Claude (Max) | 5 h, week, in % | the response headers Claude Code passes to the mod | measured | pace-band since 0.8 |
| ChatGPT plan, Codex | 5 h (`primary`, `window_minutes: 300`) and week (`secondary`, `10080`), `used_percent`, `resets_at` | `~/.codex/sessions/YYYY/MM/DD/*.jsonl`, event `rate_limits` | measured, but only while Codex runs | `grep` of the newest journal, 18.12: `"primary":{"used_percent":6.0,"window_minutes":300,…},"secondary":{"used_percent":6.0,"window_minutes":10080,…}`; the newest month folder is `2026/11` — Codex was last used here 30.11 |
| Gemini CLI | — | closed for Google AI Pro and Ultra on 18.06.2026 (Google's blog); not installed here | none | Sl-I5 |
| Google AI Pro, Antigravity CLI (`agy`) | 5 h and week per model group (Gemini; Claude and GPT apart) | not on disk; the JSON `agy` passes to its own `statusLine` command (`quota.<bucket>.remaining_fraction`, `reset_time`; `plan_tier`) — once set up; `agy usage --json` on request; the log has «Individual quota reached … Resets in» only on refusal | measured, live sessions only (3 of 45 runs in December) | Sl-I5; `settings.json` has no `statusLine` (checked 18.12) |
| ChatGPT and Gemini in the browser / apps | message caps per model | none on the Mac | manual entry only | — |

So: Codex gives the same two windows as Claude, exactly; Gemini gives at best a daily request count; the chat apps
give nothing to read.

## 2. One shape for every window

A shared file the hub writes, every collector its own entry, the pane only reads:

```
~/.claude/shared/ops/llm-limits.json
{ "v": 1, "windows": [
  { "provider": "codex", "plan": "plus", "kind": "week", "used": 6.0, "resetsAt": 1797784060000,
    "span": 604800000, "points": [{ "t": …, "used": … }], "source": "measured", "at": … },
  { "provider": "gemini-cli", "kind": "day", "used": 12.4, "limit": 1500, "requests": 186, "source": "measured", "at": … },
  { "provider": "chatgpt-app", "kind": "note", "text": "…", "source": "manual", "at": … } ] }
```

`points` is what lets the day-share arithmetic of 0.26.0 (`daySpends`, `dayCells` in `hooks/pace.ts`) run on any
window: the function already takes a window with a span, a reset and readings. A `day` window needs no shares:
its share is the day.

## 3. The pane

Under the Claude limits, a block «other subscriptions», one row a window: the same bar, the day's share `┊` for
weekly windows, the reading's age and its kind (measured / estimate / entered). A reading older than its window's
reset is shown as stale, never as current. The block shows only when the file exists, so a catalog user sees
nothing new.

## 4. The hub as coordinator

The hub owns the collectors (Codex journals, Gemini once a source is found, a manual entry for the apps), the
file, and the routing: the fleet's task classes (`library/models-and-effort-fleet.md`) against what each
subscription has left today — e.g. research and long reading to Gemini or Codex when the Claude week runs past its
day share, API credits before they expire. Its dashboard gets the same picture for all projects. This project
builds only the pane's reading of the file and lends the arithmetic.

## 5. Open before building

1. Gemini: does Antigravity (or the CLI) write its quota anywhere readable, and which product does the owner's
   plan run on now — a short study by the source, not by guides.
2. Which subscriptions the owner actually holds (ChatGPT plan, Google AI plan) — the owner's word, not guessed.
3. The hub's will to own collectors and routing — a letter after the owner's choice.
