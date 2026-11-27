#!/usr/bin/env bash
# Staging / post-deploy smoke for Phase 10 + bank path.
# Usage: ./scripts/staging-smoke.sh [API_ORIGIN] [WEB_ORIGIN]
set -euo pipefail

API="${1:-${API_ORIGIN:-http://127.0.0.1:3002}}"
WEB="${2:-${WEB_ORIGIN:-http://127.0.0.1:5174}}"
API="${API%/}"
WEB="${WEB%/}"

echo "== health =="
curl -sf "$API/api/health" | head -c 200
echo

echo "== public catalogue (no auth) =="
curl -sf "$API/api/seminars" | head -c 120
echo "…"

echo "== FE reachable =="
code=$(curl -s -o /dev/null -w "%{http_code}" "$WEB/" || true)
echo "GET $WEB/ → $code"
test "$code" = "200" -o "$code" = "304"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -d "$ROOT/frontend/node_modules/@playwright/test" ]] || [[ -d "$ROOT/node_modules/@playwright/test" ]]; then
  echo "== playwright counter receipt =="
  (cd "$ROOT/frontend" && API_BASE_URL="$API" npx playwright test e2e/counter-receipt.spec.ts --reporter=line)
else
  echo "(skip playwright — install frontend deps to enable)"
fi

echo "OK — staging smoke finished"
