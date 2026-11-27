---
project: "edupass.lk"
phase: 5-build
phase_name: "Build"
status: phase10_on_development_awaiting_g6
updated: "2026-11-27"
owner: "human"
gates:
  G0: approved 2026-11-10 by human
  G1: approved 2026-11-10 by human; Phase-9 discovery proposed 2026-11-12; Phase-10 discovery approved 2026-11-27 by human
  G2: approved 2026-11-10 + Phase-8 delta 2026-11-12; Phase-9 product proposed 2026-11-12; Phase-10 PRD/catalog approved 2026-11-27 by human
  G3: approved 2026-11-10; ADR-0009 student Expo proposed 2026-11-12; Phase-10 CounterSale follows existing tuition/commerce ledgers (no new ADR required for M1)
  G4: approved through Phase 8; Phase-9 mobile plan proposed 2026-11-12; Phase-10 plan approved 2026-11-27 by human (T-060+ authorized)
  G5: approved 2026-11-10 by human (v0.1 web); Phase-10 merge-ready on development 2026-11-27
  G6: pending (checklist ready; human approve only after staging smoke — never auto)
next_action: "Run ./scripts/staging-smoke.sh on staging; human may approve G6. Phase 9 mobile / PayHere still gated separately."
---

# Project state

## Gate log (Phase 10) — approved

| Gate | Status | Date | Notes |
|---|---|---|---|
| G1 Phase-10 discovery | **approved** | 2026-11-27 | human: "approve AND continue" |
| G2 Phase-10 product | **approved** | 2026-11-27 | PRD + catalog CAP-011 / FEAT-031…042 |
| G3 Phase-10 ADR | deferred | — | M1 reuses Tuition*/Order ledgers; revisit if CounterSale diverges |
| G4 Phase-10 plan | **approved** | 2026-11-27 | `05-plan-phase10-production.md` T-060…T-082 |

## Current focus

Phase 10 **M1–M5** (T-060…T-082) implemented and shipping to **`development`** via `feat/backend/counter-pos`.
Not included (separate gates): Phase 9 mobile, PayHere, production `main` / G6.

Next: staging smoke · **human G6** only when you say so.

## Prior deltas

- **FEAT-029 Campus LMS** (2026-11-24): backend + student/staff UI; browser smoke partial.
- **Phase 9 mobile:** docs proposed 2026-11-12; **still no mobile build** until G4 Phase-9.

## Blockers

- Phase 9 mobile build blocked on human G4 Phase-9
- PayHere held
- G6 production cut human-only
- Local `backend/.env` still points at port 5434; CounterSale lives on **5436** — override `DATABASE_URL` when running API/e2e

## Next action

See frontmatter. Canonical ticks: `project/PROGRESS.md`.
