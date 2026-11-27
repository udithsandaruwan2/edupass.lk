#!/usr/bin/env bash
# Start Nest API (:3002) + Vite FE (:5174) for edupass.lk / lanka-event-hub.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# .../scripts → skill → skills → .cursor → repo
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
if [[ ! -f "$REPO_ROOT/backend/package.json" ]]; then
  echo "Could not find lanka-event-hub repo root from $SCRIPT_DIR (got $REPO_ROOT)" >&2
  exit 1
fi

API_PORT="${API_PORT:-3002}"
FE_PORT="${FE_PORT:-5174}"
DATABASE_URL="${DATABASE_URL:-postgresql://edupass:edupass@localhost:5436/edupass_dev?schema=public}"
VITE_API_URL="${VITE_API_URL:-http://localhost:${API_PORT}/api}"
LOG_DIR="$REPO_ROOT/.cursor/skills/start-edupass-dev/logs"

echo "Using repo: $REPO_ROOT"
echo "API :$API_PORT  FE :$FE_PORT  DB → 5436 (override via DATABASE_URL)"

fuser -k "${API_PORT}/tcp" "${FE_PORT}/tcp" 2>/dev/null || true
pkill -f "$REPO_ROOT/backend.*nest start --watch" 2>/dev/null || true
pkill -f "vite --port ${FE_PORT}" 2>/dev/null || true
sleep 1

mkdir -p "$LOG_DIR"
API_LOG="$LOG_DIR/api.log"
FE_LOG="$LOG_DIR/fe.log"

(
  cd "$REPO_ROOT/backend"
  DATABASE_URL="$DATABASE_URL" PORT="$API_PORT" npm run start:dev
) >"$API_LOG" 2>&1 &
API_PID=$!
echo "$API_PID" >"$LOG_DIR/api.pid"

(
  cd "$REPO_ROOT/frontend"
  VITE_API_URL="$VITE_API_URL" VITE_USE_MOCKS=false npm run dev -- --port "$FE_PORT" --host
) >"$FE_LOG" 2>&1 &
FE_PID=$!
echo "$FE_PID" >"$LOG_DIR/fe.pid"

echo "Waiting for API…"
for _ in $(seq 1 60); do
  if curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! curl -sf "http://127.0.0.1:${API_PORT}/api/health"; then
  echo
  echo "API failed to become healthy. Tail: $API_LOG" >&2
  tail -40 "$API_LOG" >&2 || true
  exit 1
fi
echo

echo "Waiting for FE…"
for _ in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:${FE_PORT}/" || true)
  if [[ "$code" == "200" || "$code" == "304" ]]; then
    break
  fi
  sleep 1
done
code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:${FE_PORT}/" || true)
if [[ "$code" != "200" && "$code" != "304" ]]; then
  echo "FE not reachable (HTTP $code). Tail: $FE_LOG" >&2
  tail -40 "$FE_LOG" >&2 || true
  exit 1
fi

echo "OK — API http://localhost:${API_PORT}/api/health  FE http://localhost:${FE_PORT}/"
echo "PIDs: api=$API_PID fe=$FE_PID  logs under .cursor/skills/start-edupass-dev/logs/"
