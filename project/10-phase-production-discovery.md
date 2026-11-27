# Phase 10 — Production & Counter Ops · Discovery

> **Status:** proposed for human review · **Date:** 2026-11-25 · **Gate:** G1-delta (Phase 10)  
> **Does not authorize build.** Product/plan artifacts: `10-phase-production-prd.md`, `05-plan-phase10-production.md`, `06-specs/FEAT-031-counter-pos.md`.

## 1. Why this phase

EduPass web now covers seminar ops, institute ops, tuition (admin-side), campus LMS (FEAT-029), and platform admin depth. What is still thin for a **Sri Lankan tuition / institute front desk** and for **production cut (G6)** is:

1. A real **cashier / counter POS** (role exists in schema, no dedicated product surface).
2. **Closed loops** from counter payment → student portal → receipt / email.
3. **Production hardening**: polish, observability, release checklist, SMS/email reliability, demo-data discipline.
4. Sequencing against **Phase 9 mobile** (still gated) and **PayHere** (held).

Human ask (2026-11-25): cashiers must register students, enrol into classes/seminars, sell via a card/search POS, post cash (and related) payments into the student account, track activity, print/send bills, notify by email, and assign classes to existing students — researched and planned before build.

## 2. Evidence from this codebase (as of 2026-11-25)

| Area | What exists | Gap for counter / production |
|---|---|---|
| `StaffRole.CASHIER` | In Prisma + invite UI options partially | Maps to organiser shell today (`staffRoleToUi`); **no cashier home / POS** |
| `StaffRole.SCANNER` | Dedicated scanner UI + check-in API | Gate-only; no fee collection |
| Seminar check-in | `CheckInService` + `CheckInPage` | Separate from tuition / class fee collection |
| Tuition | Fee plans, invoices, `recordCash`, slips, student balance page | Cashier cannot start from catalogue; no receipt PDF/email; no shift/session; no walk-up create-student |
| Enrolment | Admin/teacher enrol by email; student join code | No counter “find or create student → enrol → invoice → pay” atomic flow |
| Seminar walk-up sale | Public checkout + bank slip | No counter cash sale that instantly validates tickets |
| LMS (FEAT-029) | Roles, quizzes, discussions, gradebook, student/staff UI | Polish, file uploads, parent visibility, unpaid-access gates still open |
| Mail | SMTP in `.env`; some flows send mail | Receipt / enrolment confirmation templates incomplete; e2e hits real SMTP |
| Platform admin | Plans/settings editable | G6 secrets, host, monitoring, rollback not done |
| Mobile Phase 9 | Docs only | Still awaiting G4 Phase-9 |
| PayHere | Disabled | Owner finance brief |

## 3. External research (patterns to steal, not clone)

### 3.1 Campus cashiering (PayMyTuition, Flywire, Campus Commerce)

Common product shape for education counters:

- **Student lookup first** (ID / phone / email / QR), then **charges**, then **tender**, then **post to ledger**.
- Instant posting to the student account (no batch CSV).
- Mixed tenders (cash, card, cheque); **PCI** for card stays on a hosted terminal / gateway.
- **Shift / drawer**: open session → transactions → close & reconcile.
- Manager dashboard: per-cashier totals, voids, refunds, audit trail.
- Offline / retry for peak registration weeks (Sri Lankan institutes often have weak Wi‑Fi).

**Implication for EduPass:** treat Counter as its own capability (`CAP-011`), not a thin alias of organiser admin. Cashier ACL: money + roster + scan; **not** plan billing, CMS, or LMS authoring.

### 3.2 Local tuition OS (EdeXova and peers)

Sri Lankan tuition products emphasise:

- Counter fee collection in **LKR** with **SMS e-receipt** to parent.
- QR attendance tied to **fee status** (optional block if unpaid).
- Parent SMS (Dialog / text.lk) more than email for day-to-day alerts.
- Multi-branch, tutor payouts — out of scope for Phase 10 unless asked.

**Implication:** Email is fine for v1 receipts; **SMS is Should** once a local provider is chosen. Optional “block LMS / gate if tuition overdue” is a product toggle, not default.

### 3.3 LMS competitors (Moodle, Canvas, Google Classroom, local guides)

| Need | Moodle / Canvas | Google Classroom | EduPass today | Phase 10 target |
|---|---|---|---|---|
| Content + grades | Strong | Basic | FEAT-029 solid | Polish + uploads |
| Fee collection | Plugin / none | None | Separate tuition | **Counter unifies sale + tuition** |
| Roles | Rich | Weak | Coordinator / lecturer / moderator | Keep; add cashier |
| Sinhala/Tamil | Varies | Weak | English-first | i18n backlog (Should) |
| Mobile study | Apps | Strong | Phase 9 proposed | After G4 Phase-9 |

**Implication:** Do not chase Moodle/SCORM. Deepen **money + front desk + student clarity**; keep LMS depth incremental (files, notifications, unpaid gates).

### 3.4 Retail / POS UX (Square-like)

- Home = **sell**: searchable product cards (seminars, fee plans / class packs).
- Cart → tender → **receipt**.
- Second mode = **customers** (register / find student).
- Third mode = **activity** (today’s sales, voids).

**Implication:** Cashier IA = Sell · Students · Scan · Activity · (optional Shift). Not the full organiser sidebar.

## 4. Jobs to be done (counter)

1. **Walk-up parent/student:** “Register my child and put them in A/L Commerce, take this month’s fee in cash, send me a bill.”
2. **Existing student:** “Pay October tuition + add Economics batch.”
3. **Seminar day:** “Sell one ticket cash at the desk, print QR / email ticket, then scan at the gate.”
4. **Supervisor:** “What did cashier A take today? Any voids?”
5. **Student at home:** “I can see the payment and class on my portal.”

## 5. Risks & constraints

| ID | Risk | Mitigation |
|---|---|---|
| R10-01 | Money confusion (tuition vs seminar commission) | Separate ledgers; receipt labels “Class fee” vs “Seminar ticket”; no PlatformFeeLine on tuition |
| R10-02 | Cashier over-privilege | Dedicated routes + `RequireStaffRoles(CASHIER, OWNER, ADMIN)`; deny LMS author / plan admin |
| R10-03 | Duplicate students | Lookup by email/phone before create; merge tool = later |
| R10-04 | Partial payments | Invoice `paidAmountLkr` already exists; POS must support partial + remainder |
| R10-05 | Email deliverability | Transactional templates + outbox; never fail the sale if mail fails |
| R10-06 | Scope explosion (SMS, card terminal, kiosk) | Phase 10 Must = cash + bank-slip at counter + email; SMS/PayHere = Should/deferred |
| R10-07 | Offline POS | Explicit non-goal for v1; document as Phase 10.1 |

## 6. Recommended sequencing (outcomes)

1. **Counter foundation** — cashier shell, ACL, student find/create, enrol, tuition cash post, receipt + email, activity feed.  
2. **Unified sell catalogue** — seminars + fee plans as POS cards; cart; seminar cash walk-up → valid tickets.  
3. **Student portal closure** — payments, receipts, enrolments visible and understandable.  
4. **Production polish & G6 prep** — NFRs, monitoring, seed hygiene, release checklist.  
5. **Parallel tracks (gated):** Phase 9 mobile · PayHere · SMS · Sinhala/Tamil.

## 7. Open questions for the human (defaults in italics)

1. Counter tender v1: **cash + record bank slip only**, or also “mark card paid offline”? → *cash + bank slip*.  
2. Parent SMS provider now or later? → *later (Should)*.  
3. Should unpaid tuition block LMS access by default? → *off by default; institute setting*.  
4. Does Phase 10 block Phase 9 mobile, or run in parallel after G4? → *parallel; web Counter first*.  
5. Receipt format: printable HTML first, PDF later? → *HTML + email now; PDF Should*.

## 8. Decision needed

Human to approve **G1 Phase-10 discovery** (this doc), then **G2** (`10-phase-production-prd.md` + catalog delta), then **G4** (`05-plan-phase10-production.md`) before any Counter product code.
