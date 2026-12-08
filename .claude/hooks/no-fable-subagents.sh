#!/usr/bin/env bash
# PreToolUse guard: subagents may never run on a Fable model.
# Blocks:
#   - Agent calls with an explicit fable `model`
#   - Agent calls with subagent_type "fork" while the session itself runs on Fable
#     (forks always inherit the parent model and ignore `model`)
#   - Workflow scripts that pass a fable model to agent()
# Inherited-model spawns are covered by CLAUDE_CODE_SUBAGENT_MODEL in settings.json.
set -u
input="$(cat)"

deny() {
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$1"
  exit 0
}

tool="$(printf '%s' "$input" | jq -r '.tool_name // empty')"

case "$tool" in
  Agent|Task)
    model="$(printf '%s' "$input" | jq -r '.tool_input.model // empty' | tr '[:upper:]' '[:lower:]')"
    if printf '%s' "$model" | grep -q 'fable'; then
      deny "Project rule: subagents may not use Fable models. Use opus, sonnet or haiku."
    fi
    stype="$(printf '%s' "$input" | jq -r '.tool_input.subagent_type // empty')"
    if [ "$stype" = "fork" ]; then
      tp="$(printf '%s' "$input" | jq -r '.transcript_path // empty')"
      if [ -n "$tp" ] && [ -f "$tp" ]; then
        cur="$(tail -n 200 "$tp" | jq -r 'select(.type=="assistant") | .message.model // empty' 2>/dev/null | tail -n 1 | tr '[:upper:]' '[:lower:]')"
        if printf '%s' "$cur" | grep -q 'fable'; then
          deny "Project rule: subagents may not use Fable models. A fork inherits this session's Fable model; spawn a named agent type with an explicit non-Fable model instead."
        fi
      fi
    fi
    ;;
  Workflow)
    script="$(printf '%s' "$input" | jq -r '.tool_input.script // empty')"
    sp="$(printf '%s' "$input" | jq -r '.tool_input.scriptPath // empty')"
    [ -z "$script" ] && [ -n "$sp" ] && [ -f "$sp" ] && script="$(cat "$sp")"
    if printf '%s' "$script" | grep -qiE "model[\"']?[[:space:]]*:[[:space:]]*[\"'\`][^\"'\`]*fable"; then
      deny "Project rule: workflow agents may not use Fable models. Remove or replace the fable model override."
    fi
    ;;
esac
exit 0
