#!/bin/bash
# claude-code-statusline — a two-line status line for Claude Code.
#
# Line 1: model · [remote control] · effort · context · prompt cache · usage limits · session time
# Line 2: [GSD state] · [tasks] · [session name] · project · git branch · [PR] · worktree · [last turn]
#
# Claude Code pipes a JSON payload to this script on stdin after every assistant
# message; whatever it prints becomes the status line.
#
# Every block can be switched off and every threshold changed through environment
# variables or an optional config file — see README.md.
#
# Requires: bash, jq. Optional: git (branch), python3 (reset countdown, effort
# check, GSD bridge).
#
# SPDX-License-Identifier: MIT

if ! command -v jq >/dev/null 2>&1; then
    # With the command for this system: a first run is where jq is missing.
    case "$OSTYPE" in
        darwin*)      jq_how="brew install jq" ;;
        msys*|cygwin*) jq_how="winget install jqlang.jq" ;;
        *)  jq_how="https://jqlang.org/download"
            for how in "apt-get|sudo apt install jq" "dnf|sudo dnf install jq" "pacman|sudo pacman -S jq" "apk|sudo apk add jq"; do
                command -v "${how%%|*}" >/dev/null 2>&1 && { jq_how="${how#*|}"; break; }
            done ;;
    esac
    printf '%s\n' "[statusline] jq not found. Install jq: $jq_how"
    exit 0
fi

input=$(cat)

# === Settings ===============================================================
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"

# Optional config file: plain shell, sourced as-is. Values set there override the
# environment; anything left unset falls back to the defaults below.
STATUSLINE_CONFIG="${STATUSLINE_CONFIG:-${XDG_CONFIG_HOME:-$HOME/.config}/claude-code-statusline/config.sh}"
# shellcheck disable=SC1090
[ -f "$STATUSLINE_CONFIG" ] && . "$STATUSLINE_CONFIG"

# Blocks (1 = show, 0 = hide)
: "${STATUSLINE_SHOW_MODEL:=1}"
: "${STATUSLINE_SHOW_EFFORT:=1}"
: "${STATUSLINE_SHOW_EFFORT_CHECK:=1}"   # "(≠xhigh)" when running below the configured effort
: "${STATUSLINE_SHOW_MODEL_CHECK:=1}"    # "(≠opus)" when running on another model than the configured one
: "${STATUSLINE_SHOW_CONTEXT:=1}"
: "${STATUSLINE_SHOW_CACHE:=1}"
: "${STATUSLINE_SHOW_LIMITS:=1}"
: "${STATUSLINE_SHOW_TIME:=1}"
: "${STATUSLINE_SHOW_GSD:=1}"            # only renders if .planning/STATE.md / GSD caches exist
: "${STATUSLINE_SHOW_TASKS:=1}"          # only renders if STATUSLINE_TASKS_CMD or _CACHE is set
: "${STATUSLINE_SHOW_PROJECT:=1}"
: "${STATUSLINE_SHOW_GIT:=1}"
: "${STATUSLINE_SHOW_WORKTREE:=1}"
: "${STATUSLINE_SHOW_RC:=1}"               # "📡 RC" while the session is under remote control
: "${STATUSLINE_SHOW_PACE:=1}"             # "⇡12%" when a limit is being used faster than its window runs
: "${STATUSLINE_SHOW_CACHE_EXPIRY:=1}"     # "→14:32" when the warm prompt cache goes cold
: "${STATUSLINE_SHOW_IDLE_COMPACT:=1}"     # "compact ~14:26" instead, for a session Claude Code compacts when idle
: "${STATUSLINE_SHOW_MISS_CAUSE:=1}"       # "✗tools" after a recent cache miss
: "${STATUSLINE_SHOW_SESSION_NAME:=1}"     # the session's name (--name, /rename, or its AI title)
: "${STATUSLINE_SHOW_PR:=1}"               # open pull / merge request of the branch
: "${STATUSLINE_SHOW_TURN:=1}"             # what the last turn cost, written by the pace-band mod
: "${STATUSLINE_SHOW_SPEED:=1}"            # "⚡1.4%/h 2× · 4h left today" while work outpaces the week, from the pace-band mod
: "${STATUSLINE_SHARE_FLEET:=1}"           # with the pace-band mod: this session's name and cache for /pace

# Thresholds
: "${STATUSLINE_BAR_LEN:=6}"
: "${STATUSLINE_CTX_WARN:=50}"           # context used % → yellow at or above
: "${STATUSLINE_CTX_CRIT:=80}"           # context used % → red at or above
: "${STATUSLINE_LIMITS:=used}"           # limits as used ("5h used 30%"); left = as remaining, "H:70% W:88%"
: "${STATUSLINE_LIMIT_OK:=50}"           # limit remaining % → green above, whichever way it is shown
: "${STATUSLINE_LIMIT_WARN:=20}"         # limit remaining % → yellow above, red otherwise
: "${STATUSLINE_CACHE_GOOD:=90}"         # prompt-cache hit % → green at or above
: "${STATUSLINE_PACE_WARN:=5}"           # used % minus elapsed % of the window → "⇡" at or above
: "${STATUSLINE_MISS_RECENT:=900}"       # seconds a cache-miss cause stays on screen
: "${STATUSLINE_NAME_MAX:=32}"           # session name longer than this is cut with "…"

# Language of the line's own words: auto = the kit's language, set by the pace-band
# mod (/config → pace-band.language, or /pace en|ru|auto), else Claude Code's own
# `language` setting (/config → Language); en or ru pins one.
: "${STATUSLINE_LANG:=auto}"

# Clickable PR number (OSC 8 hyperlink). 0 = plain text, for terminals or tmux setups
# that print the escape sequence instead of hiding it.
: "${STATUSLINE_LINKS:=1}"

# Fit to the terminal width: drop the least important blocks until each line fits.
# Claude Code passes the width in $COLUMNS; STATUSLINE_WIDTH overrides it. RESERVE is
# what Claude Code's own indent and padding take from that width.
: "${STATUSLINE_FIT:=1}"
: "${STATUSLINE_WIDTH:=${COLUMNS:-}}"
: "${STATUSLINE_WIDTH_RESERVE:=4}"

# Tasks module (optional): a command printing JSON
#   {"total": N, "first": "text", "priority": 0..9, "urgent": N}
# and/or a cache file with the same JSON plus "_cwd" (used while fresh and for this cwd).
: "${STATUSLINE_TASKS_CMD:=}"
: "${STATUSLINE_TASKS_CACHE:=}"
: "${STATUSLINE_TASKS_TTL:=180}"

# GSD context bridge for the gsd-context-monitor hook: auto = only if that hook is installed.
: "${STATUSLINE_GSD_BRIDGE:=auto}"

# Fixed clock for tests.
NOW="${STATUSLINE_NOW:-$(date +%s)}"

# === Language ===============================================================
# The line's own words, in English or Russian. Models, branches, session names and
# task text are shown as they come.

# Claude Code's `language` setting into CC_LANGUAGE, and the kit's language (the
# pace-band mod's `language` option) into KIT_LANGUAGE. Claude Code writes
# settings.json with its top-level keys two spaces in, so its own `language` is read
# without starting a process. A "language" anywhere else (a plugin's options, or a
# file laid out by hand) takes one jq, which reads both.
claude_language() {
    local f="$CLAUDE_DIR/settings.json" line top="" nested="" both re='^  "language"[[:space:]]*:[[:space:]]*"([^"]*)"'
    CC_LANGUAGE="" KIT_LANGUAGE=""
    [ -f "$f" ] || return 0
    while IFS= read -r line || [ -n "$line" ]; do
        case "$line" in *'"language"'*) ;; *) continue ;; esac
        if [ -z "$top" ] && [[ "$line" =~ $re ]]; then
            CC_LANGUAGE="${BASH_REMATCH[1]}"
            top=1
        else
            nested=1
        fi
    done < "$f"
    [ -n "$nested" ] || return 0
    # pluginConfigs is keyed by the plugin's name: pace-band (a plugin folder),
    # pace-band@inline, or pace-band@<marketplace> once installed.
    both=$(jq -r '[(.language | strings) // "",
        ([.pluginConfigs | objects | to_entries[] | select(.key | test("^pace-band(@|$)"))
            | .value | objects | .options | objects | .language | strings][0] // "")] | join("|")' "$f" 2>/dev/null) || return 0
    case "$both" in *"|"*) CC_LANGUAGE=${both%%|*} KIT_LANGUAGE=${both#*|} ;; esac
    return 0
}

# Claude Code takes any language name or code ("Russian", "ru", "ru-RU"); anything
# but Russian gets the English words. Sets ui_lang (no subshell: a fork costs on Windows).
lang_of() {
    case "$1" in
        [Rr][Uu]|[Rr][Uu][Ss]|[Rr][Uu][-_]*|[Rr][Uu][Ss][Ss][Ii][Aa][Nn]|Русский|русский|РУССКИЙ) ui_lang=ru ;;
        *) ui_lang=en ;;
    esac
}

case "$STATUSLINE_LANG" in
    en|ru) ui_lang=$STATUSLINE_LANG ;;
    *)  claude_language
        case "$KIT_LANGUAGE" in
            en|ru) ui_lang=$KIT_LANGUAGE ;;
            *) lang_of "$CC_LANGUAGE" ;;
        esac ;;
esac

# key|English|Russian: every row needs all three (tests/run.sh checks it).
while IFS='|' read -r key en ru; do
    if [ "$ui_lang" = ru ]; then printf -v "W_$key" '%s' "$ru"; else printf -v "W_$key" '%s' "$en"; fi
done <<'WORDS'
D|d|д
H|h|ч
M|m|м
HOUR|H:|Ч:
WEEK|W:|Н:
FIVE|5h|5ч
SEVEN|7d|7д
USED|used|расход
LATER|limits after the first reply|лимиты после первого ответа
CTX|ctx|контекст
CACHE|cache|кеш
COLD|cold|остыл
COMPACT|compact|сжатие
TOOLS|tools|инстр
SYSTEM|system|сист
TTL|ttl|срок
SERVER|server|сервер
PHASE|ph|ф
SPEED|⚡{rate}%/h {ratio}×|⚡{rate} %/ч ×{ratio}
TODAY|{span} left today|сегодня хватит на {span}
OVER|over today's budget|бюджет дня исчерпан
LASTS|budget lasts all day|до конца дня хватит
WORDS

mtime() {  # file modification time, epoch seconds
    if [[ "$OSTYPE" == "darwin"* ]]; then
        stat -f %m "$1" 2>/dev/null
    else
        stat -c %Y "$1" 2>/dev/null
    fi
}

# === Extract from JSON ======================================================
# One jq for all fields: every process start costs ~40 ms on Windows, and
# eighteen separate calls made up most of a two-second render. @sh quotes each
# value for the shell.
eval "$(printf '%s' "$input" | jq -r '@sh "
current_dir=\(.workspace.current_dir // "")
project_dir=\(.workspace.project_dir // "")
model_name=\(.model.display_name // "")
used_pct=\(.context_window.used_percentage // 0)
context_size=\(.context_window.context_window_size // 200000)
context_in=\(.context_window.total_input_tokens // "")
cc_version=\(.version // "")
transcript=\(.transcript_path // "")
session_id=\(.session_id // "")
effort=\(.effort.level // "")
thinking=\(.thinking.enabled // false)
cache_warm=\(.prompt_cache.warm // false)
cache_hit=\(.prompt_cache.hit_ratio // "")
cache_cold_tokens=\(.prompt_cache.recache_tokens_if_cold // "")
model_id=\(.model.id // "")
git_worktree=\(.workspace.git_worktree // "")
rl_five_used=\(.rate_limits.five_hour.used_percentage // "")
rl_week_used=\(.rate_limits.seven_day.used_percentage // "")
rl_five_reset=\(.rate_limits.five_hour.resets_at // "")
rl_week_reset=\(.rate_limits.seven_day.resets_at // "")
cache_expires=\(.prompt_cache.expires_at // "")
cache_ttl=\(.prompt_cache.ttl // "")
miss_at=\(.prompt_cache.last_miss_at // "")
miss_causes=\((try (.prompt_cache.last_miss_cause.causes | map(tostring) | join(" ")) catch "") // "")
session_name=\(.session_name // "")
pr_number=\(.pr.number // "")
pr_url=\(.pr.url // "")
pr_state=\(.pr.review_state // "")
pr_kind=\(.pr.kind // "")"' 2>/dev/null)"
# Input that is not JSON at all leaves everything unset: same defaults as above.
: "${used_pct:=0}" "${context_size:=200000}"
: "${effort:=}" "${thinking:=false}" "${cache_warm:=false}"

# === Git branch + project ===================================================
cd "$current_dir" 2>/dev/null || cd "$project_dir" 2>/dev/null
[ -z "$current_dir" ] && current_dir="$PWD"
branch=""
if [ "$STATUSLINE_SHOW_GIT" = "1" ] && command -v git >/dev/null 2>&1; then
    branch=$(git -c core.useReplaceRefs=false -c gc.auto=0 branch --show-current 2>/dev/null)
fi
project=$(basename "$current_dir")

# === Session time (from transcript file birth) ==============================
# Nothing in the first minute: "0m" says nothing.
session_time=""
if [ -n "$transcript" ] && [ -f "$transcript" ]; then
    # Birth time, not modification time: the transcript is appended after every
    # message, so its mtime is always "just now". GNU stat prints 0 or "-" when the
    # file system keeps no birth time; then the mtime is all there is.
    if [[ "$OSTYPE" == "darwin"* ]]; then
        start=$(stat -f %B "$transcript" 2>/dev/null)
    else
        start=$(stat -c %W "$transcript" 2>/dev/null)
        case "$start" in ''|0|-|*[!0-9]*) start=$(stat -c %Y "$transcript" 2>/dev/null) ;; esac
    fi
    if [ -n "$start" ]; then
        elapsed=$(( NOW - start ))
        [ "$elapsed" -lt 0 ] && elapsed=0
        mins=$(( elapsed / 60 ))
        if [ $mins -ge 60 ]; then
            session_time="$((mins / 60))${W_H} $((mins % 60))${W_M}"
        elif [ $mins -ge 1 ]; then
            session_time="${mins}${W_M}"
        fi
    fi
fi

# === Settings Claude Code reads =============================================
# Auto-compact turned off by the environment, the way Claude Code reads it.
compact_off_env() {
    local v
    for v in "${DISABLE_COMPACT:-}" "${DISABLE_AUTO_COMPACT:-}"; do
        case "$(printf '%s' "$v" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')" in
            1|true|yes|on) return 0 ;;
        esac
    done
    return 1
}
# The settings as Claude Code layers them, the first that names a key wins; the
# older global config last. Only files that exist: jq reads past a missing one, but
# exits 2 and complains. Fills settings_files.
find_settings_files() {
    local f
    settings_files=()
    for f in "$project_dir/.claude/settings.local.json" "$project_dir/.claude/settings.json" \
             "$CLAUDE_DIR/settings.json" "${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json"; do
        [ -f "$f" ] && settings_files+=("$f")
    done
}

# === Context bar ============================================================
# The percent is how far the context has come toward auto-compaction, as /context
# counts it: at 100% Claude Code compacts. With auto-compact off it is the share of
# the whole window. Claude Code 2.1.336 and later send it so. An older one sent the
# share of the whole window: it is brought to the same footing here, auto-compact
# being AUTO_COMPACT_BUFFER_PCT short of the full window (the payload does not say
# where). Tokens: total_input_tokens, the tokens in the context now, from 2.1.336 on;
# before, worked out from the share of the whole window.
AUTO_COMPACT_BUFFER_PCT=16.5
old_percent=false
if [[ "$cc_version" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+) ]]; then
    v_maj=${BASH_REMATCH[1]} v_min=${BASH_REMATCH[2]} v_pat=${BASH_REMATCH[3]}
    if [ "$v_maj" -lt 2 ] || { [ "$v_maj" -eq 2 ] && { [ "$v_min" -lt 1 ] || { [ "$v_min" -eq 1 ] && [ "$v_pat" -lt 336 ]; }; }; }; then
        old_percent=true
    fi
fi
if [ "$old_percent" = false ] && [[ "$context_in" =~ ^[0-9]+$ ]]; then
    context_tokens=$context_in
else
    context_tokens=$(echo "$used_pct $context_size" | awk '{printf "%.0f", $1 * $2 / 100}')
fi
ctx_pct=$used_pct
if [ "$old_percent" = true ] && ! compact_off_env; then
    # One jq, only on an older Claude Code: autoCompactEnabled where it is named.
    find_settings_files
    auto_on=true
    [ "${#settings_files[@]}" -gt 0 ] && auto_on=$(jq -sr \
        '[.[] | .autoCompactEnabled? | select(. != null)] | if length == 0 then true else .[0] end' \
        "${settings_files[@]}" 2>/dev/null)
    [ "$auto_on" != "false" ] && ctx_pct=$(echo "$used_pct $AUTO_COMPACT_BUFFER_PCT" \
        | awk '{p = $1 * 100 / (100 - $2); if (p > 100) p = 100; printf "%.2f", p}')
fi
used_int=$(printf "%.0f" "$ctx_pct" 2>/dev/null || echo 0)
if [ "$context_tokens" -ge 1000 ] 2>/dev/null; then
    tokens_display="$((context_tokens / 1000))K"
else
    tokens_display="${context_tokens}"
fi
# After the tokens, the point the percent counts to (owner 1822 Б): where Claude Code
# compacts, or the whole window with auto-compact off. The payload does not say where
# that is. Claude Code 2.1.336 and later send the percent as Math.round(tokens / point
# * 100), so one reading puts the point in a range: 336K at 84% is 397.6K–402.4K, a
# range 1/84 of the point wide. Rounded to 10K, one reading alone still flickers
# between turns (393K showed as 390K and 400K, R-Sl1 observation 5). So the session
# keeps the range in <tmp>/statusline-ctx-point-<session>.txt, "<lo>|<hi>|<model>|<window>",
# and narrows it with every reading (owner 1939 В): the point settles and holds still.
# A reading outside the kept range (auto-compact changed), another model or window
# starts a new range. Shown once the range is within 5.1% of the point (one reading
# from 20% on; under that the whole-number percent is too coarse), to 10K, and to 1K
# once the range is within 1K. A reading at 100% narrows nothing (capped: the tokens
# may be past the point), but the kept point still shows. Older Claude Code: the
# percent is our own estimate, tokens / percent to 10K from 20%, nothing kept.
point_display=""
if [ "$old_percent" = false ] && [[ "$context_tokens" =~ ^[0-9]+$ && "$ctx_pct" =~ ^[0-9]+$ ]]; then
    pt_lo=0 pt_hi=0 pt_file="" pt_line="" pt_was=""
    if [ -n "$session_id" ] && [[ ! "$session_id" == */* ]] && [[ ! "$session_id" == *..* ]]; then
        pt_file="${TMPDIR:-/tmp}"
        pt_file="${pt_file%/}/statusline-ctx-point-${session_id}.txt"
        if [ -f "$pt_file" ] && { IFS= read -r pt_line < "$pt_file" || [ -n "$pt_line" ]; }; then
            IFS='|' read -r k_lo k_hi k_model k_size <<< "$pt_line"
            if [[ "$k_lo" =~ ^[0-9]+$ && "$k_hi" =~ ^[0-9]+$ ]] && [ "$k_lo" -le "$k_hi" ] \
                && [ "$k_model" = "$model_id" ] && [ "$k_size" = "$context_size" ]; then
                pt_lo=$k_lo pt_hi=$k_hi pt_was="$pt_line"
            fi
        fi
    fi
    if [ "$ctx_pct" -ge 1 ] && [ "$ctx_pct" -le 99 ]; then
        # round(x) = p  ⇔  p - 0.5 ≤ 100·tokens/point < p + 0.5
        r_lo=$(( 200 * context_tokens / (2 * ctx_pct + 1) ))
        r_hi=$(( 200 * context_tokens / (2 * ctx_pct - 1) ))
        if [ "$pt_hi" -gt 0 ] && [ "$r_lo" -le "$pt_hi" ] && [ "$r_hi" -ge "$pt_lo" ]; then
            [ "$r_lo" -gt "$pt_lo" ] && pt_lo=$r_lo
            [ "$r_hi" -lt "$pt_hi" ] && pt_hi=$r_hi
        else
            pt_lo=$r_lo pt_hi=$r_hi
        fi
        pt_line="${pt_lo}|${pt_hi}|${model_id}|${context_size}"
        if [ -n "$pt_file" ] && [ "$pt_line" != "$pt_was" ] && [[ ! "$model_id" == *'|'* ]]; then
            printf '%s\n' "$pt_line" > "$pt_file" 2>/dev/null
        fi
    fi
    if [ "$pt_hi" -gt 0 ]; then
        pt_mid=$(( (pt_lo + pt_hi) / 2 ))
        pt_w=$(( pt_hi - pt_lo ))
        if [ "$pt_w" -le 1000 ]; then
            point_display="$(( (pt_mid + 500) / 1000 ))K"
        elif [ $(( pt_w * 1000 )) -le $(( pt_mid * 51 )) ]; then
            point_display="$(( (pt_mid + 5000) / 10000 * 10 ))K"
        fi
    fi
elif [[ "$context_tokens" =~ ^[0-9]+$ ]]; then
    point_display=$(echo "$context_tokens $ctx_pct" | awk '$2 >= 20 && $2 < 100 {
        printf "%dK", int($1 * 100 / $2 / 10000 + 0.5) * 10 }')
fi
context_display="${tokens_display}${point_display:+/$point_display}"

bar_len=$STATUSLINE_BAR_LEN
filled=$(( (used_int * bar_len + 50) / 100 ))   # nearest cell: 15% of 6 → 1, not 0
empty=$((bar_len - filled))
# ANSI hue: 2 green, 3 yellow, 1 red. Filled part bright (9x), empty part dim (2;3x).
if [ "$used_int" -lt "$STATUSLINE_CTX_WARN" ]; then
    ctx_hue=2
elif [ "$used_int" -lt "$STATUSLINE_CTX_CRIT" ]; then
    ctx_hue=3
else
    ctx_hue=1
fi
bar="\033[9${ctx_hue}m"
for ((i=0; i<filled; i++)); do bar+="▰"; done
bar+="\033[0;2;3${ctx_hue}m"
for ((i=0; i<empty; i++)); do bar+="▱"; done
bar+="\033[0m"

# === GSD context bridge (for the GSD context-monitor hook) ==================
# Writes the context bar's percent, how far toward auto-compaction, and what is left of
# that way to <tmp>/claude-ctx-<session>.json so the hook can warn before
# auto-compaction. Nothing is printed. <tmp> is where the hook reads:
# Node's os.tmpdir() — $TMPDIR on macOS and Linux (/var/folders/… on a Mac, not
# /tmp), %TEMP% on Windows, which Git Bash mounts as /tmp and exports as $TMPDIR.
gsd_bridge=0
case "$STATUSLINE_GSD_BRIDGE" in
    1|on|true) gsd_bridge=1 ;;
    auto) [ -f "$CLAUDE_DIR/hooks/gsd-context-monitor.js" ] && gsd_bridge=1 ;;
esac
if [ "$gsd_bridge" = "1" ] && [ -n "$session_id" ] && [[ ! "$session_id" == */* ]] && [[ ! "$session_id" == *..* ]]; then
    bridge_dir="${TMPDIR:-/tmp}"
    bridge_path="${bridge_dir%/}/claude-ctx-${session_id}.json"
    printf '{"session_id":"%s","remaining_percentage":%s,"used_pct":%s,"timestamp":%s}' \
        "$session_id" "$((100 - used_int))" "$used_int" "$NOW" > "$bridge_path" 2>/dev/null
fi

# === Usage limits ===========================================================
usage_color() {  # $1 = % remaining
    local val=$1
    if [ "$val" -gt "$STATUSLINE_LIMIT_OK" ] 2>/dev/null; then
        echo "\033[32m"
    elif [ "$val" -gt "$STATUSLINE_LIMIT_WARN" ] 2>/dev/null; then
        echo "\033[33m"
    else
        echo "\033[31m"
    fi
}

limit_times() {  # $1 five_used $2 five_reset $3 week_used $4 week_reset → "t5|p5|t7|p7"
    # t = time to reset ("2h10m", "4d15h"); p = pace, used % minus the % of the window
    # already gone, rounded. Reset times come as UNIX epoch (payload) or ISO-8601
    # (usage endpoint). One interpreter start for both windows.
    python3 - "$1" "$2" "$3" "$4" "$NOW" "$W_D" "$W_H" "$W_M" 2>/dev/null <<'PYEOF'
import sys
from datetime import datetime
def epoch(v):
    v = v.strip()
    if not v or v == 'null':
        return None
    try:
        if v.replace('.', '', 1).isdigit():
            return float(v)
        return datetime.fromisoformat(v.replace('Z', '+00:00')).timestamp()
    except Exception:
        return None
d, h, m = sys.argv[6:9]
def left(s):
    if s >= 86400: return f'{s // 86400}{d}{(s % 86400) // 3600}{h}'
    if s >= 3600: return f'{s // 3600}{h}{(s % 3600) // 60}{m}'
    return f'{s // 60}{m}'
now = float(sys.argv[5])
out = []
for used, reset, window in ((sys.argv[1], sys.argv[2], 18000), (sys.argv[3], sys.argv[4], 604800)):
    t = p = ''
    r = epoch(reset)
    if r is not None and r >= now:
        s = int(r - now)
        t = left(s)
        try:
            p = str(round(float(used) - (window - min(s, window)) / window * 100))
        except ValueError:
            pass
    out += [t, p]
print('|'.join(out))
PYEOF
}

# The speed file's figures in this line's words, into speed_own; fails on anything
# but figures. Spans as the mod writes them (fmtSpan in hooks/pace.ts): minutes only
# under two hours, longer ones rounded to the hour. No subshell.
speed_words() {
    local rate ratio tail span h num='^[0-9]{1,6}(\.[0-9]{1,2})?$'
    speed_own=""
    [[ "$1" == *"|"*"|"* ]] || return 1
    IFS='|' read -r rate ratio tail <<< "$1"
    [[ "$rate" =~ $num && "$ratio" =~ $num ]] || return 1
    case "$tail" in
        "")    ;;
        over)  tail=" · $W_OVER" ;;
        lasts) tail=" · $W_LASTS" ;;
        *)  [[ "$tail" =~ ^[0-9]{1,5}$ ]] || return 1
            tail=$((10#$tail)); h=$(((tail + 30) / 60))
            if [ "$tail" -lt 60 ]; then span="${tail}${W_M}"
            elif [ "$tail" -lt 120 ]; then
                span="1${W_H}"; [ "$tail" -gt 60 ] && span="$span $((tail - 60))${W_M}"
            elif [ "$h" -lt 24 ]; then span="${h}${W_H}"
            else
                span="$((h / 24))${W_D}"; [ $((h % 24)) -gt 0 ] && span="$span $((h % 24))${W_H}"
            fi
            tail=" · ${W_TODAY/\{span\}/$span}" ;;
    esac
    if [ "$ui_lang" = ru ]; then rate=${rate/./,}; ratio=${ratio/./,}; fi
    speed_own="${W_SPEED/\{rate\}/$rate}"
    speed_own="${speed_own/\{ratio\}/$ratio}$tail"
}

# The speed of the work going on, written by the pace-band mod to
# <tmp>/pace-band-speed.txt as one line, "<epoch s>|<fast|over>|<text>", while
# the fleet works faster than the week allows (docs/PACE-SPEED-DESIGN.md). One
# file for every session: they all spend the same week. Shown only when written
# in the last 2 minutes; read with builtins, stripped as the turn file is.
# <text> is in the language of the session that wrote it. Since pace-band 0.29.1 a
# second line holds the same as figures, "<%/h>|<times the allowance>|<tail>", the
# tail being over, lasts, the minutes left today or nothing: with it the words are
# this line's own (BL-49).
speed_text() {
    [ "$STATUSLINE_SHOW_SPEED" = "1" ] || return 0
    local f="${TMPDIR:-/tmp}" line="" figures="" at tone text
    f="${f%/}/pace-band-speed.txt"
    [ -f "$f" ] || return 0
    { IFS= read -r line; IFS= read -r figures; } < "$f"
    [ -n "$line" ] || return 0
    IFS='|' read -r at tone text <<< "$line"
    [[ "$at" =~ ^[0-9]+$ ]] || return 0
    [ $((NOW - at)) -le 120 ] && [ $((at - NOW)) -le 60 ] || return 0
    if speed_words "$figures"; then
        text=$speed_own
    else
        text="${text//\\/}"; text="${text//[[:cntrl:]]/}"
        [ ${#text} -gt 40 ] && text="${text:0:39}…"
    fi
    [ -n "$text" ] || return 0
    if [ "$tone" = "over" ]; then printf '\033[31m%s' "$text"; else printf '\033[33m%s' "$text"; fi
}

# The week as the pace-band mod last saw it across the fleet, in
# <tmp>/pace-band-week.txt: "<epoch s of the reading>|<used %>|<resets at, epoch s>".
# The payload holds this session's last answer, hours old in an idle session
# (28.11: W 55% left, i.e. 45 used, while the week stood at 49; owner 1534 А).
# Within one window use only grows, so the higher figure is the fresher; a later
# window than the payload's (an idle session across a reset) replaces it while
# not past. A fourth field, after a reset key gave the limit back inside the
# window (owner 1780 А, 03.12): the points it returned. Then a payload 10 or more
# above the file's figure is this session's answer from before the key, and the
# file's wins. Read with builtins; sets rl_week_used and rl_week_reset.
fresh_week() {
    local f="${TMPDIR:-/tmp}" line="" at used reset back mine d
    f="${f%/}/pace-band-week.txt"
    [ -f "$f" ] || return 0
    IFS= read -r line < "$f" || [ -n "$line" ] || return 0
    IFS='|' read -r at used reset back <<< "$line"
    [[ "$at" =~ ^[0-9]+$ && "$used" =~ ^[0-9]+(\.[0-9]+)?$ && "$reset" =~ ^[0-9]+$ ]] || return 0
    [[ "$back" =~ ^[0-9]+$ ]] || back=0
    [ "$reset" -gt "$NOW" ] || return 0
    [[ "$rl_week_used" =~ ^[0-9]+(\.[0-9]+)?$ && "$rl_week_reset" =~ ^[0-9]+(\.[0-9]+)?$ ]] || return 0
    mine=${rl_week_reset%.*}
    d=$((reset - mine))
    if [ "$d" -ge 60 ]; then
        rl_week_used=$used; rl_week_reset=$reset
    elif [ "$d" -gt -60 ] && [ "${used%.*}" -gt "${rl_week_used%.*}" ]; then
        rl_week_used=$used
    elif [ "$d" -gt -60 ] && [ "$back" -gt 0 ] && [ $(( ${rl_week_used%.*} - ${used%.*} )) -ge 10 ]; then
        rl_week_used=$used
    fi
}

build_limits() {  # $1=five_used% $2=week_used% $3=five_reset $4=week_reset
    local fl wl fu wu fc wc t5="" p5="" t7="" p7="" h w sep=" "
    # remaining % = int(100 - used), truncated toward zero; used % rounded, as /pace
    # rounds it; "?" for a non-number. The colours always go by what remains.
    read -r fl wl fu wu < <(awk -v f="$1" -v w="$2" 'function num(u) { return u ~ /^-?[0-9]+(\.[0-9]*)?$/ }
        function left(u) { return num(u) ? int(100 - u) : "?" }
        function used(u) { return num(u) ? int(u + 0.5) : "?" }
        BEGIN { print left(f), left(w), used(f), used(w) }')
    if [ -n "$3$4" ]; then
        IFS='|' read -r t5 p5 t7 p7 <<< "$(limit_times "$1" "$3" "$2" "$4")"
    fi
    fc=$(usage_color "$fl"); wc=$(usage_color "$wl")
    if [ "$STATUSLINE_LIMITS" = "left" ]; then
        h="${fc}${W_HOUR}${fl}%${t5:+ $t5}"
        w="${wc}${W_WEEK}${wl}%"
    else
        # The direction is said once, at the first window shown (owner 3477 А).
        sep=" · "
        h="${fc}${W_FIVE} ${W_USED} ${fu}%${t5:+ $t5}"
        w="${wc}${W_SEVEN} ${wu}%"
        [ -z "$1" ] && w="${wc}${W_SEVEN} ${W_USED} ${wu}%"
    fi
    # The weekly countdown only once the week is no longer green: days away rarely matter.
    [ -n "$t7" ] && ! [ "$wl" -gt "$STATUSLINE_LIMIT_OK" ] 2>/dev/null && w="$w $t7"
    # Pace: burning the window faster than time passes it. Red whatever the remaining %.
    if [ "$STATUSLINE_SHOW_PACE" = "1" ]; then
        [ "$p5" -ge "$STATUSLINE_PACE_WARN" ] 2>/dev/null && h="$h \033[31m⇡${p5}%"
        [ "$p7" -ge "$STATUSLINE_PACE_WARN" ] 2>/dev/null && w="$w \033[31m⇡${p7}%"
    fi
    local sp
    sp=$(speed_text)
    [ -n "$sp" ] && w="$w $sp"
    # An account with no 5-hour limit (verified Ultra) gets no five_hour: the week alone.
    if [ -z "$1" ]; then echo "${w}\033[0m"; return; fi
    echo "${h}\033[0m${sep}${w}\033[0m"
}

limits_part="" limits_later=""
if [ "$STATUSLINE_SHOW_LIMITS" = "1" ]; then
    # rate_limits from the payload (Claude Code 2.1.80+): no stored login, no network
    fresh_week
    if [ -n "$rl_five_used" ]; then
        limits_part=$(build_limits "$rl_five_used" "${rl_week_used:-0}" "$rl_five_reset" "$rl_week_reset")
    elif [ -n "$rl_week_used" ]; then
        limits_part=$(build_limits "" "$rl_week_used" "" "$rl_week_reset")
    # Claude Code has the limits only after a session's first reply, and only for a
    # subscription: an empty context says there was none yet. An API key or a cloud
    # provider named in the environment will never bring them, so nothing is promised.
    elif [ "$context_tokens" = "0" ] && [ -z "${ANTHROPIC_API_KEY:-}${ANTHROPIC_AUTH_TOKEN:-}${CLAUDE_CODE_USE_BEDROCK:-}${CLAUDE_CODE_USE_VERTEX:-}${CLAUDE_CODE_USE_FOUNDRY:-}" ]; then
        limits_later="\033[2m${W_LATER}\033[0m"
    fi
fi

# === GSD state (milestone · status · phase) =================================
gsd_part=""
gsd_update=""
gsd_task=""
if [ "$STATUSLINE_SHOW_GSD" = "1" ]; then
    # The stop at $HOME needs one spelling of paths: on Windows current_dir comes
    # as C:\Users\… while Git Bash's $HOME is /c/Users/…, and the walk went past it.
    search_dir="$current_dir"
    if [[ "$search_dir" == *\\* || "$search_dir" == [A-Za-z]:* ]] && command -v cygpath >/dev/null 2>&1; then
        search_dir=$(cygpath -u "$search_dir" 2>/dev/null || printf '%s' "$search_dir")
    fi
    for i in {1..10}; do
        state_file="$search_dir/.planning/STATE.md"
        if [ -f "$state_file" ]; then
            # One awk instead of a dozen grep/sed/tr pipes (each a process start):
            # the first status / milestone / milestone_name inside the YAML
            # frontmatter blocks (--- … ---, as `sed -n '/^---$/,/^---$/p'`
            # selects them), quotes removed, and the first "Phase:" line anywhere.
            gsd_status=""; gsd_milestone=""; gsd_ms_name=""; phase_line=""
            eval "$(awk '
                function q(v) { gsub(/\047/, "\047\\\047\047", v); return "\047" v "\047" }
                function key(k,   v) {
                    if (seen[k] || index($0, k ":") != 1) return
                    seen[k] = 1; v = substr($0, length(k) + 2)
                    sub(/^[[:space:]]*/, "", v); gsub(/["\047]/, "", v); val[k] = v
                }
                {
                    fm = 0
                    if (inside) { fm = 1; if ($0 ~ /^---$/) inside = 0 }
                    else if ($0 ~ /^---$/) { inside = 1; fm = 1 }
                    if (fm) { key("status"); key("milestone"); key("milestone_name") }
                    if (phase == "" && $0 ~ /^Phase:/) phase = $0
                }
                END {
                    print "gsd_status=" q(val["status"]) "; gsd_milestone=" q(val["milestone"]) \
                          "; gsd_ms_name=" q(val["milestone_name"]) "; phase_line=" q(phase)
                }' "$state_file" 2>/dev/null)"
            # Phase line, two formats:
            #   "Phase: N of M (name)"  and  "Phase: 05 (name) — STATUS"
            gsd_phase=""
            re_of='^Phase:[[:space:]]*([0-9]+)[[:space:]]+of[[:space:]]+([0-9]+)([[:space:]]+\(([^)]+)\))?'
            re_num='^Phase:[[:space:]]*0*([0-9]+)[[:space:]]*\(([^)]+)\)'
            if [[ "$phase_line" =~ $re_of ]]; then
                gsd_phase="${BASH_REMATCH[4]} (${BASH_REMATCH[1]}/${BASH_REMATCH[2]})"
            elif [[ "$phase_line" =~ ^Phase:[[:space:]]*[0-9]+ ]]; then
                gsd_phase="$phase_line"
                [[ "$phase_line" =~ $re_num ]] && gsd_phase="${BASH_REMATCH[2]} (${W_PHASE}${BASH_REMATCH[1]})"
            fi

            gsd_parts=()
            ms_str=""
            [ -n "$gsd_milestone" ] && [ "$gsd_milestone" != "null" ] && ms_str="$gsd_milestone"
            [ -n "$gsd_ms_name" ] && [ "$gsd_ms_name" != "null" ] && [ "$gsd_ms_name" != "milestone" ] && ms_str="$ms_str $gsd_ms_name"
            read -r -a ms_words <<< "$ms_str"; ms_str="${ms_words[*]}"  # trim, squeeze spaces (was: xargs)
            [ -n "$ms_str" ] && gsd_parts+=("$ms_str")
            [ -n "$gsd_status" ] && [ "$gsd_status" != "null" ] && gsd_parts+=("$gsd_status")
            [ -n "$gsd_phase" ] && gsd_parts+=("$gsd_phase")

            if [ ${#gsd_parts[@]} -gt 0 ]; then
                gsd_joined=""
                for j in "${!gsd_parts[@]}"; do
                    if [ "$j" -eq 0 ]; then
                        gsd_joined="${gsd_parts[$j]}"
                    else
                        gsd_joined="$gsd_joined · ${gsd_parts[$j]}"
                    fi
                done
                gsd_part="\033[36m${gsd_joined}\033[0m"
            fi
            break
        fi
        parent=$(dirname "$search_dir")
        [ "$parent" = "$search_dir" ] || [ "$search_dir" = "$HOME" ] && break
        search_dir="$parent"
    done

    # GSD update available / stale hooks
    shared_cache="$HOME/.cache/gsd/gsd-update-check.json"
    legacy_cache="$CLAUDE_DIR/cache/gsd-update-check.json"
    if [ -f "$shared_cache" ]; then
        update_cache="$shared_cache"
    elif [ -f "$legacy_cache" ]; then
        update_cache="$legacy_cache"
    else
        update_cache=""
    fi
    if [ -n "$update_cache" ]; then
        update_avail=$(jq -r '.update_available // false' "$update_cache" 2>/dev/null)
        stale_hooks=$(jq -r '.stale_hooks // [] | length' "$update_cache" 2>/dev/null)
        if [ "$update_avail" = "true" ]; then
            gsd_update="\033[33m⬆ /gsd-update\033[0m"
        fi
        if [ "$stale_hooks" -gt 0 ] 2>/dev/null; then
            gsd_update="${gsd_update:+$gsd_update }\033[31m⚠ stale hooks\033[0m"
        fi
    fi

    # GSD current task (in-progress todo of this session)
    todos_dir="$CLAUDE_DIR/todos"
    if [ -n "$session_id" ] && [ -d "$todos_dir" ]; then
        latest_todo=$(ls -t "$todos_dir"/${session_id}-agent-*.json 2>/dev/null | head -1)
        if [ -n "$latest_todo" ]; then
            gsd_task=$(jq -r '[.[] | select(.status == "in_progress")] | .[0].activeForm // ""' "$latest_todo" 2>/dev/null)
        fi
    fi
fi

join_parts() {
    local result=""
    for part in "$@"; do
        [ -z "$part" ] && continue
        if [ -z "$result" ]; then
            result="$part"
        else
            result="$result | ${part}"
        fi
    done
    echo "$result"
}

# === Profile check: actual model and effort vs the configured ones ==========
# `.effort.level` and `.model.id` in the payload are what the session runs on.
# `effortLevel` and `model` in the settings say what it was meant to run on; a
# per-model override, a fallback or a stray `--model` can leave the two apart.
# Settings as Claude Code layers them: the project's local file, the project's
# shared file, then the user's. Effort: only a shortfall is shown. Model: any
# other family, red when it is a smaller one (haiku < sonnet < opus), yellow
# otherwise (fable, a family this script does not rank).
effort_mismatch="" model_mismatch=""
settings_file="$CLAUDE_DIR/settings.json"
if { [ "$STATUSLINE_SHOW_EFFORT_CHECK" = "1" ] || [ "$STATUSLINE_SHOW_MODEL_CHECK" = "1" ]; } \
        && [ -n "$model_id" ] && command -v python3 >/dev/null 2>&1; then
    eff_cache="$CLAUDE_DIR/.effort-check.json"
    eff_key="${model_id}|${effort}|${project_dir}"
    eff_age=999999
    # Settings changed since (`/effort` saved a level): the kept answer is old.
    [ -f "$eff_cache" ] && [ ! "$settings_file" -nt "$eff_cache" ] && eff_age=$(( NOW - $(mtime "$eff_cache" || echo 0) ))
    if [ "$eff_age" -lt 600 ] 2>/dev/null && [ "$(jq -r '.key // ""' "$eff_cache" 2>/dev/null)" = "$eff_key" ]; then
        profile=$(jq -r '[.want // "", .model // "", .lower // ""] | join("|")' "$eff_cache" 2>/dev/null)
    else
        profile=$(python3 - "$effort" "$model_id" "$project_dir/.claude/settings.local.json" \
                  "$project_dir/.claude/settings.json" "$settings_file" 2>/dev/null <<'PYEOF'
import json, re, sys
actual, model_id, files = sys.argv[1], sys.argv[2], sys.argv[3:]
def setting(key):
    for f in files:
        try:
            v = json.load(open(f, encoding="utf-8")).get(key)
        except Exception:
            continue
        if isinstance(v, str) and v:
            return v
    return None
scale = ["low", "medium", "high", "xhigh", "max"]
# A level saved for the model itself (`/effort` writes modelSettings.<model>) is what
# a newer model is meant to run at, not the general one: Opus 5.6 set to medium on
# purpose read as a shortfall against effortLevel high (22.12, Claude Code 2.1.354).
# The older models Claude Code holds to effortLevel: legacy_effort_models in
# subagent-statusline.sh, LEGACY_EFFORT_MODELS in the mod's rows.ts.
legacy = re.compile(r"claude-(3-.*|haiku-4-5|sonnet-4-[056]|sonnet-5|opus-4-[015678]|opus-5|(fable|mythos)-5(-1)?)")
def own_level(m):
    key = re.sub(r"-[0-9]{8}$", "", re.sub(r"\[1m\]$", "", m.lower()))
    if legacy.fullmatch(key):
        return None
    for f in files:
        try:
            v = json.load(open(f, encoding="utf-8"))["modelSettings"][key]["effortLevel"]
        except Exception:
            continue
        if isinstance(v, str) and v:
            return v
    return None
configured = own_level(model_id) or setting("effortLevel")
want = ""
# Only a SHORTFALL against the configured level is worth showing.
if configured and actual in scale and configured in scale and scale.index(actual) < scale.index(configured):
    want = configured
def family(m):
    found = re.search(r"haiku|sonnet|opus|fable", (m or "").lower())
    return found.group(0) if found else None
rank = {"haiku": 1, "sonnet": 2, "opus": 3}
meant = setting("model")
model, lower = "", ""
# opusplan and default name no single family: nothing to compare.
if meant and meant.lower() not in ("opusplan", "default"):
    m, a = family(meant), family(model_id)
    if m and a and m != a:
        model = m
        lower = "1" if m in rank and a in rank and rank[a] < rank[m] else ""
print("%s|%s|%s" % (want, model, lower))
PYEOF
)
        IFS='|' read -r c_want c_model c_lower <<< "$profile"
        jq -cn --arg k "$eff_key" --arg w "$c_want" --arg m "$c_model" --arg l "$c_lower" \
            '{key: $k, want: $w, model: $m, lower: $l}' > "$eff_cache" 2>/dev/null
    fi
    IFS='|' read -r effort_want model_want model_lower <<< "$profile"
    [ "$STATUSLINE_SHOW_EFFORT_CHECK" = "1" ] && [ -n "$effort_want" ] \
        && effort_mismatch="\033[31m(≠${effort_want})\033[0m"
    if [ "$STATUSLINE_SHOW_MODEL_CHECK" = "1" ] && [ -n "$model_want" ]; then
        if [ -n "$model_lower" ]; then model_mismatch="\033[31m(≠${model_want})\033[0m"
        else model_mismatch="\033[33m(≠${model_want})\033[0m"; fi
    fi
fi

# === Effort indicator (color by level) ======================================
case "$effort" in
    low|auto)  eff_color="\033[32m" ;;   # green   — cheap
    medium)    eff_color="\033[36m" ;;   # cyan    — normal
    high)      eff_color="\033[33m" ;;   # yellow  — deeper
    xhigh|max) eff_color="\033[35m" ;;   # magenta — expensive, stands out
    *)         eff_color="\033[0m"  ;;
esac
# No level in the payload (the first screen, a model without one): no block. It used
# to read "auto", as if a mode had been chosen.
effort_part=""
[ -n "$effort" ] && effort_part="${eff_color}⚡${effort}\033[0m"
[ "$thinking" = "true" ] && effort_part="${effort_part}\033[35m✦\033[0m"
[ -n "$effort_mismatch" ] && effort_part="${effort_part}${effort_mismatch}"

# === Prompt cache: what continuing this session will cost ===================
# Warm cache with a high hit ratio = continuing is cheap. Cold = the next request
# re-caches the whole context; that token count is the price of "continue vs restart".
cache_part=""
if [ "$STATUSLINE_SHOW_CACHE" = "1" ] && [ -n "$cache_hit" ]; then
    hit_int=$(awk -v h="$cache_hit" 'BEGIN{printf "%.0f", h*100}' 2>/dev/null)
    if [ -n "$hit_int" ]; then
        if [ "$cache_warm" = "true" ]; then
            [ "$hit_int" -ge "$STATUSLINE_CACHE_GOOD" ] 2>/dev/null && c_color="\033[32m" || c_color="\033[33m"
            cache_part="${c_color}${W_CACHE} ${hit_int}%\033[0m"
            # When the warm cache goes cold: step away past this and the next request
            # pays for the whole context again. A clock time, not a countdown — the line
            # is not redrawn while you are away, and a countdown would freeze.
            cache_expires=${cache_expires%%.*}
            if [ "$STATUSLINE_SHOW_CACHE_EXPIRY" = "1" ] && [ "$cache_expires" -gt "$NOW" ] 2>/dev/null; then
                mark_at=$cache_expires mark="→"
                # Idle compaction (Claude Code 2.1.290+): a conversation of 200K tokens or
                # more (CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS) left idle about 54 minutes is
                # compacted before its one-hour cache expires, so it never goes cold: the
                # mark says when it is compacted instead, six minutes before. Worked out from
                # that documented rule, hence the "~": the payload carries no such signal.
                # `"idleCompaction": false` in the settings turns it off, and the mark back;
                # so does auto-compact off, which idle compaction needs (Claude Code 2.1.302).
                compact_min=${CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS:-200000}
                [[ "$compact_min" =~ ^[0-9]+$ ]] || compact_min=200000
                [ "$compact_min" -lt 100000 ] && compact_min=100000   # Claude Code's floor
                if [ "$STATUSLINE_SHOW_IDLE_COMPACT" = "1" ] && [ "$cache_ttl" = "1h" ] && ! compact_off_env \
                        && [ "$context_tokens" -ge "$compact_min" ] 2>/dev/null \
                        && [ $((cache_expires - 360)) -gt "$NOW" ] 2>/dev/null; then
                    # Both keys unnamed anywhere mean on.
                    find_settings_files
                    idle_on=true
                    [ "${#settings_files[@]}" -gt 0 ] && idle_on=$(jq -sr \
                        'def named(k): [.[] | .[k]? | select(. != null)] | if length == 0 then true else .[0] end;
                         named("idleCompaction") != false and named("autoCompactEnabled") != false' \
                        "${settings_files[@]}" 2>/dev/null)
                    [ "$idle_on" != "false" ] && mark_at=$((cache_expires - 360)) mark="${W_COMPACT} ~"
                fi
                cold_at=$(date -d "@$mark_at" +%H:%M 2>/dev/null || date -r "$mark_at" +%H:%M 2>/dev/null)
                [ -n "$cold_at" ] && cache_part="${cache_part} \033[2m${mark}${cold_at}\033[0m"
            fi
        else
            cold_display=""
            if [ -n "$cache_cold_tokens" ] && [ "$cache_cold_tokens" -ge 1000 ] 2>/dev/null; then
                cold_display=" $((cache_cold_tokens / 1000))K"
            fi
            cache_part="\033[31m${W_CACHE} ${W_COLD}${cold_display}\033[0m"
        fi
        # Why the last miss happened, while it is recent: a tool list that changed (an MCP
        # server came or went), a system prompt that changed, an expired TTL.
        miss_at=${miss_at%%.*}
        if [ "$STATUSLINE_SHOW_MISS_CAUSE" = "1" ] && [ -n "$miss_causes" ] && [ -n "$miss_at" ] \
            && [ $((NOW - miss_at)) -le "$STATUSLINE_MISS_RECENT" ] 2>/dev/null; then
            read -r -a causes <<< "$miss_causes"
            case "${causes[0]}" in
                tools_changed)         miss="$W_TOOLS" ;;
                system_prompt_changed) miss="$W_SYSTEM" ;;
                ttl_expired_*)         miss="$W_TTL" ;;
                likely_server_side)    miss="$W_SERVER" ;;
                *)                     miss="${causes[0]%_changed}" ;;
            esac
            [ ${#causes[@]} -gt 1 ] && miss="${miss}+$(( ${#causes[@]} - 1 ))"
            cache_part="${cache_part} \033[33m✗${miss}\033[0m"
        fi
    fi
fi

# === Session name and pull request (from the payload) ======================
# Text that reaches printf %b below: a backslash in it would start an escape.
name_part=""
# A session named after its project (as `claude --name <project>` does) would say the
# same thing twice next to the project block: then the name is left out.
if [ "$STATUSLINE_SHOW_SESSION_NAME" = "1" ] && [ -n "$session_name" ] \
    && ! { [ "$STATUSLINE_SHOW_PROJECT" = "1" ] && [ "$session_name" = "$project" ]; }; then
    name="${session_name//\\/}"; name="${name//[[:cntrl:]]/}"
    if [ ${#name} -gt "$STATUSLINE_NAME_MAX" ] 2>/dev/null; then
        name="${name:0:$((STATUSLINE_NAME_MAX - 1))}…"
    fi
    name_part="\033[1m✎ ${name}\033[0m"
fi

pr_part=""
if [ "$STATUSLINE_SHOW_PR" = "1" ] && [ -n "$pr_number" ]; then
    if [ "$pr_kind" = "mr" ]; then pr_text="MR !${pr_number}"; else pr_text="PR #${pr_number}"; fi
    case "$pr_state" in
        approved)          pr_text="\033[32m${pr_text} ✓" ;;
        changes_requested) pr_text="\033[31m${pr_text} ✗" ;;
        pending)           pr_text="\033[33m${pr_text} …" ;;
        draft)             pr_text="\033[2m${pr_text} draft" ;;
        *)                 pr_text="\033[36m${pr_text}" ;;
    esac
    pr_url="${pr_url//\\/}"
    if [ "$STATUSLINE_LINKS" = "1" ] && [ -n "$pr_url" ]; then
        pr_part="\033]8;;${pr_url}\a${pr_text}\033[0m\033]8;;\a"
    else
        pr_part="${pr_text}\033[0m"
    fi
fi

# === Tasks module (optional, your own task tracker) =========================
# The cache file is read directly (starting an interpreter on every render is
# slow); the command runs only when the cache is missing, stale or for another cwd.
tasks_part=""
if [ "$STATUSLINE_SHOW_TASKS" = "1" ] && { [ -n "$STATUSLINE_TASKS_CMD" ] || [ -n "$STATUSLINE_TASKS_CACHE" ]; }; then
    tasks_json=""
    if [ -n "$STATUSLINE_TASKS_CACHE" ] && [ -f "$STATUSLINE_TASKS_CACHE" ]; then
        tasks_age=$(( NOW - $(mtime "$STATUSLINE_TASKS_CACHE" || echo 0) ))
        tasks_cwd=$(jq -r '._cwd // ""' "$STATUSLINE_TASKS_CACHE" 2>/dev/null)
        if [ "$tasks_age" -lt "$STATUSLINE_TASKS_TTL" ] 2>/dev/null && [ "$tasks_cwd" = "$PWD" ]; then
            tasks_json=$(cat "$STATUSLINE_TASKS_CACHE")
        fi
    fi
    [ -z "$tasks_json" ] && [ -n "$STATUSLINE_TASKS_CMD" ] && tasks_json=$(bash -c "$STATUSLINE_TASKS_CMD" 2>/dev/null)
    if [ -n "$tasks_json" ]; then
        # English keys; the alternative key names are accepted for compatibility.
        tasks_total=$(echo "$tasks_json" | jq -r '.total // .["всего"] // 0' 2>/dev/null)
        if [ "$tasks_total" -gt 0 ] 2>/dev/null; then
            tasks_first=$(echo "$tasks_json" | jq -r '.first // .["первая"] // ""')
            tasks_p=$(echo "$tasks_json" | jq -r '.priority // .P // 9')
            tasks_urgent=$(echo "$tasks_json" | jq -r '.urgent // .["срочных"] // 0')
            case "$tasks_p" in
                0) tasks_color="\033[31m" ;;
                1) tasks_color="\033[33m" ;;
                *) tasks_color="\033[36m" ;;
            esac
            tasks_part="${tasks_color}⚑ ${tasks_first}\033[0m"
            [ "$tasks_urgent" -gt 1 ] 2>/dev/null && tasks_part="${tasks_part} \033[2m+$((tasks_urgent - 1))\033[0m"
            tasks_part="${tasks_part} \033[2m/${tasks_total}\033[0m"
        fi
    fi
fi

# === Remote control (claude.ai / phone) =====================================
# The status-line JSON has no remote-control field (checked against the docs and
# the 2.1.278 schema). The session registry does: $CLAUDE_DIR/sessions/<pid>.json
# carries bridgeSessionId while the session is reachable via Remote Control
# (cleared on disconnect, refilled on reconnect — checked live on 2.1.278).
# Undocumented — if it ever disappears, the badge just goes quiet.
rc_part=""
if [ "$STATUSLINE_SHOW_RC" = "1" ] && [ -n "$session_id" ] && [ -d "$CLAUDE_DIR/sessions" ]; then
    rc_id=$(jq -r --arg s "$session_id" 'select(.sessionId == $s) | .bridgeSessionId // empty' \
        "$CLAUDE_DIR"/sessions/*.json 2>/dev/null | head -1)
    [ -n "$rc_id" ] && rc_part="\033[1;32m📡 RC\033[0m"
fi

# === Last turn (from the pace-band mod) =====================================
# The mod sees where a turn ends, which the payload does not say, and after each one
# writes a line of text ("last turn 43s · $+0.30 · ctx +1%", in the kit's language)
# to <tmp>/pace-band-turn-<session>.txt: the temporary directory of Claude Code's
# environment, which this script inherits. No mod, no file, no block. Read with a
# builtin; a backslash or a control character would reach printf %b below.
turn_part=""
if [ "$STATUSLINE_SHOW_TURN" = "1" ] && [[ "$session_id" =~ ^[A-Za-z0-9_-]+$ ]]; then
    turn_dir="${TMPDIR:-/tmp}"
    turn_file="${turn_dir%/}/pace-band-turn-${session_id}.txt"
    if [ -f "$turn_file" ]; then
        turn=""
        IFS= read -r turn < "$turn_file"
        turn="${turn//\\/}"; turn="${turn//[[:cntrl:]]/}"
        [ ${#turn} -gt 60 ] && turn="${turn:0:59}…"
        [ -n "$turn" ] && turn_part="\033[2m${turn}\033[0m"
    fi
fi

# === Fleet: what only the line sees, for the mod's /pace ====================
# /pace lists every session that spent the 5-hour window, from records the mod
# writes. The session's name and its prompt cache are in this payload, not the
# mod's: written to <tmp>/pace-band-line-<session>.json next to the mod's turn
# file, only when that file is there (no mod, nothing written), and only when it
# changed. Renamed into place, so the mod never reads half a file.
if [ "$STATUSLINE_SHARE_FLEET" = "1" ] && [[ "$session_id" =~ ^[A-Za-z0-9_-]+$ ]]; then
    fleet_dir="${TMPDIR:-/tmp}"; fleet_dir="${fleet_dir%/}"
    if [ -f "$fleet_dir/pace-band-turn-${session_id}.txt" ]; then
        fl_name="${session_name//\\/\\\\}"; fl_name="${fl_name//\"/\\\"}"; fl_name="${fl_name//[[:cntrl:]]/ }"
        fl_warm=false; [ "$cache_warm" = "true" ] && fl_warm=true
        fl_exp=0; [[ "$cache_expires" =~ ^[0-9]+$ ]] && fl_exp=$cache_expires
        fl_tok=0; [[ "$cache_cold_tokens" =~ ^[0-9]+$ ]] && fl_tok=$cache_cold_tokens
        printf -v fl_text '{"name":"%s","warm":%s,"expires_at":%s,"recache":%s}' "$fl_name" "$fl_warm" "$fl_exp" "$fl_tok"
        fl_file="$fleet_dir/pace-band-line-${session_id}.json"
        fl_old=""; [ -f "$fl_file" ] && IFS= read -r fl_old < "$fl_file"
        if [ "$fl_old" != "$fl_text" ]; then
            printf '%s\n' "$fl_text" > "$fl_file.$$" 2>/dev/null && mv -f "$fl_file.$$" "$fl_file" 2>/dev/null
        fi
    fi
fi

# === Build output (two lines) ===============================================
# Each block carries a drop rank: when a line is wider than the terminal, blocks go
# from the highest rank down until it fits. 0 = never dropped.
line1_parts=(); line1_ranks=()
line2_parts=(); line2_ranks=()
add1() { [ -n "$1" ] && line1_parts+=("$1") && line1_ranks+=("$2"); }
add2() { [ -n "$1" ] && line2_parts+=("$1") && line2_ranks+=("$2"); }

[ "$STATUSLINE_SHOW_MODEL" = "1" ] && [ -n "$model_name" ] && add1 "[${model_name}]${model_mismatch}" 5
add1 "$rc_part" 3
[ "$STATUSLINE_SHOW_EFFORT" = "1" ] && add1 "$effort_part" 4
# The word before the bar goes once the session time was not enough (rank 7).
ctx_at=-1; ctx_cut=-1; ctx_short="${bar} ${used_int}% (${context_display})"; ctx_long="${W_CTX} ${ctx_short}"
[ "$STATUSLINE_SHOW_CONTEXT" = "1" ] && ctx_at=${#line1_parts[@]} && add1 "$ctx_long" 0
add1 "$cache_part" 6
# In a terminal too narrow for the limits they first give up the word "used", then go.
limits_at=-1; limits_short="${limits_part/ $W_USED / }"
[ "$limits_short" != "$limits_part" ] && limits_at=${#line1_parts[@]}
add1 "$limits_part" 1
add1 "$limits_later" 8
[ "$STATUSLINE_SHOW_TIME" = "1" ] && [ -n "$session_time" ] && add1 "⏱ ${session_time}" 7

add2 "$gsd_update" 8
# The GSD block may be cut rather than dropped when the line is too narrow: fit
# needs its plain text and its colour, kept here with its place in line 2.
shrink2_at=-1; shrink2_text=""; shrink2_sgr=""
if [ -n "$gsd_task" ]; then
    shrink2_at=${#line2_parts[@]}; shrink2_text="$gsd_task"; shrink2_sgr="\033[1m"
    add2 "\033[1m${gsd_task}\033[0m" 6
elif [ -n "$gsd_part" ]; then
    shrink2_at=${#line2_parts[@]}; shrink2_text="$gsd_joined"; shrink2_sgr="\033[36m"
    add2 "$gsd_part" 6
fi
add2 "$tasks_part" 5
add2 "$name_part" 3
[ "$STATUSLINE_SHOW_PROJECT" = "1" ] && add2 "$project" 4
[ -n "$branch" ] && add2 "git:(${branch})" 1
add2 "$pr_part" 2
[ "$STATUSLINE_SHOW_WORKTREE" = "1" ] && [ -n "$git_worktree" ] && add2 "\033[35m⑂ ${git_worktree}\033[0m" 7
add2 "$turn_part" 9

# Columns a block takes on screen, into $cols: escape sequences removed, characters
# counted, the two double-width emoji counted twice. Needs a UTF-8 locale for ${#}.
# No command substitution: a subshell per block costs more than the whole count.
cols_of() {
    local s="$1" re_sgr='(.*)\\033\[[0-9;]*m(.*)' re_osc='(.*)\\033\]8;;[^\\]*\\a(.*)' narrow
    while [[ "$s" =~ $re_osc ]]; do s="${BASH_REMATCH[1]}${BASH_REMATCH[2]}"; done
    while [[ "$s" =~ $re_sgr ]]; do s="${BASH_REMATCH[1]}${BASH_REMATCH[2]}"; done
    # Literal removal, not a [^…] class: bash 3.2 matches a negated class byte by byte.
    narrow="${s//⚡/}"; narrow="${narrow//📡/}"
    cols=$(( ${#s} + ${#s} - ${#narrow} ))
}

# fit <line number>: drop blocks by rank until the line fits the width, then put
# back what fits again. A wide block dropped late can free room for a narrow one
# dropped before it: most important first (the reverse of the drop order), each
# dropped block returns to its place if it fits. Last, the GSD block of line 2,
# if still out, returns cut with "…" to the room left, when that is at least
# FIT_SHRINK_MIN columns.
FIT_SHRINK_MIN=16
fit() {
    local -a parts ranks widths keep dropped out
    local i j n total kept top drop room text
    if [ "$1" = "1" ]; then parts=("${line1_parts[@]}"); ranks=("${line1_ranks[@]}")
    else parts=("${line2_parts[@]}"); ranks=("${line2_ranks[@]}"); fi
    n=${#parts[@]}
    [ "$n" -eq 0 ] && return
    for ((i=0; i<n; i++)); do cols_of "${parts[$i]}"; widths[$i]=$cols; keep[$i]=1; done
    while :; do
        total=0; kept=0
        for ((i=0; i<n; i++)); do
            [ "${keep[$i]}" = 1 ] && total=$(( total + widths[i] )) && kept=$(( kept + 1 ))
        done
        total=$(( total + (kept - 1) * 3 ))   # " | " between blocks
        [ "$total" -le "$fit_width" ] && break
        top=0; drop=-1
        for ((i=0; i<n; i++)); do
            [ "${keep[$i]}" = 1 ] && [ "${ranks[$i]}" -gt "$top" ] && top=${ranks[$i]} && drop=$i
        done
        if [ "$1" = "1" ] && [ "$ctx_at" -ge 0 ] && [ "$top" -lt 7 ]; then
            parts[$ctx_at]="$ctx_short"
            cols_of "$ctx_short"; widths[$ctx_at]=$cols; ctx_cut=$ctx_at; ctx_at=-1
            continue
        fi
        [ "$kept" -le 1 ] && break
        [ "$drop" -lt 0 ] && break
        if [ "$1" = "1" ] && [ "$drop" -eq "$limits_at" ]; then
            parts[$drop]="$limits_short"; limits_at=-1
            cols_of "$limits_short"; widths[$drop]=$cols
            continue
        fi
        keep[$drop]=0; dropped+=("$drop")
    done
    if [ "$total" -le "$fit_width" ]; then
        for ((j=${#dropped[@]}-1; j>=0; j--)); do
            i=${dropped[$j]}
            if [ $(( total + 3 + widths[i] )) -le "$fit_width" ]; then
                keep[$i]=1; total=$(( total + 3 + widths[i] ))
            fi
        done
        # The word before the bar comes back too, if the blocks dropped left it room.
        if [ "$1" = "1" ] && [ "$ctx_cut" -ge 0 ]; then
            cols_of "$ctx_long"
            if [ $(( total + cols - widths[ctx_cut] )) -le "$fit_width" ]; then
                total=$(( total + cols - widths[ctx_cut] )); parts[$ctx_cut]="$ctx_long"
            fi
        fi
        i=$shrink2_at
        if [ "$1" = "2" ] && [ "$i" -ge 0 ] && [ "$i" -lt "$n" ] && [ "${keep[$i]}" = 0 ]; then
            # Less important blocks (higher rank) give up their room to it, highest
            # rank first, but only if that makes the room; otherwise they stay.
            room=$(( fit_width - total - 3 ))
            local -a yield=()
            local y r
            while [ "$room" -lt "$FIT_SHRINK_MIN" ]; do
                top=${ranks[$i]}; y=-1
                for ((j=0; j<n; j++)); do
                    [ "${keep[$j]}" = 1 ] && [ "${ranks[$j]}" -gt "$top" ] && top=${ranks[$j]} && y=$j
                done
                [ "$y" -lt 0 ] && break
                keep[$y]=0; yield+=("$y"); room=$(( room + widths[y] + 3 ))
            done
            if [ "$room" -ge "$FIT_SHRINK_MIN" ]; then
                text="$shrink2_text"
                if [ ${#text} -gt "$room" ]; then text="${text:0:$(( room - 1 ))}"; text="${text% }…"; fi
                parts[$i]="${shrink2_sgr}${text}\033[0m"; keep[$i]=1
            else
                for r in "${yield[@]}"; do keep[$r]=1; done
            fi
        fi
    fi
    for ((i=0; i<n; i++)); do [ "${keep[$i]}" = 1 ] && out+=("${parts[$i]}"); done
    if [ "$1" = "1" ]; then line1_parts=("${out[@]}"); else line2_parts=("${out[@]}"); fi
}

fit_width=""
if [ "$STATUSLINE_FIT" = "1" ] && [ "$STATUSLINE_WIDTH" -gt 0 ] 2>/dev/null; then
    fit_width=$(( STATUSLINE_WIDTH - STATUSLINE_WIDTH_RESERVE ))
    # ${#} counts bytes, not characters, outside a UTF-8 locale: try one, else don't fit.
    one="▰"
    if [ ${#one} -ne 1 ]; then
        for loc in C.UTF-8 en_US.UTF-8; do LC_ALL=$loc; one="▰"; [ ${#one} -eq 1 ] && break; done 2>/dev/null
        [ ${#one} -eq 1 ] || fit_width=""
    fi
fi
if [ -n "$fit_width" ]; then
    fit 1; fit 2
fi

line1=$(join_parts "${line1_parts[@]}")
line2=$(join_parts "${line2_parts[@]}")
[ -n "$line1" ] && printf '%b\n' "$line1"
[ -n "$line2" ] && printf '%b\n' "$line2"
exit 0
