# EduPass — progress plan (beginning → end)

> **Canonical checklist.** Updated **2026-11-27**.  
> Detail: `project/05-plan.md` · Phase 10: `05-plan-phase10-production.md` · tasks: `project/05-plan/tasks/` · product: `docs/product/` · live state: `project/STATE.md`  
> Branch tip: **`main`** (G6 cut 2026-11-27 from `development`) · integration still `development`

**Scoreboard**

| Wave | Done | Open |
|---|---|---|
| Gates G0–G5 (v0.1) | 6/6 | — |
| G2/G4 Phase-8 deltas | 2/2 | — |
| G6 production cut | 1/1 | deploy hosts |
| Build T-001…T-010 | 10/10 | — |
| Phase 8 T-012…T-034 | 23/23 | — |
| Phase 9 Student mobile (plan) | docs proposed | G1–G4 Phase-9 human |
| Phase 9 build T-040…T-055 | 0/16 | after G4 |
| FEAT-029 Campus LMS (T-057) | shipped | — |
| Phase 10 Counter / production (plan) | G1–G4 approved 2026-11-27 | — |
| Phase 10 build T-060…T-082 | 23/23 | on main as 0.5.0 |
| Phase F PayHere | — | 1 (held) |

Legend: `[x]` done · `[ ]` open · `[~]` proposed / awaiting human

---

## 0. Gates (process)

- [x] **G0** Brief approved — `project/00-brief.md` (2026-11-10)
- [x] **G1** Discovery approved — `project/01-discovery.md` (2026-11-10)
- [x] **G2** Product baseline — `02-prd.md`, `02-product-catalog.md` (2026-11-10)
- [x] **G2-delta** Phase 8 scope C (LMS / seats / native) — approved 2026-11-12 by human
- [x] **G3** Architecture + ADR-0001…0004 (2026-11-10)
- [x] **G3-delta** ADR-0006 LMS · 0007 seats · 0008 Expo — accepted with Phase 8 (2026-11-12)
- [x] **G4** Plan / build authorized T-001…T-010 (2026-11-10)
- [x] **G4-delta** Phase 8 plan T-012…T-034 — approved 2026-11-12 by human
- [x] **G5** Merge-ready v0.1 (2026-11-10)
- [x] **G6** Release to production — approved 2026-11-27; `development` → `main` (v0.5.0)
- [~] **G1–G4 Phase-9** Student mobile — docs proposed 2026-11-12 (awaiting human)
- [x] **G1–G4 Phase-10** Production & Counter Ops — approved 2026-11-27 · `project/10-README.md`

---

## 1. Phase 0 — Documentation

- [x] Product vision, research, domain, architecture
- [x] API surface, user flows, FE/BE plans, roadmap
- [x] Progress tracker + one-go playbook + platform billing doc
- [x] Framework: `AGENTS.md`, ADRs, runbook

---

## 2. Phase 1 — Foundation + tenancy (T-001…T-002)

- [x] **T-001** Prisma + JWT auth + register student / institution / lecturer + seed
- [x] **T-002** FE API client + login/register + entitlement-aware nav
- [x] OrgScope + entitlement guards; Free plan seed; dual-org isolation

---

## 3. Phase 2–3 — Seminar Ops + bank slips + attendance (T-003…T-005)

- [x] **T-003** Seminar catalogue / CRUD / `checkInMode` + FE
- [x] **T-004** Bank checkout + slip upload/approve + tickets + `PlatformFeeLine`
- [x] **T-005** Check-in API + attendees + FE scanner (admit once)
- [x] Card / PayHere disabled by design

---

## 4. Phase 4–6 — Plans, institute, tuition (T-006…T-008)

- [x] **T-006** Admin plans + global ticket % + usage/upgrade + `PlanLimitService`
- [x] **T-007** Institute batches / roster / class attendance + gated FE
- [x] **T-008** Tuition fee plans / invoices / cash+slip + student FE

---

## 5. Phase 7 — Polish + production harden (T-009…T-010)

- [x] **T-009** Stream join URL, camera QR, Playwright, Netlify mocks off
- [x] **T-010** Demo purge, API-default catalogue, SMTP, self-serve register, `SEED_QA`
- [x] Student tickets / organiser orders hydrate from API
- [x] Organiser bank-account GET/PUT + payout settings
- [x] `scripts/smoke-product.sh` bank path green

---

## 6. Phase 8 — Complete real product (T-012…T-034)

### 6.1 M1 — Kill demo / real account surfaces

- [x] **T-012** `POST /auth/change-password` + FE
- [x] **T-013** Contact → MailModule; demo copy scrub
- [x] **T-014** LecturerProfile CRUD + public lecturers
- [x] **T-015** Profile GET/PUT APIs + FE save

### 6.2 M2 — Teacher / scanner scoped product

- [x] **T-016** `StaffRoleGuard` + role ACL
- [x] **T-017** FE `/lecturer/*` + scanner shell
- [x] **T-018** Institute staff invite UI + email

### 6.3 M3 — Admin people / catalogue / sales / CMS

- [x] **T-019** Admin list APIs (users, orgs, seminars, orders, tickets, refunds)
- [x] **T-020** CMS Prisma (Banner / Faq / Announcement) + CRUD
- [x] **T-021** Rewire Admin* pages off `DataContext` in API mode
- [x] **T-022** Category admin CRUD + FE

### 6.4 M4 — Institute LMS (thin)

- [x] **T-023** LMS schema (modules, materials, assignments, submissions, grades)
- [x] **T-024** LMS APIs (`/institute/lms`, `/student/lms`)
- [x] **T-025** Teacher + student LMS FE portals
- [x] **T-026** Local file storage helper for LMS

### 6.5 M5 — Seminar seat maps

- [x] **T-027** VenueLayout / Seat / SeatHold schema + APIs
- [x] **T-028** Organiser seat-map / layout on seminar form
- [x] **T-029** Checkout seat picker + holds (smoke covered)

### 6.6 M6 — Expo native companion

- [x] **T-030** `mobile/` Expo workspace + auth against Nest
- [x] **T-031** Student tickets + on-device QR
- [x] **T-032** Scanner check-in (camera)

### 6.7 M7 — Harden

- [x] **T-033** Extended smoke (auth, CMS, LMS, seats)
- [x] **T-034** Docs / STATE / CHANGELOG / this progress plan

---

## 7. Features catalog (FEAT)

| ID | Feature | Status |
|---|---|---|
| FEAT-001…011, 013 | v0.1 / v0.2 core | [x] shipped |
| FEAT-012 | CMS banners/FAQ | [x] shipped (Phase 8) |
| FEAT-014 | PayHere card | [ ] deferred Phase F |
| FEAT-015 | Change-password + profile | [x] shipped |
| FEAT-016 | StaffRole ACL + lecturer/scanner FE | [x] shipped |
| FEAT-017 | Institute LMS | [x] shipped |
| FEAT-018 | Seat maps | [x] shipped |
| FEAT-019 | Expo native | [x] shipped |
| FEAT-020 | LecturerProfile CRUD | [x] shipped |
| FEAT-021 | Admin list APIs | [x] shipped |

---

## 8. Phase 9 — EduPass mobile: Student + Staff gate (planning)

Docs (no build until G4 Phase-9 approve):

- [x] Discovery — `project/09-mobile-student-discovery.md` (dual shell)
- [x] PRD addendum — `project/09-mobile-student-prd.md` (student + staff verify)
- [x] Catalog CAP-010 + FEAT-022…029
- [x] ADR-0009 — one Expo app, Student shell + Staff Gate
- [x] Plan + tasks — `project/05-plan-phase9-mobile.md` · T-040…T-056
- [~] Human approve G1/G2/G3/G4 Phase-9
- [ ] Build M1–M5 (auth + **staff scan** → student buy → LMS → polish → smoke)

**Shells:** Student (full journeys) · Staff Gate (seminar pick + QR scan/verify). Not full organiser CRUD on phone.

---

## 9. Still open (endgame)

### Human / ops

- [x] Approve **G2/G4 Phase-8 deltas** (2026-11-12)
- [x] Human smoke QA on `development` (bank path + LMS + seats + admin CMS + Expo) — 2026-11-27
- [x] Approve **G6** → production cut (`main`) — 2026-11-27
- [ ] Production API host + SMTP secrets on host (not in repo)
- [~] Approve **Phase 9** G1–G4 (student mobile) — then build starts

### Phase F — PayHere (held)

- [ ] Owner finance brief
- [ ] Enable `PAYHERE_ENABLED` + card checkout
- [ ] Optional auto plan billing

### Explicit non-goals (not planned)

- [ ] Moodle parity (quizzes / SCORM / forums)
- [ ] Multi-currency
- [ ] Automatic seller payouts
- [ ] Rewrite Vite SPA → native-only

---

## 10. Timeline (how we got here)

```text
Intake → Discovery → PRD/Catalog → Architecture
    → Plan T-001…T-010 → Build bank-first v0.1 → G5
    → Harden + smoke → Phase 8 (LMS/seats/admin/Expo) on development
    → [you] G6 production    → [later] Phase F PayHere
```

| Date | Milestone |
|---|---|
| 2026-11-10 | G0–G5; Nest stack; bank path; institute; tuition |
| 2026-11-11 | T-010 production harden + SMTP |
| 2026-11-12 | Tickets/orders hydrate; bank payout API; Phase 8 full ship to `development` |
| 2026-11-24 | FEAT-029 Campus LMS backend + UI (in build) |
| 2026-11-25 | Phase 10 Production & Counter Ops docs proposed |

---

## 10b. Phase 10 — Production & Counter Ops (proposed)

Review pack: **`project/10-README.md`**

- [x] G1 discovery · G2 PRD/catalog · G4 plan (T-060…T-082)
- [x] M1 Counter foundation (register, enrol, cash tuition, receipt, activity, e2e)
- [x] M2 Counter catalogue + seminar cash + daily report (T-068…T-072)
- [x] M3 Student payments hub + Learning refresh + Playwright receipt (T-073…T-075)
- [x] M4 LMS uploads + production polish (T-076…T-080)
- [x] M5 SMS adapter + PDF receipts (T-081, T-082)

---

## 11. Quick links

| Need | Path |
|---|---|
| This checklist | `project/PROGRESS.md` |
| Live phase/gate | `project/STATE.md` |
| Phase 10 review pack | `project/10-README.md` |
| Phase 10 discovery | `project/10-phase-production-discovery.md` |
| Phase 10 PRD | `project/10-phase-production-prd.md` |
| Phase 10 plan | `project/05-plan-phase10-production.md` |
| Counter POS spec | `project/06-specs/FEAT-031-counter-pos.md` |
| Phase 9 mobile discovery | `project/09-mobile-student-discovery.md` |
| Phase 9 mobile PRD | `project/09-mobile-student-prd.md` |
| Phase 9 mobile plan | `project/05-plan-phase9-mobile.md` |
| Task files | `project/05-plan/tasks/` |
| Product roadmap | `docs/product/09-delivery-roadmap.md` |
| Mirror tracker | `docs/product/10-progress-tracker.md` |
| Rollback | `project/07-runbook.md` |
