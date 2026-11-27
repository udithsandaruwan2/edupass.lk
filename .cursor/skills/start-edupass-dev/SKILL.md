---
name: start-edupass-dev
description: >-
  Start edupass.lk local Nest API and Vite frontend (ports 3002 / 5174, Postgres
  5436). Use when the user asks to run, start, launch, or bring up edupass,
  lanka-event-hub, or the local API/FE dev servers.
---

# Start edupass.lk dev servers

## Instructions

1. Run the start script from the repo (or any cwd):

```bash
bash "$(git -C /home/neon-cultivator/us2/lanka-event-hub rev-parse --show-toplevel)/.cursor/skills/start-edupass-dev/scripts/start_edupass_dev.sh"
```

If already in the repo:

```bash
bash .cursor/skills/start-edupass-dev/scripts/start_edupass_dev.sh
```

2. Wait until both succeed:

```bash
curl -sf http://127.0.0.1:3002/api/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:5174/
```

3. Tell the user:
- API: **http://localhost:3002/api/health**
- FE: **http://localhost:5174/**
- DB override: Postgres **5436** (`DATABASE_URL` in the script; `.env` may still say 5434)

## Rules

- Prefer the script; do not invent alternate ports unless 3002/5174 stay busy after the script’s free step.
- Do not commit `.env*`.
- Leave servers running in the background after start.
- Pair with `stop-edupass-dev` when the user asks to stop.
