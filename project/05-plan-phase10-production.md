# Phase 10 — Production & Counter Ops · Plan

> **Status:** **done** (T-060…T-082) · G4 approved 2026-11-27 · shipped on `feat/backend/counter-pos`  
> Specs: `10-phase-production-prd.md` · `06-specs/FEAT-031-counter-pos.md` · Discovery: `10-phase-production-discovery.md`  
> G6 production cut remains human-only.

## Milestones (demoable)

### M1 — Counter foundation
**Outcome:** A cashier can find or register a student, enrol them in a class, take a cash tuition payment, print/email a receipt, and see it on Activity.  
**Demo:** J1 from FEAT-031 spec on staging.  
**Exit:** e2e green; ACL denials for teacher/scanner; no cross-tenant.

### M2 — Unified POS sell
**Outcome:** Sell home shows fee-plan + seminar cards; cart supports tuition and walk-up seminar cash tickets.  
**Demo:** J2 + J3.  
**Exit:** capacity + commission snapshot covered by tests.

### M3 — Student portal closure
**Outcome:** Student Payments & receipts hub shows counter + tuition history with matching receipt numbers; new classes appear under Learning.  
**Demo:** same sale visible student-side within 10s.  
**Exit:** Playwright student path green.

### M4 — LMS + production polish
**Outcome:** File uploads for LMS; seed hygiene; institute unpaid-LMS toggle (off by default); G6 checklist drafted and partially automated.  
**Demo:** upload a PDF material; G6 checklist walkthrough with human.  
**Exit:** NFR checklist signed in `05-plan/G6-release-ready.md` (update).

### M5 — (Optional track) Notify depth
**Outcome:** SMS adapter stub + one provider; PDF receipts.  
**Demo:** SMS to test number **or** explicitly deferred.  
**Exit:** FEAT-042 done or parked.

---

## Task board

| ID | Milestone | Feature | Task | Size | Depends | Status |
|---|---|---|---|---|---|---|
| T-060 | M1 | FEAT-031 | Counter ACL + `/cashier` shell routes | M | — | done |
| T-061 | M1 | FEAT-031 | Prisma `CounterSale` + receipt numbers + migration | M | — | done |
| T-062 | M1 | FEAT-032 | Counter student search/create/link API + UI | L | T-060 | done |
| T-063 | M1 | FEAT-033 | Counter enrol-to-batch API + UI | M | T-062 | done |
| T-064 | M1 | FEAT-035 | Post tuition cash/slip via CounterSale | L | T-061,T-063 | done |
| T-065 | M1 | FEAT-036 | HTML receipt + email templates | M | T-064 | done |
| T-066 | M1 | FEAT-037 | Cashier Activity list | M | T-064 | done |
| T-067 | M1 | FEAT-031 | e2e J1 + ACL | M | T-065,T-066 | done |
| T-068 | M2 | FEAT-034 | POS catalogue API (plans + seminars) + card UI | M | T-060 | done |
| T-069 | M2 | FEAT-035 | Cart UX + idempotent `POST /counter/sales` | L | T-068,T-064 | done |
| T-070 | M2 | FEAT-038 | Seminar walk-up cash → VALID tickets + fee line | L | T-069 | done |
| T-071 | M2 | FEAT-037 | Owner daily counter report | M | T-069 | done |
| T-072 | M2 | FEAT-038 | e2e J2/J3 + void Should | M | T-070 | done |
| T-073 | M3 | FEAT-039 | Student Payments & receipts hub | M | T-065 | done |
| T-074 | M3 | FEAT-039 | Enrolment → Learning continuity polish | S | T-063 | done |
| T-075 | M3 | FEAT-039 | Playwright student receipt path | M | T-073 | done |
| T-076 | M4 | FEAT-040 | LMS multipart uploads + storage | L | FEAT-029 | done |
| T-077 | M4 | FEAT-040 | Unpaid tuition → LMS gate setting | M | T-064,T-076 | done |
| T-078 | M4 | FEAT-041 | Seed/demo hygiene + recommended feed filters | S | — | done |
| T-079 | M4 | FEAT-041 | Audit log for counter money + ops runbook | M | T-061 | done |
| T-080 | M4 | FEAT-041 | G6 checklist update + staging smoke script | M | T-072,T-075 | done |
| T-081 | M5 | FEAT-042 | SMS provider adapter (optional) | L | T-065 | done |
| T-082 | M5 | FEAT-036 | PDF receipt (optional) | M | T-065 | done |

Task files: create under `project/05-plan/tasks/` when G4 approved (templates ready; do not flood until approve).

---

## Mapping to existing code (build anchors)

| New work | Reuse |
|---|---|
| Cashier shell | Pattern from lecturer/scanner routes; `staffRoleToUi` must map `CASHIER` → `cashier` |
| Student create | `auth.registerStudent` + org enrolment link |
| Enrol | `LmsCourseService.enrolByEmail` / billing enrol |
| Tuition cash | `TuitionService.recordCash` |
| Seminar tickets | `CheckoutService` path with cash tender variant |
| Scan | `CheckInService` |
| Mail | `MailService` |
| Reports | Admin sales patterns |

---

## Parallel tracks (not blocked by M1–M4, but gated separately)

| Track | Gate | Notes |
|---|---|---|
| Phase 9 Student mobile + Staff Gate | G4 Phase-9 | FEAT-022…028, FEAT-030 |
| PayHere | Owner brief | FEAT-014 |
| Sinhala/Tamil i18n | Explicit ask | After Counter |
| Multi-branch / tutor payouts | Explicit ask | Non-goal Phase 10 |

---

## Suggested build order after approve

`T-060 → T-061 → T-062 → T-063 → T-064 → T-065 → T-066 → T-067` (ship M1)  
then `T-068 → T-069 → T-070 → T-071 → T-072` (M2)  
then `T-073 → T-074 → T-075` (M3)  
then `T-076…T-080` (M4)  
optional `T-081…T-082`.

## Verification commands (when building)

```bash
npm run test --workspace=backend
npm run test:e2e --workspace=backend -- counter
npx tsc --noEmit -p frontend/tsconfig.app.json
npm run test --workspace=frontend
# manual: cashier@ / student@ on staging
```
