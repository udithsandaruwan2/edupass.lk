# Phase 10 — Production & Counter Ops (review pack)

> Human-requested 2026-11-25 · **Docs only — no product code until gates approved.**

## Read in this order

| # | Doc | Purpose |
|---|---|---|
| 1 | [`10-phase-production-discovery.md`](./10-phase-production-discovery.md) | Research: current EduPass gaps, campus cashiering, local tuition OS, LMS competitors, risks, open questions |
| 2 | [`10-phase-production-prd.md`](./10-phase-production-prd.md) | Product: personas, FR table, NFRs, non-goals, success metrics |
| 3 | [`06-specs/FEAT-031-counter-pos.md`](./06-specs/FEAT-031-counter-pos.md) | Behavioural spec: journeys J1–J4, role matrix, API sketch, acceptance |
| 4 | [`05-plan-phase10-production.md`](./05-plan-phase10-production.md) | Sequence: M1–M5, tasks T-060…T-082 |
| 5 | [`02-product-catalog.md`](./02-product-catalog.md) | Catalog delta: CAP-011, FEAT-030…042 |

## What you asked for → where it lives

| Ask | Coverage |
|---|---|
| Cashier can scan | FR-C04 · reuses check-in · Scan tab in cashier shell |
| Register new student | FEAT-032 · J1 |
| Register / assign classes | FEAT-033 · enrol at counter |
| POS cards + search (modules / seminars / classes) | FEAT-034 · fee plans + seminars as sellable cards |
| Payment posts to student portal | FEAT-035 + FEAT-039 |
| Cashier / admin tracking | FEAT-037 |
| Bill / receipt + email | FEAT-036 |
| Broader next-level + production | FEAT-040 LMS polish · FEAT-041 G6 · Phase 9 / PayHere still gated |

## Gates to approve (human)

1. **G1 Phase-10** — discovery  
2. **G2 Phase-10** — PRD + catalog  
3. **G4 Phase-10** — plan (authorizes T-060+)  

Record approvals in `STATE.md`. Defaults for open questions are in discovery §7.

## Still separate

- **Phase 9 mobile** — G4 Phase-9 still required  
- **PayHere** — owner finance brief  
- **SMS** — FEAT-042 Could after Counter v1  
