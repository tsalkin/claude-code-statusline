#!/bin/bash
# Golden-output tests: render the status line for each case and compare it byte
# for byte with tests/expected/<case>.txt.
#
#   tests/run.sh            run all cases, exit 1 on any mismatch
#   tests/run.sh --update   rewrite the expected files (review the diff before committing!)
#   tests/run.sh --only 'first|narrow' [--update]
#                           only the cases whose new_case name matches: seconds, for the
#                           red-green and the reverse step. Never the proof of a finished
#                           change: that is the whole set. No match is an error.
#
# STATUSLINE_SCRIPT=path overrides the script under test.
#
# Every case runs in a throw-away HOME with a fixed clock: no network, no user
# config.

HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="${STATUSLINE_SCRIPT:-$HERE/../statusline.sh}"
SUB_SCRIPT="${STATUSLINE_SUB_SCRIPT:-$HERE/../subagent-statusline.sh}"
FIX="$HERE/fixtures"
EXP="$HERE/expected"
UPDATE=0
ONLY="" ONLY_HITS=0 CASE_ON=1
while [ $# -gt 0 ]; do
    case "$1" in
        --update) UPDATE=1 ;;
        --only)   ONLY="${2:-}"; [ -n "$ONLY" ] || { echo "run.sh: --only needs a pattern" >&2; exit 2; }; shift ;;
        *)        echo "run.sh: unknown argument $1" >&2; exit 2 ;;
    esac
    shift
done

tmp_base="${TMPDIR:-/tmp}"
TMP=$(mktemp -d "${tmp_base%/}/statusline-test.XXXXXX")
trap 'rm -rf "$TMP"' EXIT

NOW=1790000000
pass=0; fail=0

# PATH inside the sandbox: the system directories plus wherever this machine keeps
# the tools the script needs (Git Bash: ~/.local/bin, /mingw64/bin; Homebrew; …).
# TEST_PATH overrides it.
SANDBOX_PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin
for tool in jq git python3; do
    tool_path=$(command -v "$tool" 2>/dev/null) || continue
    case ":$SANDBOX_PATH:" in *":${tool_path%/*}:"*) ;; *) SANDBOX_PATH="${tool_path%/*}:$SANDBOX_PATH" ;; esac
done

# Fakes in tests/fixtures/*bin/ must be committed executable (git mode 100755). Git Bash
# treats any "#!" file as executable and never records the bit, so a 644 fake passes on
# Windows and silently falls through to the REAL program on macOS and Linux. Checking the
# git mode catches it on the machine that made the commit.
if git -C "$HERE/.." rev-parse --git-dir >/dev/null 2>&1; then
    bad_modes=$(git -C "$HERE/.." ls-files -s -- 'tests/fixtures/*bin/*' | awk '$1 != "100755" {print $4}')
    if [ -z "$bad_modes" ]; then
        [ "$UPDATE" = "1" ] || echo "ok       fixture-modes"; pass=$((pass + 1))
    else
        for f in $bad_modes; do
            echo "FAIL     fixture-modes: $f is not committed executable — git update-index --chmod=+x $f"
        done
        fail=$((fail + 1))
    fi
fi

# new_case <name>: fresh sandbox; sets CASE_ROOT and WORK (the project directory)
new_case() {
    CASE_ON=1
    if [ -n "$ONLY" ]; then
        if [[ "$1" =~ $ONLY ]]; then ONLY_HITS=$((ONLY_HITS + 1)); else CASE_ON=0; fi
    fi
    CASE_ROOT="$TMP/$1"
    WORK="$CASE_ROOT/work/myproject"
    mkdir -p "$CASE_ROOT/home/.claude" "$WORK"
}
make_git()      { git -C "$WORK" init -q -b main >/dev/null 2>&1; }
make_gsd()      { mkdir -p "$WORK/.planning" && cp "$FIX/STATE.md" "$WORK/.planning/STATE.md"; }
make_gsd_upd()  { mkdir -p "$CASE_ROOT/home/.cache/gsd" && cp "$FIX/gsd-update-check.json" "$CASE_ROOT/home/.cache/gsd/"; }
make_settings() { cp "$FIX/settings.json" "$CASE_ROOT/home/.claude/settings.json"; }

# render <fixture> [VAR=value ...]  → prints the status line
# <fixture> is a name in tests/fixtures or an absolute path.
render() {
    [ "$CASE_ON" = 1 ] || return 0
    local fixture="$1" src; shift
    case "$fixture" in /*) src="$fixture" ;; *) src="$FIX/$fixture" ;; esac
    sed "s#__ROOT__#$CASE_ROOT#g" "$src" \
        | (cd "$WORK" && env -i \
            HOME="$CASE_ROOT/home" \
            PATH="${TEST_PATH:-$SANDBOX_PATH}" \
            TMPDIR="$CASE_ROOT" \
            LANG=en_US.UTF-8 \
            TZ=UTC \
            STATUSLINE_NOW="$NOW" \
            STATUSLINE_GSD_BRIDGE=0 \
            "$@" /bin/bash "${RENDER_SCRIPT:-$SCRIPT}")
}
render_sub() { RENDER_SCRIPT="$SUB_SCRIPT" render "$@"; }

# check <name> <actual output>
check() {
    [ "$CASE_ON" = 1 ] || return 0
    local name="$1" actual="$2" want="$EXP/$1.txt"
    if [ "$UPDATE" = "1" ]; then
        printf '%s\n' "$actual" > "$want"
        echo "updated  $name"
        return
    fi
    if printf '%s\n' "$actual" | cmp -s - "$want"; then
        echo "ok       $name"; pass=$((pass + 1))
    else
        echo "FAIL     $name"; fail=$((fail + 1))
        echo "  expected:"; sed 's/^/    /' "$want" 2>/dev/null | cat -v
        echo "  actual:";   printf '%s\n' "$actual" | sed 's/^/    /' | cat -v
    fi
}

# 1. Full payload, git, GSD state + update notice, tasks module, effort shortfall
new_case full; make_git; make_gsd; make_gsd_upd; make_settings
check full "$(render full.json STATUSLINE_TASKS_CMD="$FIX/bin/fake-tasks.sh")"

# 2. Minimal payload: no rate_limits, prompt_cache, effort; no git, no modules
new_case minimal
check minimal "$(render minimal.json)"

# 3. Full payload in a directory that is not a git repository
new_case no-git; make_gsd
check no-git "$(render full.json)"

# 4. Empty payload: every field missing
new_case empty-payload
check empty-payload "$(render empty.json)"

# 5. Full payload, git, but no GSD and no tasks module: no stray separators
new_case no-modules; make_git
check no-modules "$(render full.json)"

# 6. Cold cache, high context, low limits, tasks from a cache file (alternative keys)
new_case cold-cache; make_git
sed "s#__CWD__#$WORK#" "$FIX/tasks-cache-alt-keys.json" > "$CASE_ROOT/tasks-cache.json"
touch -t 203001010000 "$CASE_ROOT/tasks-cache.json" 2>/dev/null   # mtime after NOW → fresh
check cold-cache "$(render cold.json STATUSLINE_TASKS_CACHE="$CASE_ROOT/tasks-cache.json" STATUSLINE_TASKS_TTL=180)"

# 7. Blocks switched off: only what is left, joined cleanly
new_case blocks-off; make_git; make_gsd; make_settings
check blocks-off "$(render full.json STATUSLINE_SHOW_EFFORT=0 STATUSLINE_SHOW_CACHE=0 STATUSLINE_SHOW_LIMITS=0 \
    STATUSLINE_SHOW_GSD=0 STATUSLINE_SHOW_GIT=0 STATUSLINE_SHOW_TIME=0 \
    STATUSLINE_TASKS_CMD="$FIX/bin/fake-tasks.sh" STATUSLINE_SHOW_TASKS=0)"

# 8. Custom thresholds via a config file
new_case thresholds; make_git
mkdir -p "$CASE_ROOT/home/.config/claude-code-statusline"
printf 'STATUSLINE_CTX_WARN=30\nSTATUSLINE_CTX_CRIT=40\nSTATUSLINE_LIMIT_OK=90\nSTATUSLINE_BAR_LEN=10\n' \
    > "$CASE_ROOT/home/.config/claude-code-statusline/config.sh"
check thresholds "$(render full.json)"

# 9. GSD in-progress task (bold) takes the place of the GSD state
new_case gsd-task; make_git; make_gsd
mkdir -p "$CASE_ROOT/home/.claude/todos"
cp "$FIX/todo.json" "$CASE_ROOT/home/.claude/todos/0f3c9a2e-5b7d-4e1a-9c2f-7a8b6d5e4f31-agent-0f3c9a2e.json"
check gsd-task "$(render full.json)"

# 15. Session time counts from the transcript's birth, not from its last write:
# the file is born now, "now" is 1h 2m later, and it was just written to.
new_case session-time; make_git
transcript="$CASE_ROOT/home/.claude/projects/example/0f3c9a2e.jsonl"
mkdir -p "${transcript%/*}" && : > "$transcript"
if [[ "$OSTYPE" == "darwin"* ]]; then born=$(stat -f %B "$transcript"); else born=$(stat -c %W "$transcript"); fi
case "$born" in
    ''|0|-|*[!0-9]*) echo "skip     session-time (no birth time on this file system)" ;;
    *)  later=$((born + 3720))
        touch -d "@$later" "$transcript" 2>/dev/null \
            || touch -t "$(date -r "$later" +%Y%m%d%H%M.%S)" "$transcript"
        check session-time "$(render full.json STATUSLINE_NOW="$later" STATUSLINE_SHOW_LIMITS=0)"
        # Nothing in the first minute, then minutes (BL-41).
        check session-time-young "$(for s in 59 60; do render full.json STATUSLINE_NOW=$((born + s)) STATUSLINE_SHOW_LIMITS=0 | head -1; done)" ;;
esac

# 11-14. Remote-control badge from the session registry ($CLAUDE_DIR/sessions/*.json).
# The decoy record belongs to another session and is bridged: it must never light the badge.
SID=0f3c9a2e-5b7d-4e1a-9c2f-7a8b6d5e4f31   # session_id in full.json
make_sessions() {  # make_sessions <bridgeSessionId or empty or -> [claude dir]
    local sdir="${2:-$CASE_ROOT/home/.claude}/sessions"
    mkdir -p "$sdir"
    printf '{"pid":222,"sessionId":"aaaaaaaa-0000-4000-8000-00000000dead","bridgeSessionId":"bridge-decoy"}\n' \
        > "$sdir/222.json"
    [ "$1" = "-" ] && return
    if [ -n "$1" ]; then
        printf '{"pid":111,"sessionId":"%s","bridgeSessionId":"%s"}\n' "$SID" "$1"
    else
        printf '{"pid":111,"sessionId":"%s"}\n' "$SID"
    fi > "$sdir/111.json"
}

# 11. This session is bridged: "📡 RC" right after the model
new_case rc-on; make_git; make_sessions bridge-0001
check rc-on "$(render full.json)"

# 12. This session has a record but no bridgeSessionId: no badge
new_case rc-off; make_git; make_sessions ""
check rc-off "$(render full.json)"

# 13. No record for this session_id at all (only the decoy): no badge
new_case rc-no-record; make_git; make_sessions -
check rc-no-record "$(render full.json)"

# 14. CLAUDE_CONFIG_DIR points elsewhere: the registry is read from there
new_case rc-config-dir; make_git; make_sessions bridge-0002 "$CASE_ROOT/altclaude"
check rc-config-dir "$(render full.json CLAUDE_CONFIG_DIR="$CASE_ROOT/altclaude")"

# 16. No network and no stored login: the script never runs curl or security. Fakes
# first on PATH leave a mark if anything calls them.
new_case no-network
mkdir -p "$CASE_ROOT/bin"
for t in curl security; do
    printf '#!/bin/bash\ntouch "%s/%s-ran"\nexit 1\n' "$CASE_ROOT" "$t" > "$CASE_ROOT/bin/$t"
    chmod +x "$CASE_ROOT/bin/$t"
done
out=$(render minimal.json PATH="$CASE_ROOT/bin:$SANDBOX_PATH")
ran=$(cd "$CASE_ROOT" && ls -- *-ran 2>/dev/null | tr '\n' ' ')
check no-network "$out
ran: ${ran:-nothing}"

# 18. GSD context bridge lands in $TMPDIR, where the hook's os.tmpdir() looks
new_case gsd-bridge
render full.json STATUSLINE_GSD_BRIDGE=1 >/dev/null
check gsd-bridge "$(cat "$CASE_ROOT/claude-ctx-$SID.json" 2>&1)"

# 18a-18d. The context percent is how far toward auto-compaction (owner 1809 Б).
# 2.1.336 sends it so and the tokens in total_input_tokens: both as they come, and
# the bridge gets the same percent. 2.1.335 sent the share of the whole window: 50%
# of 200K with auto-compact on is 60% of the way; its total_input_tokens is not
# trusted (the tokens come from the share: 100K, not 900K). With auto-compact off,
# by the environment or the settings, the share of the whole window stays.
SID5=$(jq -r .session_id "$FIX/minimal.json")
new_case ctx-2-1-336
jq '.version = "2.1.336" | .context_window = {"used_percentage": 60, "remaining_percentage": 40,
    "context_window_size": 200000, "total_input_tokens": 100000}' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
check ctx-2-1-336 "$(render "$CASE_ROOT/payload.json" STATUSLINE_GSD_BRIDGE=1; cat "$CASE_ROOT/claude-ctx-$SID5.json" 2>&1)"

new_case ctx-2-1-335
jq '.version = "2.1.335" | .context_window = {"used_percentage": 50, "remaining_percentage": 50,
    "context_window_size": 200000, "total_input_tokens": 900000}' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
check ctx-2-1-335 "$(render "$CASE_ROOT/payload.json" STATUSLINE_GSD_BRIDGE=1; cat "$CASE_ROOT/claude-ctx-$SID5.json" 2>&1)"

new_case ctx-2-1-335-env-off
jq '.version = "2.1.335" | .context_window = {"used_percentage": 50, "remaining_percentage": 50,
    "context_window_size": 200000}' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
check ctx-2-1-335-env-off "$(render "$CASE_ROOT/payload.json" DISABLE_AUTO_COMPACT=1)"

new_case ctx-2-1-335-settings-off
jq '.version = "2.1.335" | .context_window = {"used_percentage": 50, "remaining_percentage": 50,
    "context_window_size": 200000}' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
echo '{"autoCompactEnabled": false}' > "$CASE_ROOT/home/.claude/settings.json"
check ctx-2-1-335-settings-off "$(render "$CASE_ROOT/payload.json")"

# 18e-18h. After the tokens, the point the percent counts to (owner 1822 Б): tokens /
# percent, to 10K. The owner's 1M session: 336K at 84% → 400K, not 1000K. From 20%
# on (19% shows the tokens only: the whole-number percent is too coarse), never at
# 100% (the tokens may be past the point).
ctx_point() {  # <case> <percent> <tokens>
    new_case "$1"
    jq --argjson p "$2" --argjson t "$3" '.version = "2.1.336" | .context_window = {"used_percentage": $p,
        "remaining_percentage": (100 - $p), "context_window_size": 1000000, "total_input_tokens": $t}' \
        "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
    check "$1" "$(render "$CASE_ROOT/payload.json")"
}
ctx_point ctx-point-1m 84 336000
ctx_point ctx-point-20 20 80000
ctx_point ctx-point-19 19 76000
ctx_point ctx-point-100 100 410000

# 18i-18l. The point kept across turns (owner 1939 В, R-Sl1 observation 5). One
# session, turn after turn in the same sandbox: the expected file holds the context
# part of every turn's line. The point is 393K; one reading at a time it read 400K,
# 400K, 390K, 390K; kept, it settles at 393K and holds still.
ctx_turns() {  # <case> <percent:tokens[:model]>...
    local name="$1" turn p t m out="" line; shift
    new_case "$name"
    for turn in "$@"; do
        IFS=: read -r p t m <<< "$turn"
        jq --argjson p "$p" --argjson t "$t" --arg m "${m:-claude-sonnet-5}" '.version = "2.1.336"
            | .model.id = $m | .context_window = {"used_percentage": $p, "remaining_percentage": (100 - $p),
            "context_window_size": 1000000, "total_input_tokens": $t}' \
            "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
        line=$(render "$CASE_ROOT/payload.json" | head -1 | grep -oE '[0-9]+% \([^)]*\)')
        out="${out}${out:+
}${line}"
    done
    check "$name" "$out"
}
ctx_turns ctx-point-settles 42:167000 43:170000 44:172000 45:175000 45:178500 46:180000 47:186000
# Auto-compact turned off mid-session: the reading falls outside the kept range, the
# point starts over (the whole window).
ctx_turns ctx-point-starts-over 42:167000 44:172000 45:175000 50:500000
# Another model: its point is its own, the kept range is dropped.
ctx_turns ctx-point-other-model 42:167000 44:172000 45:175000 45:175000:claude-opus-5-5
# At 100% the reading narrows nothing, but the kept point still shows.
ctx_turns ctx-point-kept-at-100 42:167000 44:172000 45:175000 100:410000

# 19. The walk up to .planning/ stops at $HOME: a STATE.md above it is not ours.
# Where cygpath exists (Git Bash) current_dir comes Windows-style, as Claude Code
# sends it there — the spelling that used to walk straight past $HOME.
new_case gsd-stop-at-home
WORK="$CASE_ROOT/home/work/myproject"; mkdir -p "$WORK" "$CASE_ROOT/.planning"
cp "$FIX/STATE.md" "$CASE_ROOT/.planning/STATE.md"
work_dir="$WORK"; command -v cygpath >/dev/null 2>&1 && work_dir=$(cygpath -w "$WORK")
jq --arg d "$work_dir" '.workspace.current_dir = $d | .workspace.project_dir = $d' \
    "$FIX/full.json" > "$CASE_ROOT/payload.json"
check gsd-stop-at-home "$(render "$CASE_ROOT/payload.json")"

# 20. Payload blocks: pace on H: (80% used, 40% of the window gone → ⇡40%), weekly
# countdown once W: is yellow, cache expiry as a clock time, the cause of a miss two
# minutes ago, a long Cyrillic session name cut by characters, an approved PR as a link.
new_case rich; make_git
check rich "$(render rich.json)"

# 21. Merge request, draft, links off; the same miss 35 minutes old is no longer shown
new_case pr-mr-draft; make_git
jq '.pr = {"number": 77, "url": "https://gitlab.com/g/p/-/merge_requests/77", "review_state": "draft", "kind": "mr"}
    | .prompt_cache.last_miss_at = 1789997900' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check pr-mr-draft "$(render "$CASE_ROOT/payload.json" STATUSLINE_LINKS=0)"

# 22. Cold cache with its miss cause; changes requested; no pace below the threshold
new_case cold-miss; make_git
jq '.prompt_cache.warm = false | .prompt_cache.expires_at = null
    | .prompt_cache.last_miss_cause = {"causes": ["ttl_expired_5m"]}
    | .pr.review_state = "changes_requested" | .rate_limits.five_hour.used_percentage = 42' \
    "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check cold-miss "$(render "$CASE_ROOT/payload.json")"

# 23. Narrow terminal: blocks drop by rank until each line fits COLUMNS
new_case fit-70; make_git; make_gsd
check fit-70 "$(render rich.json COLUMNS=70)"

# 24. Very narrow: the context bar (never dropped) and the branch (dropped last) remain
new_case fit-20; make_git; make_gsd
check fit-20 "$(render rich.json COLUMNS=20)"

# 25. New blocks switched off: the line is the old one
new_case new-blocks-off; make_git
check new-blocks-off "$(render rich.json STATUSLINE_SHOW_PACE=0 STATUSLINE_SHOW_CACHE_EXPIRY=0 \
    STATUSLINE_SHOW_MISS_CAUSE=0 STATUSLINE_SHOW_SESSION_NAME=0 STATUSLINE_SHOW_PR=0 COLUMNS=70 STATUSLINE_FIT=0)"

# 26. Subagent rows: one JSON line per agent, shell tasks left to Claude Code; a
# subagent below effortLevel (settings: xhigh) is red; no effort = inherited; a token
# budget as a number; growth sparkline from tokenSamples; the task text cut to width.
new_case subagents; make_settings
check subagents "$(render_sub subagents.json)"

# 27. Narrow panel: the task text shrinks, then goes; effort check off
new_case subagents-narrow
jq '.columns = 58' "$FIX/subagents.json" > "$CASE_ROOT/payload.json"
check subagents-narrow "$(render_sub "$CASE_ROOT/payload.json" STATUSLINE_SHOW_EFFORT_CHECK=0)"

# 28. No jq: no output at all, so Claude Code keeps its own rows
new_case subagents-no-jq
out=$(TEST_PATH=/nonexistent render_sub subagents.json; echo "exit=$?")
check subagents-no-jq "$out"

# 28a. The mod's facts (pace-band 0.17.0, Claude Code 2.1.326): the effort the last
# request carried replaces the one set (a1: high → medium; no saved level for its model,
# so no check) and
# gives an inherited agent its level (a6: inh → max). A fact that is not an object
# (a2) or names no effort (a3) changes nothing; nor does a file for another session.
new_case subagents-facts; make_settings
printf '%s\n' '{"a1":{"model":"claude-opus-5-5","effort":"medium"},"a2":"junk","a3":{"model":"claude-haiku-4-5"},"a6":{"model":"claude-opus-5-5[1m]","effort":"max"}}' \
    > "$CASE_ROOT/pace-band-agents-0f3c9a2e-5b7d-4e1a-9c2f-7a8b6d5e4f31.json"
printf '%s\n' '{"a7":{"model":"claude-sonnet-5-5","effort":"max"}}' > "$CASE_ROOT/pace-band-agents-other.json"
check subagents-facts "$(render_sub subagents.json)"

# 28b. A facts file that is not JSON: the rows as without one
new_case subagents-facts-broken; make_settings
printf 'not json\n' > "$CASE_ROOT/pace-band-agents-0f3c9a2e-5b7d-4e1a-9c2f-7a8b6d5e4f31.json"
check subagents-facts-broken "$(render_sub subagents.json)"

# 29-32. scripts/install.sh writes statusLine / subagentStatusLine into a sandbox
# settings.json. Paths and the backup time are normalised in the output.
# run_install <install.sh> [args...] → its output, "exit=N", then settings.json
run_install() {
    local installer="$1"; shift
    local out code
    out=$(cd "$WORK" && env -i HOME="$CASE_ROOT/home" PATH="$SANDBOX_PATH" LANG=en_US.UTF-8 \
        /bin/bash "$installer" "$@" 2>&1); code=$?
    { printf '%s\nexit=%s\n' "$out" "$code"; cat "$CASE_ROOT/home/.claude/settings.json" 2>/dev/null; } \
        | sed -e "s#$CASE_ROOT#<ROOT>#g" -e "s#$REPO#<REPO>#g" -e 's/bak-statusline-[0-9-]*/bak-statusline-<time>/'
}
REPO=$(cd "$HERE/.." && pwd)

# 29. Clone: an older command of ours is replaced; padding and other keys are kept
new_case install-clone
printf '{"effortLevel":"high","statusLine":{"type":"command","command":"bash ~/claude-code-statusline/statusline.sh","padding":2}}\n' \
    > "$CASE_ROOT/home/.claude/settings.json"
check install-clone "$(run_install "$REPO/scripts/install.sh" --subagents)"

# 30. Someone else's status line: refused, file untouched; --force would replace it
new_case install-foreign
printf '{"statusLine":{"type":"command","command":"npx -y ccstatusline@latest"}}\n' \
    > "$CASE_ROOT/home/.claude/settings.json"
check install-foreign "$(run_install "$REPO/scripts/install.sh")"

# 31. Uninstall removes ours only
new_case install-uninstall
printf '{"statusLine":{"type":"command","command":"bash \\"/x/claude-code-statusline/statusline.sh\\""},"subagentStatusLine":{"type":"command","command":"other-rows"}}\n' \
    > "$CASE_ROOT/home/.claude/settings.json"
check install-uninstall "$(run_install "$REPO/scripts/install.sh" --uninstall)"

# 32. Plugin layout: the commands go through a launcher in the data directory, which
# renders from the installed version
new_case install-plugin
proot="$CASE_ROOT/home/.claude/plugins"
pdir="$proot/cache/tsalkin/pace-statusline/0123456789ab"
mkdir -p "$pdir/scripts"
cp "$REPO/statusline.sh" "$REPO/subagent-statusline.sh" "$pdir/"
cp "$REPO/scripts/install.sh" "$REPO/scripts/launch.sh" "$pdir/scripts/"
printf '{"version":2,"plugins":{"pace-statusline@tsalkin":[{"scope":"user","installPath":"%s"}]}}\n' "$pdir" \
    > "$proot/installed_plugins.json"
out=$(run_install "$pdir/scripts/install.sh")
cmd=$(jq -r .statusLine.command "$CASE_ROOT/home/.claude/settings.json")
via_launcher=$(sed "s#__ROOT__#$CASE_ROOT#g" "$FIX/minimal.json" | (cd "$WORK" && env -i HOME="$CASE_ROOT/home" \
    PATH="$SANDBOX_PATH" LANG=en_US.UTF-8 TZ=UTC STATUSLINE_NOW="$NOW" STATUSLINE_GSD_BRIDGE=0 \
    /bin/bash -c "$cmd"))
if [ "$via_launcher" = "$(render minimal.json)" ]; then same="launcher renders the same line"; else same="launcher: $via_launcher"; fi
check install-plugin "$out
$same"

# 34. Plugin layout, run again: the launcher it wrote is recognised as ours, so the
# second run needs no --force (the launcher path names the plugin, not the repository)
check install-plugin-again "$(run_install "$pdir/scripts/install.sh" --dry-run)"

# 33. A session named after its project: the name is not repeated; with the project
# block off it is shown
new_case name-is-project; make_git
jq '.session_name = "myproject"' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check name-is-project "$(render "$CASE_ROOT/payload.json" STATUSLINE_SHOW_PR=0)
$(render "$CASE_ROOT/payload.json" STATUSLINE_SHOW_PR=0 STATUSLINE_SHOW_PROJECT=0 | tail -1)"

# 35-40. Language. auto (the default) follows Claude Code's `language` setting, read
# from settings.json as Claude Code lays it out (top-level keys two spaces in);
# STATUSLINE_LANG pins one. Names, branches and task text stay as they come.
lang_settings() { printf '%s\n' "$1" | jq '.' > "$CASE_ROOT/home/.claude/settings.json"; }
cold_miss_payload() {
    jq '.prompt_cache.warm = false | .prompt_cache.expires_at = null
        | .prompt_cache.last_miss_cause = {"causes": ["ttl_expired_5m"]}' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
}

# 35. auto, language "Russian": units, H:/W:, the cold cache and its cause in Russian
new_case lang-ru-auto; make_git; make_gsd; cold_miss_payload
lang_settings '{"effortLevel": "xhigh", "language": "Russian"}'
check lang-ru-auto "$(render rich.json)
$(render "$CASE_ROOT/payload.json")"

# 36. Pinned to ru with no settings at all
new_case lang-ru-pinned; make_git; make_gsd
check lang-ru-pinned "$(render full.json STATUSLINE_LANG=ru)"

# 37. Pinned to en over a Russian Claude Code
new_case lang-en-pinned; make_git
lang_settings '{"language": "ru"}'
check lang-en-pinned "$(render rich.json STATUSLINE_LANG=en)"

# 38. settings.json written by hand on one line: read through jq instead
new_case lang-one-line; make_git
printf '{"language":"ru-RU","effortLevel":"high"}\n' > "$CASE_ROOT/home/.claude/settings.json"
check lang-one-line "$(render rich.json)"

# 39. "language" only inside another plugin's options: neither Claude Code's nor the
# kit's, so English
new_case lang-nested-only; make_git
lang_settings '{"pluginConfigs": {"other-mod@market": {"options": {"language": "ru"}}}}'
check lang-nested-only "$(render rich.json)"

# 39b. The kit's language (the pace-band mod's option, installed) over an English Claude Code
new_case lang-kit-ru; make_git; make_gsd; cold_miss_payload
lang_settings '{"language": "English", "pluginConfigs": {"other-mod": {"options": {"language": "en"}}, "pace-band@tsalkin": {"options": {"language": "ru"}}}}'
check lang-kit-ru "$(render rich.json)
$(render "$CASE_ROOT/payload.json")"

# 39c. The kit's en (the mod loaded from a folder: key "pace-band") over a Russian Claude Code
new_case lang-kit-en; make_git
lang_settings '{"language": "Russian", "pluginConfigs": {"pace-band": {"options": {"language": "en"}}}}'
check lang-kit-en "$(render rich.json)"

# 39d. The kit on auto: Claude Code's language decides
new_case lang-kit-auto; make_git
lang_settings '{"language": "ru", "pluginConfigs": {"pace-band@inline": {"options": {"language": "auto"}}}}'
check lang-kit-auto "$(render rich.json)"

# 39e. STATUSLINE_LANG pins over the kit
new_case lang-pinned-over-kit; make_git
lang_settings '{"pluginConfigs": {"pace-band@tsalkin": {"options": {"language": "ru"}}}}'
check lang-pinned-over-kit "$(render rich.json STATUSLINE_LANG=en)"

# 39f. pluginConfigs of the wrong shape: the kit's language is unset, Claude Code's stands
new_case lang-kit-garbage; make_git
lang_settings '{"language": "Russian", "pluginConfigs": {"pace-band": {"options": 5}}, "x": {"language": 1}}'
check lang-kit-garbage "$(render rich.json)"

# 40. Subagent rows follow the same setting: units and the inherited effort in Russian
new_case lang-ru-subagents
lang_settings '{"effortLevel": "xhigh", "language": "Russian"}'
check lang-ru-subagents "$(render_sub subagents.json)"

# 40b. Subagent rows take the kit's language too, over Claude Code's
new_case lang-kit-subagents
lang_settings '{"effortLevel": "xhigh", "language": "English", "pluginConfigs": {"pace-band@tsalkin": {"options": {"language": "ru"}}}}'
check lang-kit-subagents "$(render_sub subagents.json)"

# 42-46. The last turn, written by the pace-band mod to <TMPDIR>/pace-band-turn-<session>.txt
# (TMPDIR is the case root): dim, at the end of line 2, the first block a narrow
# terminal drops.
turn_file() { printf '%b' "$2" > "$CASE_ROOT/pace-band-turn-$1.txt"; }

# 42. This session's file: the block at the end of line 2
new_case turn; make_git; turn_file "$SID" 'last turn 43s · $+0.30 · ctx +1%\n'
check turn "$(render full.json)"

# 43. Only another session's file: no block
new_case turn-other; make_git; turn_file aaaaaaaa-0000-4000-8000-00000000dead 'last turn 9s · $+0.01\n'
check turn-other "$(render full.json)"

# 44. A backslash or a control character in the file never reaches the terminal
new_case turn-escape; make_git; turn_file "$SID" 'ход 5с \x1b[31mred\x07 \\\\033[0m \x01 · $+0.02\n'
check turn-escape "$(render full.json)"

# 45. STATUSLINE_SHOW_TURN=0 hides it
new_case turn-off; make_git; turn_file "$SID" 'last turn 43s · $+0.30\n'
check turn-off "$(render full.json STATUSLINE_SHOW_TURN=0)"

# 46e-46i. The speed of the work going on, written by the pace-band mod to
# <TMPDIR>/pace-band-speed.txt, "<epoch s>|<fast|over>|<text>": after the week,
# yellow, red once today's budget is spent; only when written in the last 2 min.
speed_file() { printf '%b' "$1" > "$CASE_ROOT/pace-band-speed.txt"; }

# 46e. Fresh, faster than the week allows: yellow after the week
new_case speed; make_git; speed_file "$((NOW - 30))|fast|⚡1.4%/h 2× · 4h left today\n"
check speed "$(render full.json)"

# 46f. Today's budget spent: red
new_case speed-over; make_git; speed_file "$((NOW - 30))|over|⚡2.4%/h 3.5× · over today's budget\n"
check speed-over "$(render full.json)"

# 46g. Written more than 2 minutes ago: nothing
new_case speed-stale; make_git; speed_file "$((NOW - 300))|fast|⚡1.4%/h 2× · 4h left today\n"
check speed-stale "$(render full.json)"

# 46h. A backslash or a control character never reaches the terminal; a long text is cut
new_case speed-escape; make_git; speed_file "$((NOW - 30))|fast|⚡1,4 %/ч \x1b[31mred\x07 \\\\033[0m · ещё очень долго сегодня и завтра тоже\n"
check speed-escape "$(render full.json)"

# 46i. STATUSLINE_SHOW_SPEED=0 hides it
new_case speed-off; make_git; speed_file "$((NOW - 30))|fast|⚡1.4%/h 2× · 4h left today\n"
check speed-off "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46i2-46i7. One file for every session, so its words may be another session's
# language (BL-49, 24.12): a second line holds the figures,
# "<%/h>|<times the allowance>|<over|lasts|minutes left today|>", and the line says
# them in its own words. The first line stays for a line older than this one.
# 46i2-46i3. Written by a Russian session, read by an English line; and the reverse
new_case speed-lang-en; make_git
speed_file "$((NOW - 30))|fast|⚡1,4 %/ч ×2 · сегодня хватит на 4ч\n1.4|2|240\n"
check speed-lang-en "$(render full.json)"
new_case speed-lang-ru; make_git
speed_file "$((NOW - 30))|fast|⚡0.77%/h 3.5× · 1h 58m left today\n0.77|3.5|118\n"
check speed-lang-ru "$(render full.json STATUSLINE_LANG=ru)"

# 46i4. Every tail in both languages: spent, lasting, spans around the hour, none
new_case speed-lang-tails; make_git
check speed-lang-tails "$(for tail in over lasts 0 59 60 61 119 120 149 150 1439 ''; do
    speed_file "$((NOW - 30))|over|x\n12|14|$tail\n"
    for lang in en ru; do render full.json STATUSLINE_LANG=$lang | head -1; done
done)"

# 46i5. Figures that are not figures: the first line's text, as before
new_case speed-lang-bad; make_git
check speed-lang-bad "$(for nums in '1.4|2' '1.4|2|soon' '1,4|2|240' '1.4||240' '\x1b[31m|2|240' '1.4|2|240|9' ''; do
    speed_file "$((NOW - 30))|fast|⚡1.4%/h 2× · text\n$nums\n"
    render full.json | head -1
done)"

# 46i6. No figures without a first line that is fresh; the cleared file shows nothing
new_case speed-lang-stale; make_git
check speed-lang-stale "$(for first in "$((NOW - 300))|fast|x" ''; do
    speed_file "$first\n1.4|2|240\n"; render full.json | head -1
done)"

# 46j-46n. The week as the pace-band mod last read it across the fleet, in
# <TMPDIR>/pace-band-week.txt, "<epoch s>|<used %>|<resets at>" (owner 1534 А, 28.11:
# an idle session showed 45 used while the week stood at 49). full.json: 12, reset 1790400000.
week_file() { printf '%b' "$1" > "$CASE_ROOT/pace-band-week.txt"; }

# 46j. Same window, higher: the fleet's figure, W:84%
new_case week-fresh; make_git; week_file "$((NOW - 600))|16|1790400000\n"
check week-fresh "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46k. Same window, lower (the payload is the fresher): the payload's, W:88%
new_case week-lower; make_git; week_file "$((NOW - 600))|10|1790400000\n"
check week-lower "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46l. A later window (the payload is from before a reset): the file's, W:97%
new_case week-next; make_git; week_file "$((NOW - 600))|3|$((1790400000 + 604800))\n"
check week-next "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46m. The file's window is past: the payload's
new_case week-past; make_git; week_file "$((NOW - 9000))|60|$((NOW - 10))\n"
check week-past "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46n. Not three numbers: the payload's
new_case week-bad; make_git; week_file "$((NOW - 600))|9x|1790400000\n"
check week-bad "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46o-46p. After a reset key gave the week back (owner 1780 А, 03.12): a fourth
# field, the points it returned. full.json's 12 is then this idle session's answer
# from before the key.
# 46o. The payload 10 or more above the file's figure: the file's, W:98%
new_case week-key; make_git; week_file "$((NOW - 60))|2|1790400000|88\n"
check week-key "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46p. Less than 10 above: the higher, as before, W:88%
new_case week-key-near; make_git; week_file "$((NOW - 60))|5|1790400000|88\n"
check week-key-near "$(render full.json STATUSLINE_SHOW_SPEED=0)"

# 46. A terminal too narrow for all of line 2: the last turn goes first, the branch stays
new_case turn-narrow; make_git; turn_file "$SID" 'last turn 43s · $+0.30 · ctx +1%\n'
check turn-narrow "$(render full.json STATUSLINE_WIDTH=60)"

# 46b-46d. A GSD status too long for line 2 (yadro, 18.11: it and the last turn both
# went, though the turn fit once the status was out). Now a dropped block comes back
# when it fits, and the GSD block comes back cut with "…" to the room left.
make_gsd_long() {
    mkdir -p "$WORK/.planning"
    sed 's/^status: executing$/status: СЕССИЯ 17.11 — НА ПРОДЕ 83c26cb (боты, админка) и a612dac (портал); следующий — волна 1 M-307 (срок 18.11)/' \
        "$FIX/STATE.md" > "$WORK/.planning/STATE.md"
}

# 46b. Both stay: the turn whole, the status cut to the room left
new_case gsd-long-fit; make_git; make_gsd_long; turn_file "$SID" 'ход 48с · $+0.71\n'
check gsd-long-fit "$(render full.json STATUSLINE_WIDTH=100)"

# 46c. No room for a cut status beside the turn: the turn (rank 9) gives way to it (rank 6)
new_case gsd-long-yield; make_git; make_gsd_long; turn_file "$SID" 'ход 48с · $+0.71 · контекст +3% · агенты 94% токенов\n'
check gsd-long-yield "$(render full.json STATUSLINE_WIDTH=70)"

# 46d. A wide terminal: the whole status, no "…"
new_case gsd-long-wide; make_git; make_gsd_long; turn_file "$SID" 'ход 48с · $+0.71\n'
check gsd-long-wide "$(render full.json STATUSLINE_WIDTH=300)"

# 47-52. Idle compaction: a 1M-window session 30% full (300K tokens) on a one-hour
# cache is compacted about six minutes before the cache would go cold (14:43 → 14:37).
big='.context_window.context_window_size = 1000000'
new_case idle-compact; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact "$(render "$CASE_ROOT/payload.json")"

# 48. Russian
new_case idle-compact-ru; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact-ru "$(render "$CASE_ROOT/payload.json" STATUSLINE_LANG=ru)"

# 49. Turned off in the user's settings, though the project's names other keys: the cache mark
new_case idle-compact-off; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
echo '{"idleCompaction": false}' > "$CASE_ROOT/home/.claude/settings.json"
mkdir -p "$WORK/.claude" && echo '{"model": "opus"}' > "$WORK/.claude/settings.json"
check idle-compact-off "$(render "$CASE_ROOT/payload.json")"

# 50. Below the threshold Claude Code is told to use (CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS)
new_case idle-compact-min; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact-min "$(render "$CASE_ROOT/payload.json" CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS=400000)"

# 51. A five-minute cache: no idle compaction, the cache mark
new_case idle-compact-5m; make_git
jq "$big | .prompt_cache.ttl = \"5m\" | .prompt_cache.expires_at = 1790000200" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact-5m "$(render "$CASE_ROOT/payload.json")"

# 52. STATUSLINE_SHOW_IDLE_COMPACT=0: the cache mark
new_case idle-compact-hidden; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact-hidden "$(render "$CASE_ROOT/payload.json" STATUSLINE_SHOW_IDLE_COMPACT=0)"

# 53-57. Idle compaction needs auto-compact (Claude Code 2.1.302). Turned off in the
# user's settings: the cache mark
new_case idle-autocompact-off; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
echo '{"autoCompactEnabled": false}' > "$CASE_ROOT/home/.claude/settings.json"
check idle-autocompact-off "$(render "$CASE_ROOT/payload.json")"

# 54. Turned off only in the older global config, ~/.claude.json: the cache mark
new_case idle-autocompact-legacy; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
echo '{"autoCompactEnabled": false, "numStartups": 3}' > "$CASE_ROOT/home/.claude.json"
check idle-autocompact-legacy "$(render "$CASE_ROOT/payload.json")"

# 55. On in the settings beats off in the global config: the compaction mark
new_case idle-autocompact-settings-win; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
echo '{"autoCompactEnabled": false}' > "$CASE_ROOT/home/.claude.json"
echo '{"autoCompactEnabled": true}' > "$CASE_ROOT/home/.claude/settings.json"
check idle-autocompact-settings-win "$(render "$CASE_ROOT/payload.json")"

# 56. DISABLE_AUTO_COMPACT in the environment: the cache mark
new_case idle-autocompact-env; make_git
jq "$big" "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-autocompact-env "$(render "$CASE_ROOT/payload.json" DISABLE_AUTO_COMPACT=True)"

# 57. A threshold under Claude Code's floor of 100K counts as 100K: 90K tokens, the cache mark
new_case idle-compact-floor; make_git
jq '.context_window.context_window_size = 300000' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check idle-compact-floor "$(render "$CASE_ROOT/payload.json" CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS=50000)"

# 58-59. An account with no 5-hour limit (verified Ultra, since 30.10.2026): the payload
# carries only seven_day. The weekly window shows alone, with no 5-hour block; until
# 18.11 the line dropped both. Short of the week: its countdown and pace stay.
new_case week-only; make_git
jq 'del(.rate_limits.five_hour)' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check week-only "$(render "$CASE_ROOT/payload.json")"
new_case week-only-short; make_git
jq 'del(.rate_limits.five_hour) | .rate_limits.seven_day.used_percentage = 93' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check week-only-short "$(render "$CASE_ROOT/payload.json")"

# 59a-59g. The limits as used, named by a word (owner 3477 А). `left` is the view
# before it, byte for byte. A fraction rounds as in /pace, 29.5 → 30; the colour goes
# by what remains: 49.5 used is 50 left, yellow. A terminal too narrow for the whole
# block loses the word first (62), then the limits (50).
new_case limits-left; make_git
check limits-left "$(render full.json STATUSLINE_LIMITS=left)"
check limits-left-rich "$(render rich.json STATUSLINE_LIMITS=left)"
check limits-left-ru "$(render rich.json STATUSLINE_LIMITS=left STATUSLINE_LANG=ru)"
jq '.rate_limits.five_hour.used_percentage = 29.5 | .rate_limits.seven_day.used_percentage = 49.5' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
check limits-round "$(render "$CASE_ROOT/payload.json")"
check limits-narrow-word "$(render rich.json COLUMNS=62)"
check limits-narrow-gone "$(render rich.json COLUMNS=50)"
check limits-narrow-ru "$(render rich.json COLUMNS=62 STATUSLINE_LANG=ru)"

# 59h-59l. The first screen (BL-41): no level, no limits yet. The line says when the
# limits come, first of all blocks to go in a narrow terminal, and promises nothing to
# an API key. After a reply without limits (an API key) the phrase is gone. A model
# without a level that thinks keeps its mark. In a narrow terminal the word before
# the bar goes before the cache does, and comes back when the cache's going left room.
new_case first-screen; make_git
jq '.context_window = {"context_window_size": 200000}' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
check first-screen "$(render "$CASE_ROOT/payload.json")
$(render "$CASE_ROOT/payload.json" STATUSLINE_LANG=ru)
$(render "$CASE_ROOT/payload.json" COLUMNS=50)"
check first-screen-api-key "$(render "$CASE_ROOT/payload.json" ANTHROPIC_API_KEY=x)"
check first-screen-limits-off "$(render "$CASE_ROOT/payload.json" STATUSLINE_SHOW_LIMITS=0)"
jq '.thinking.enabled = true' "$FIX/minimal.json" > "$CASE_ROOT/payload.json"
check no-effort-thinking "$(render "$CASE_ROOT/payload.json")"
check ctx-narrow-word "$(for c in 120 114 112 75 40 27; do render rich.json COLUMNS=$c | head -1; done)"

# 41. Both word tables: every row has a key, an English and a Russian word, and the
# keys are unique. A word added in one language only goes red here.
words_bad=""
for script in "$SCRIPT" "$SUB_SCRIPT"; do
    table=$(awk "/<<'WORDS'\$/ {on = 1; next} /^WORDS\$/ {on = 0} on" "$script")
    [ -n "$table" ] || { words_bad="$words_bad ${script##*/}: no word table;"; continue; }
    rows=$(printf '%s\n' "$table" | awk -F'|' 'NF != 3 || $1 == "" || $2 == "" || $3 == ""')
    [ -n "$rows" ] && words_bad="$words_bad ${script##*/}: $rows;"
    dups=$(printf '%s\n' "$table" | cut -d'|' -f1 | sort | uniq -d)
    [ -n "$dups" ] && words_bad="$words_bad ${script##*/}: key twice: $dups;"
done
if [ -z "$words_bad" ]; then
    [ "$UPDATE" = "1" ] || echo "ok       word-tables"; pass=$((pass + 1))
else
    echo "FAIL     word-tables:$words_bad"; fail=$((fail + 1))
fi

# The speed's words are in two places since BL-49: the mod's (hooks/words.ts, the
# file's first line and what an older line shows) and this line's table. Same words.
if command -v python3 >/dev/null 2>&1; then
    if speed_words=$(python3 -I "$HERE/speed-words.py" "$SCRIPT" "$HERE/../experiments/statusline-band/hooks/words.ts" 2>&1); then
        [ "$UPDATE" = "1" ] || echo "ok       speed-words"; pass=$((pass + 1))
    else
        echo "FAIL     speed-words: $speed_words"; fail=$((fail + 1))
    fi
fi

# The texts people read, before a letter to the editors (tests/words-check.py):
# one thing one word by tests/words-dict.tsv, no word of the code on the screen,
# the Russian form after a count. A finding not listed as known goes red.
if words_out=$(python3 -I "$HERE/words-check.py" 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       words-check"; pass=$((pass + 1))
else
    echo "FAIL     words-check: $(printf '%s' "$words_out" | head -3)"; fail=$((fail + 1))
fi

# The owner's decisions cited in a text, beside the option's own words (scripts/cited-decisions.py).
if python3 -I "$HERE/../scripts/cited-decisions.py" --self-test >/dev/null 2>&1; then
    [ "$UPDATE" = "1" ] || echo "ok       cited-decisions"; pass=$((pass + 1))
else
    echo "FAIL     cited-decisions: self-test"; fail=$((fail + 1))
fi

# Times written by eye, later than the clock (scripts/future-time.py).
if python3 -I "$HERE/../scripts/future-time.py" --self-test >/dev/null 2>&1; then
    [ "$UPDATE" = "1" ] || echo "ok       future-time"; pass=$((pass + 1))
else
    echo "FAIL     future-time: self-test"; fail=$((fail + 1))
fi

# Profile check, main line: the model against `model` in the settings (the
# project's over the user's). A smaller family is red, another one yellow;
# opusplan names no family; the check can be switched off.
model_payload() { jq --arg id "$1" --arg name "$2" '.model.id = $id | .model.display_name = $name' "$FIX/rich.json" > "$CASE_ROOT/payload.json"; }
new_case model-lower; lang_settings '{"model": "opus[1m]", "effortLevel": "high"}'; model_payload claude-sonnet-5-5 "Sonnet 5.5"
check model-lower "$(render "$CASE_ROOT/payload.json" COLUMNS=200)
$(render "$CASE_ROOT/payload.json" COLUMNS=200 STATUSLINE_SHOW_MODEL_CHECK=0)"
new_case model-other; lang_settings '{"model": "opus"}'; model_payload claude-fable-5-1 "Fable 5.1"
check model-other "$(render "$CASE_ROOT/payload.json" COLUMNS=200)"
new_case model-project; lang_settings '{"model": "opus", "effortLevel": "xhigh"}'; model_payload claude-sonnet-5-5 "Sonnet 5.5"
mkdir -p "$WORK/.claude"; printf '{"model": "sonnet", "effortLevel": "high"}\n' > "$WORK/.claude/settings.json"
jq --arg d "$WORK" '.workspace.project_dir = $d | .workspace.current_dir = $d' "$CASE_ROOT/payload.json" > "$CASE_ROOT/p2.json"
check model-project "$(render "$CASE_ROOT/p2.json" COLUMNS=200)"
new_case model-opusplan; lang_settings '{"model": "opusplan"}'; model_payload claude-sonnet-5-5 "Sonnet 5.5"
check model-opusplan "$(render "$CASE_ROOT/payload.json" COLUMNS=200)"

# The effort is held to the level saved for the model, where there is one
# (Claude Code 2.1.354: /effort on Opus 5.6 writes modelSettings, effortLevel
# stays): the session at medium is right on 5.6, short on 5.5, and a level saved
# after the answer was kept is read at once.
new_case effort-own
own_effort() { jq --arg id "$1" '.model.id = $id | .effort.level = "medium"' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
    render "$CASE_ROOT/payload.json" COLUMNS=200 | head -1 | grep -o 'medium.*≠[a-z]*' | sed 's/.*≠/≠/' || true; }
lang_settings '{"model": "opus", "effortLevel": "high", "modelSettings": {"claude-opus-5-6": {"effortLevel": "medium"}}}'
own_a="$(own_effort 'claude-opus-5-6[1m]')"; own_b="$(own_effort claude-opus-5-5)"
sleep 1; lang_settings '{"model": "opus", "effortLevel": "high", "modelSettings": {"claude-opus-5-5": {"effortLevel": "medium"}}}'
own_c="$(own_effort claude-opus-5-5)"
if [ "$CASE_ON" = 0 ]; then :
elif [ "$own_a|$own_b|$own_c" = "|≠high|" ]; then
    [ "$UPDATE" = "1" ] || echo "ok       effort-own"; pass=$((pass + 1))
else
    echo "FAIL     effort-own: [$own_a|$own_b|$own_c], want [|≠high|]"; fail=$((fail + 1))
fi

# Profile check, subagent rows: each agent held to its definition. ispolnitel
# (opus, high) is no longer red against effortLevel xhigh, and red on sonnet;
# mekhanik (a file with no name:, so its file name) keeps its low; the project
# research (haiku) wins over the user's (opus), and an opus run of it is yellow;
# an agent with no definition is held to effortLevel as before.
new_case subagents-profile; make_settings
mkdir -p "$CASE_ROOT/home/.claude/agents" "$WORK/.claude/agents"
printf -- '---\nname: ispolnitel\ndescription: x\nmodel: opus\neffort: high\n---\nbody\n' > "$CASE_ROOT/home/.claude/agents/ispolnitel.md"
printf -- '---\ndescription: y\nmodel: "sonnet"\neffort: low\n---\n' > "$CASE_ROOT/home/.claude/agents/mekhanik.md"
printf -- '---\nname: research\nmodel: opus\n---\n' > "$CASE_ROOT/home/.claude/agents/research.md"
printf -- '---\nname: research\nmodel: haiku\n---\n' > "$WORK/.claude/agents/research.md"
jq '.tasks += [{"id": "a8", "type": "local_agent", "agentType": "ispolnitel", "status": "running",
     "description": "Build the fleet section", "startTime": 1789999900000, "model": "claude-sonnet-5-5",
     "effort": "high", "contextWindowSize": 200000, "tokenCount": 9000}]' "$FIX/subagents.json" > "$CASE_ROOT/payload.json"
check subagents-profile "$(render_sub "$CASE_ROOT/payload.json")
$(render_sub "$CASE_ROOT/payload.json" STATUSLINE_SHOW_MODEL_CHECK=0 STATUSLINE_SHOW_EFFORT_CHECK=0)"

# CLAUDE_CODE_SUBAGENT_EFFORT (Claude Code 2.1.316) is what an agent with no effort
# in its definition runs at, so it replaces effortLevel as that agent's measure: from
# the environment, else from `env` in the settings; spelled as Claude Code takes it;
# `inherit` or an unknown word leave effortLevel. The definition's effort still wins,
# and an agent below the new level stays red. Settings: xhigh. a2 runs low, a5 high.
new_case subagents-agent-default; make_settings
mkdir -p "$CASE_ROOT/home/.claude/agents"
printf -- '---\nname: mekhanik\neffort: high\n---\n' > "$CASE_ROOT/home/.claude/agents/mekhanik.md"
jq '.tasks |= map(select(.id == "a2" or .id == "a5"))' "$FIX/subagents.json" > "$CASE_ROOT/payload.json"
agent_rows() {
    render_sub "$CASE_ROOT/payload.json" "$@" | jq -r '.content | gsub("\u001b\\[[0-9;]*m"; "")' \
        | awk -F' · ' '{ printf "%s%s", (NR > 1 ? " | " : ""), $2 }'
}
out="plain: $(agent_rows)"
for v in medium max ' HIGH ' med inherit nonsense ''; do
    out="$out
env [$v]: $(agent_rows "CLAUDE_CODE_SUBAGENT_EFFORT=$v")"
done
jq '.env.CLAUDE_CODE_SUBAGENT_EFFORT = "high"' "$FIX/settings.json" > "$CASE_ROOT/home/.claude/settings.json"
out="$out
settings [high]: $(agent_rows)
settings [high], env [medium]: $(agent_rows CLAUDE_CODE_SUBAGENT_EFFORT=medium)"
jq '.env = "not an object"' "$FIX/settings.json" > "$CASE_ROOT/home/.claude/settings.json"
out="$out
settings env broken: $(agent_rows)"
check subagents-agent-default "$out"

# Claude Code 2.1.317: an agent with no effort of its own runs at the level saved for
# its model (`modelSettings`), else, on an older model, at the top-level effortLevel,
# else at the default of its model, which the rows do not know: no check. The
# definition and CLAUDE_CODE_SUBAGENT_EFFORT still come first.
new_case subagents-model-level
mkdir -p "$CASE_ROOT/home/.claude/agents"
printf -- '---\nname: ispolnitel\neffort: high\n---\n' > "$CASE_ROOT/home/.claude/agents/ispolnitel.md"
jq '.effortLevel = "high" | .modelSettings = {"claude-sonnet-5-5": {"effortLevel": "high"},
      "Claude-Opus-5-5[1m]": {"effortLevel": "xhigh"}, "claude-haiku-5-5": {"effortLevel": "turbo"},
      "claude-fable-5-1": "not an object"}' "$FIX/settings.json" > "$CASE_ROOT/home/.claude/settings.json"
row() { printf '{"id":"m","type":"local_agent","status":"running","name":"%s","model":"%s","effort":"%s","contextWindowSize":200000,"tokenCount":1000}' "$1" "$2" "$3"; }
printf '{"columns":200,"tasks":[%s,%s,%s,%s,%s,%s,%s,%s]}' \
    "$(row general-purpose claude-sonnet-5-5 medium)" \
    "$(row general-purpose claude-sonnet-5-5-20261001 high)" \
    "$(row general-purpose 'claude-opus-5-5[1m]' high)" \
    "$(row general-purpose claude-haiku-5-5 low)" \
    "$(row general-purpose claude-fable-5-1 medium)" \
    "$(row general-purpose claude-opus-4-8 medium)" \
    "$(row general-purpose claude-mystery-9 low)" \
    "$(row ispolnitel claude-sonnet-5-5 medium)" > "$CASE_ROOT/payload.json"
model_rows() {
    render_sub "$CASE_ROOT/payload.json" "$@" | jq -r '.content | gsub("\u001b\\[[0-9;]*m"; "")' \
        | awk -F' · ' '{ printf "%s%s", (NR > 1 ? " | " : ""), $2 }'
}
out="saved: $(model_rows)
env [low]: $(model_rows CLAUDE_CODE_SUBAGENT_EFFORT=low)"
jq '.modelSettings = "broken"' "$CASE_ROOT/home/.claude/settings.json" > "$CASE_ROOT/s.json" \
    && mv "$CASE_ROOT/s.json" "$CASE_ROOT/home/.claude/settings.json"
out="$out
broken: $(model_rows)"
check subagents-model-level "$out"

# The mod draws the same rows where subagentStatusLine does not run (pace-band
# 0.18.0, hooks/rows.ts), held to this script by hooks/rows.parity.ts. A change
# here that leaves that file behind fails: regenerate with tests/gen-rows-parity.py.
if command -v python3 >/dev/null 2>&1; then
    parity_out="$TMP/rows.parity.ts"
    if python3 -I "$REPO/tests/gen-rows-parity.py" "$parity_out" >/dev/null 2>&1 \
        && cmp -s "$parity_out" "$REPO/experiments/statusline-band/hooks/rows.parity.ts"; then
        [ "$UPDATE" = "1" ] || echo "ok       rows-parity"; pass=$((pass + 1))
    else
        echo "FAIL     rows-parity: hooks/rows.parity.ts is not what subagent-statusline.sh draws — python3 tests/gen-rows-parity.py"
        fail=$((fail + 1))
    fi
fi

# /pace line (hooks/legend.ts) must read every line expected here: its test runs on
# hooks/legend.parity.ts. Left behind: regenerate with tests/gen-legend-parity.py.
if [ "$UPDATE" = "0" ] && command -v python3 >/dev/null 2>&1; then
    parity_out="$TMP/legend.parity.ts"
    if python3 -I "$REPO/tests/gen-legend-parity.py" "$parity_out" >/dev/null 2>&1 \
        && cmp -s "$parity_out" "$REPO/experiments/statusline-band/hooks/legend.parity.ts"; then
        echo "ok       legend-parity"; pass=$((pass + 1))
    else
        echo "FAIL     legend-parity: hooks/legend.parity.ts is not the lines of tests/expected — python3 tests/gen-legend-parity.py"
        fail=$((fail + 1))
    fi
fi

# Fleet: with the mod's turn file there, the line writes this session's name and
# prompt cache for /pace, as JSON that stays valid with a quote, a backslash and a
# tab in the name; no turn file, or STATUSLINE_SHARE_FLEET=0: nothing written.
SID_RICH=3c3c3c3c-2222-4333-8444-555555555555   # session_id in rich.json
new_case fleet-line; turn_file "$SID_RICH" 'last turn 5s\n'
jq '.session_name = "Fix \"login\" \\ path\ttab"' "$FIX/rich.json" > "$CASE_ROOT/payload.json"
render "$CASE_ROOT/payload.json" >/dev/null
fl="$CASE_ROOT/pace-band-line-$SID_RICH.json"
out="$(cat "$fl" 2>&1)
$(jq -c . "$fl" 2>&1)"
new_case fleet-line-cold; turn_file "$SID_RICH" 'last turn 5s\n'; cold_miss_payload
render "$CASE_ROOT/payload.json" >/dev/null
out="$out
$(cat "$CASE_ROOT/pace-band-line-$SID_RICH.json" 2>&1)"
new_case fleet-line-none
render rich.json >/dev/null
out="$out
no mod: $(ls "$CASE_ROOT" | grep -c pace-band-line)"
new_case fleet-line-off; turn_file "$SID_RICH" 'last turn 5s\n'
render rich.json STATUSLINE_SHARE_FLEET=0 >/dev/null
out="$out
switched off: $(ls "$CASE_ROOT" | grep -c pace-band-line)"
check fleet-line "$out"

# Code Mode: Claude Code turns it off for the whole session when a loaded mod
# hooks any of these events (the list in 2.1.323 and 2.1.325's code). The
# companion mod must hook none of them, so Code Mode works for those who want it.
MOD_DIR="${STATUSLINE_MOD_DIR:-$HERE/../experiments/statusline-band/hooks}"
CODE_MODE_OFF='tool\.call|tool\.check|classic\.(PreToolUse|PermissionRequest|PermissionDenied|PostToolUse|PostToolUseFailure|TaskCreated|TaskCompleted|Elicitation|ElicitationResult|WorktreeCreate)|agent\.offer|agent\.spawn|session\.send'
hooked=$(cat "$MOD_DIR"/*.ts "$MOD_DIR"/*.tsx 2>/dev/null | grep -v '\.test\.' \
    | grep -oE "on\(['\"]($CODE_MODE_OFF)['\"]" | sort -u)
check mod-code-mode "mod files: $(ls "$MOD_DIR"/register.tsx 2>/dev/null | wc -l | tr -d ' ')
hooks that turn Code Mode off: ${hooked:-none}"

# The engine still runs what the kit plugs into (statusLine, subagentStatusLine, or
# the mod's AgentRow). The cases above run the scripts directly and stay green when
# Claude Code stops calling them: 2.1.323 and 2.1.325 ran no subagentStatusLine, and
# two version checks missed it (DEVLOG 18.11). Only where Claude Code is installed.
if [ -d "$HOME/.local/share/claude/versions" ] && command -v strings >/dev/null 2>&1; then
    if engine_out=$("$REPO/scripts/check-engine.sh" "${STATUSLINE_ENGINE:-}" 2>&1); then
        [ "$UPDATE" = "1" ] || echo "ok       engine ($(printf '%s' "$engine_out" | head -1 | sed 's|.*/||'))"; pass=$((pass + 1))
    else
        echo "FAIL     engine: $(printf '%s' "$engine_out" | grep FAIL | head -1)"
        fail=$((fail + 1))
    fi
fi

# The installed versions: numbers only, by number (22.12: the folder `bundles`,
# new in 2.1.352, came first and the gate took it for the oldest version).
vh=$(mktemp -d)
mkdir -p "$vh/.local/share/claude/versions/bundles"
touch "$vh/.local/share/claude/versions/2.1.100" "$vh/.local/share/claude/versions/2.1.99" "$vh/.local/share/claude/versions/2.1.100.tmp"
vlist=$(HOME=$vh "$REPO/scripts/cc-versions.sh" | tr '\n' ' ')
rm -rf "$vh"
if [ "$vlist" = "2.1.99 2.1.100 " ] && ! grep -lE 'ls [^|]*\$versions' "$REPO"/scripts/*.sh >/dev/null; then
    [ "$UPDATE" = "1" ] || echo "ok       cc-versions"; pass=$((pass + 1))
else
    echo "FAIL     cc-versions: '$vlist', or a script lists the versions folder itself"; fail=$((fail + 1))
fi

# Every script with a shebang is executable as committed. scripts/fleet-versions.sh
# went in as 100644 on 25.11 and failed «permission denied» when run by its path on
# 10.12 (the second time the execute bit bit this kit: CANI 28.09). The index mode,
# not the working copy's: a clone gets what git holds.
noexec=""
for f in "$REPO"/scripts/*; do
    [ -f "$f" ] && [ "$(head -c 2 "$f")" = '#!' ] || continue
    rel=${f#"$REPO"/}
    mode=$(git -C "$REPO" ls-files -s -- "$rel" 2>/dev/null | cut -d' ' -f1)
    if [ -n "$mode" ]; then [ "$mode" = 100755 ] || noexec="$noexec $rel"
    else [ -x "$f" ] || noexec="$noexec $rel"; fi
done
if [ -z "$noexec" ]; then
    [ "$UPDATE" = "1" ] || echo "ok       scripts-executable"; pass=$((pass + 1))
else
    echo "FAIL     scripts-executable: not executable in git:$noexec"
    fail=$((fail + 1))
fi

# The spend archive (BL-26, «2864 Б»): one row per priced response, a growing one kept at its
# largest, agents included, no message text, a second run adds nothing.
if out=$(python3 -I "$REPO/scripts/spend-archive.py" --self-test 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       spend-archive"; pass=$((pass + 1))
else
    echo "FAIL     spend-archive: $out"
    fail=$((fail + 1))
fi

# Edits to several files are all or nothing (CANI 17.12): a missing anchor in the second file
# leaves the first one untouched.
if out=$(python3 -I "$REPO/scripts/sub-all.py" --self-test 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       sub-all"; pass=$((pass + 1))
else
    echo "FAIL     sub-all: $out"
    fail=$((fail + 1))
fi

# The backlog carries into the dashboard's slice: every row parses, every open row has
# an urgency P0–P3 (hub letter «2516 А», 11.12). A bad row is red here, not a ⚠ on the page.
if out=$(python3 "$REPO/scripts/backlog-slice.py" --check 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       backlog-rows"; pass=$((pass + 1))
else
    echo "FAIL     backlog-rows: $out"
    fail=$((fail + 1))
fi

# The research digest carries into the slice's field `research` (hub letter 17.12, «2574 Б»):
# every record fits the contract and every docs/research/*.md is named, or the page loses it.
if out=$(python3 -I "$REPO/scripts/research-slice.py" 2>&1) && out=$(python3 -I "$REPO/scripts/research-slice.py" --self-test 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       research-rows"; pass=$((pass + 1))
else
    echo "FAIL     research-rows: $out"
    fail=$((fail + 1))
fi

# Weights of the weekly limit for the hub's subscription-usage.py (hub letter 17.12): three real
# responses give their worked points, and one price for all gives other numbers.
if out=$(python3 -I "$REPO/scripts/limit-weights.py" --self-test 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       limit-weights"; pass=$((pass + 1))
else
    echo "FAIL     limit-weights: $out"
    fail=$((fail + 1))
fi

# A model the price table does not know stops the study's data step (22.12: 5.6 came out, its responses
# would have left the weekly sums unseen); a priced one goes in.
prep_run() {
    local cfg="$TMP/prep-$1"
    mkdir -p "$cfg/pace-band/spend"
    printf '{"ts":"2026-12-10T10:00:00.000Z","session":"s","model":"%s","input_tokens":1000000,"output_tokens":0,"cache_read_input_tokens":0,"cache_creation_input_tokens":0}\n' "$1" > "$cfg/pace-band/spend/a.jsonl"
    CLAUDE_CONFIG_DIR="$cfg" python3 -I "$REPO/docs/research/sl-i1/prep.py" "$cfg/out" 2>&1
}
if out=$(prep_run claude-opus-9-9) || [ -e "$TMP/prep-claude-opus-9-9/out/data.json" ] || [[ "$out" != *"no price for"* ]]; then
    echo "FAIL     prep-unknown-model: $out"
    fail=$((fail + 1))
elif ! out=$(prep_run claude-opus-5-6) || [[ "$out" != *"'claude-opus-5-6': 4.0"* ]]; then
    echo "FAIL     prep-unknown-model (5.6 priced): $out"
    fail=$((fail + 1))
else
    [ "$UPDATE" = "1" ] || echo "ok       prep-unknown-model"; pass=$((pass + 1))
fi

# One Bash call writing two files from inline code goes through sub-all.py (CANI 17.12, second case):
# the project's PreToolUse guard denies it, one file or sub-all passes.
if out=$(python3 -I "$REPO/scripts/multi-write-guard.py" --self-test 2>&1); then
    [ "$UPDATE" = "1" ] || echo "ok       multi-write-guard"; pass=$((pass + 1))
else
    echo "FAIL     multi-write-guard: $out"
    fail=$((fail + 1))
fi

# 10. jq missing: one explanatory line, exit 0
new_case no-jq
out=$(for os in darwin25 msys linux-gnu; do TEST_PATH=/nonexistent render full.json OSTYPE=$os; echo "exit=$?"; done)
check no-jq "$out"

[ -n "$ONLY" ] && [ "$ONLY_HITS" = 0 ] && { echo "run.sh: no case matches $ONLY" >&2; exit 2; }
total=$((pass + fail))
[ "$UPDATE" = "1" ] && exit 0
echo "---"
echo "$pass/$total passed"
[ "$fail" -eq 0 ]
