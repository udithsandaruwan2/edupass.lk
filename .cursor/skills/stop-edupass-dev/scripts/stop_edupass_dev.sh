#!/usr/bin/env bash
# Stop Nest API (:3002) + Vite FE (:5174) for edupass.lk / lanka-event-hub.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
if [[ ! -f "$REPO_ROOT/backend/package.json" ]]; then
  echo "Could not find lanka-event-hub repo root from $SCRIPT_DIR (got $REPO_ROOT)" >&2
  exit 1
fi

API_PORT="${API_PORT:-3002}"
FE_PORT="${FE_PORT:-5174}"
LOG_DIR="$REPO_ROOT/.cursor/skills/start-edupass-dev/logs"

echo "Stopping edupass.lk servers (API :$API_PORT FE :$FE_PORT) in $REPO_ROOT"

for f in api.pid fe.pid; do
  if [[ -f "$LOG_DIR/$f" ]]; then
    pid="$(cat "$LOG_DIR/$f" 2>/dev/null || true)"
    if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      pkill -P "$pid" 2>/dev/null || true
    fi
    rm -f "$LOG_DIR/$f"
  fi
done

fuser -k "${API_PORT}/tcp" "${FE_PORT}/tcp" 2>/dev/null || true
pkill -f "$REPO_ROOT/backend.*nest start --watch" 2>/dev/null || true
pkill -f "vite --port ${FE_PORT}" 2>/dev/null || true
sleep 1

if ss -ltn 2>/dev/null | rg -q ":(${API_PORT}|${FE_PORT})\\b"; then
  echo "Warning: something still listening:" >&2
  ss -ltnp 2>/dev/null | rg ":(${API_PORT}|${FE_PORT})\\b" || true
  exit 1
fi

echo "OK — edupass.lk API/FE stopped (Postgres left running)"
