---
name: stop-edupass-dev
description: >-
  Stop edupass.lk local Nest API and Vite frontend (ports 3002 / 5174). Use when
  the user asks to stop, shut down, quit, or kill edupass, lanka-event-hub, or
  the local API/FE dev servers.
---

# Stop edupass.lk dev servers

## Instructions

1. Run the stop script:

```bash
bash "$(git -C /home/neon-cultivator/us2/lanka-event-hub rev-parse --show-toplevel)/.cursor/skills/stop-edupass-dev/scripts/stop_edupass_dev.sh"
```

If already in the repo:

```bash
bash .cursor/skills/stop-edupass-dev/scripts/stop_edupass_dev.sh
```

2. Verify ports are free:

```bash
ss -ltnp | rg ':(3002|5174)\b' || echo 'dev ports clear'
```

3. Tell the user API/FE are stopped.

## Rules

- Prefer the script (`fuser` + pid files + targeted pkill).
- Do not stop Postgres.
- Pair with `start-edupass-dev` when the user asks to start again.
