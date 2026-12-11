#!/usr/bin/env bash
# Runs one job with Claude Code in headless mode.
# Model router ("hammasi"): 1) Claude API (ANTHROPIC_API_KEY)  2) free/cheap gateway (FREE_BASE_URL + FREE_API_KEY + FREE_MODEL).
# Usage: factory/run_agent.sh <prompt-file> [claude-model]
set -uo pipefail
PROMPT_FILE="$1"
MODEL="${2:-${CLAUDE_MODEL:-claude-sonnet-5-5}}"
PROMPT="$(cat "$(dirname "$0")/prompts/_common.md" "$PROMPT_FILE")"
LOG=/tmp/agent.log

run() {  # $1 = label
  echo "::group::agent ($1, model ${ANTHROPIC_MODEL:-$MODEL})"
  claude -p "$PROMPT" --model "${ANTHROPIC_MODEL:-$MODEL}" --dangerously-skip-permissions \
    --max-budget-usd "${MAX_BUDGET:-3}" --output-format text 2>&1 | tee "$LOG"
  local code=${PIPESTATUS[0]}
  echo "::endgroup::"
  return $code
}

limit_hit() { grep -qiE "credit balance|rate.?limit|overloaded|insufficient|quota|429|529|invalid x-api-key|authentication" "$LOG"; }

if [ -n "${ANTHROPIC_API_KEY:-}" ]; then
  if run "Claude API"; then exit 0; fi
  limit_hit || exit 1          # a real job error: don't burn the fallback
  echo "Claude API limit/credit problem -> trying the free gateway"
fi

if [ -n "${FREE_BASE_URL:-}" ] && [ -n "${FREE_API_KEY:-}" ]; then
  export ANTHROPIC_BASE_URL="$FREE_BASE_URL" ANTHROPIC_AUTH_TOKEN="$FREE_API_KEY" ANTHROPIC_MODEL="${FREE_MODEL:?set FREE_MODEL}"
  unset ANTHROPIC_API_KEY
  run "free gateway" && exit 0
fi

python3 factory/tools/tg.py howitclicks owner "⚠️ Zavod: '$(basename "$PROMPT_FILE" .md)' ishi bajarilmadi (AI limiti yoki xato). GitHub Actions logini tekshiring." || true
exit 1
