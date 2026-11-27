---
project: "edupass.lk"
phase: 6-release
phase_name: "Release"
status: development_complete_awaiting_deploy_approval
updated: "2026-11-27"
owner: "human"
gates:
  G0: approved 2026-11-10 by human
  G1: approved 2026-11-10 by human; Phase-9 discovery proposed 2026-11-12; Phase-10 discovery approved 2026-11-27 by human
  G2: approved 2026-11-10 + Phase-8 delta 2026-11-12; Phase-9 product proposed 2026-11-12; Phase-10 PRD/catalog approved 2026-11-27 by human
  G3: approved 2026-11-10; ADR-0009 student Expo proposed 2026-11-12; Phase-10 CounterSale follows existing tuition/commerce ledgers (no new ADR required for M1)
  G4: approved through Phase 8; Phase-9 mobile plan proposed 2026-11-12; Phase-10 plan approved 2026-11-27 by human (T-060+ authorized)
  G5: approved 2026-11-10 by human (v0.1 web); Phase-10 merge-ready on development 2026-11-27
  G6: approved 2026-11-27 by human — production cut development → main (v0.5.0)
next_action: "Paused — waiting for human approval to deploy FE/API from main (or start Phase 9 / PayHere)."
---

# Project state

## Gate log (Phase 10) — approved

| Gate | Status | Date | Notes |
|---|---|---|---|
| G1 Phase-10 discovery | **approved** | 2026-11-27 | human: "approve AND continue" |
| G2 Phase-10 product | **approved** | 2026-11-27 | PRD + catalog CAP-011 / FEAT-031…042 |
| G3 Phase-10 ADR | deferred | — | M1 reuses Tuition*/Order ledgers; revisit if CounterSale diverges |
| G4 Phase-10 plan | **approved** | 2026-11-27 | `05-plan-phase10-production.md` T-060…T-082 |
| G6 production cut | **approved** | 2026-11-27 | human smoke QA + “Approve G6 → production cut … approve” |

## Current focus

**Development complete** for authorized Phase 10 scope. Code on **`main`** as **v0.5.0**. Local dev servers stopped. **Waiting for human approval** before deploy or new phases.

Still separate: Phase 9 mobile (needs G4 Phase-9), PayHere (Phase F).

## Smoke evidence (2026-11-27)

- `./scripts/staging-smoke.sh` local — health, catalogue, FE 200, Playwright counter-receipt
- Playwright `bank-path.spec.ts` — bank path + PayHere still disabled
- Jest e2e — counter, commerce, check-in, LMS, admin-console, seminars, institute
- Expo `mobile/` — `tsc --noEmit` clean

## Blockers

- Phase 9 mobile build blocked on human G4 Phase-9
- PayHere held
- Production API host + SMTP secrets on host (not in repo)

## Next action

See frontmatter. Canonical ticks: `project/PROGRESS.md`.
