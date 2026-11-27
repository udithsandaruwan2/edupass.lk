# Phase 10 — Production & Counter Ops · PRD

> **Status:** proposed · **Date:** 2026-11-25 · **Depends on:** `10-phase-production-discovery.md`  
> **Catalog delta:** CAP-011 + FEAT-030…FEAT-042 (see `02-product-catalog.md`)  
> Agents must not build until human records G2 + G4 Phase-10 in `STATE.md`.

## 1. Vision (one paragraph)

EduPass becomes the operating system of a Sri Lankan O/L–A/L institute’s **front desk and classroom**: a cashier can register a student, sell a class seat or seminar ticket from a POS catalogue, take cash (or record a slip), post that payment to the student’s account, email a receipt, and the student immediately sees the class and payment in their portal — while owners track every counter shift toward a production release.

## 2. Personas

| Persona | Primary goals | Not their job |
|---|---|---|
| **Cashier** | Find/create student, enrol, sell, take payment, receipt, scan tickets | LMS authoring, plan billing, CMS |
| **Owner / Admin** | Configure fee plans, invite cashiers, view counter reports, voids | Standing at POS all day |
| **Student** | See enrolments, balances, receipts, tickets, learning | Operating the till |
| **Teacher / Moderator** | Teach / grade (existing FEAT-029) | Taking cash |
| **Scanner** | Gate QR only (existing) | Selling |
| **Platform admin** | Tenants, plans, G6 ops | Institute till |

## 3. Capability map (Phase 10)

```
CAP-011 Counter & POS
  FEAT-031 Cashier shell + ACL
  FEAT-032 Student find / register at counter
  FEAT-033 Enrol / assign class at counter
  FEAT-034 POS catalogue (fee plans + seminars)
  FEAT-035 Cart · tender · post payment
  FEAT-036 Receipt + email notification
  FEAT-037 Counter activity & owner tracking
  FEAT-038 Seminar walk-up cash sale → tickets

CAP-005 / CAP-002 / CAP-007 polish
  FEAT-039 Student portal payment & receipt hub
  FEAT-040 LMS production polish (uploads, unpaid gate toggle)
  FEAT-041 Production hardening & G6 checklist
  FEAT-042 (Should) SMS e-receipt provider adapter

CAP-010 (unchanged, gated)
  FEAT-022…028 mobile student · FEAT-030 staff gate (renumbered from duplicate)

CAP-003 deferred
  FEAT-014 PayHere
```

## 4. Functional requirements

### 4.1 Cashier shell (FEAT-031)

| ID | Requirement | Priority |
|---|---|---|
| FR-C01 | Dedicated `/cashier` app shell with nav: Sell · Students · Scan · Activity | Must |
| FR-C02 | Only `CASHIER`, `OWNER`, `ADMIN` (and platform admin) may open Counter APIs | Must |
| FR-C03 | Cashiers never see subscription billing, CMS, LMS author, or platform settings | Must |
| FR-C04 | Scan reuses existing check-in API; seminar pick when required | Must |

### 4.2 Students at counter (FEAT-032 / 033)

| ID | Requirement | Priority |
|---|---|---|
| FR-C10 | Search students by email, phone, name, or EduPass user id within the org | Must |
| FR-C11 | Register new student (name, email, phone, optional school/stream/year) → creates User+Student+org link | Must |
| FR-C12 | If email already exists platform-wide, link into this org enrolment rather than duplicate login | Must |
| FR-C13 | Assign / enrol into one or more **batches (classes)** with plan-limit checks | Must |
| FR-C14 | Optional: generate or show join code for self-enrol later | Should |
| FR-C15 | Temporary password or magic-link email on create | Must |

### 4.3 POS sell (FEAT-034 / 035 / 038)

| ID | Requirement | Priority |
|---|---|---|
| FR-C20 | Sell home shows **cards**: active tuition fee plans + published seminars (search + filters) | Must |
| FR-C21 | Pick student (required) → add line items to cart | Must |
| FR-C22 | Tuition line creates/opens invoice for enrolment + fee plan (or custom amount) | Must |
| FR-C23 | Seminar line = ticket type qty; capacity enforced transactionally | Must |
| FR-C24 | Tender: **CASH** (immediate PAID) and **BANK_SLIP** (pending + reference) | Must |
| FR-C25 | Partial tuition payment allowed; remainder stays OPEN on invoice | Must |
| FR-C26 | Cash seminar sale issues **VALID** tickets immediately (walk-up); PlatformFeeLine at snapshot % | Must |
| FR-C27 | Idempotent `clientSaleId` to prevent double-post on retry | Must |
| FR-C28 | Void within shift window (owner/admin); audit reason | Should |

### 4.4 Receipt & notify (FEAT-036)

| ID | Requirement | Priority |
|---|---|---|
| FR-C30 | On successful post: printable HTML receipt (org name, student, lines, tender, cashier, timestamp, receipt no.) | Must |
| FR-C31 | Email receipt to student (and optional parent email) via MailService; failure does not roll back sale | Must |
| FR-C32 | Enrolment / welcome email when student created at counter | Must |
| FR-C33 | PDF download | Should |
| FR-C34 | SMS e-receipt via local provider | Could (FEAT-042) |

### 4.5 Tracking (FEAT-037)

| ID | Requirement | Priority |
|---|---|---|
| FR-C40 | Cashier Activity: today’s sales, tenders, voids, filters | Must |
| FR-C41 | Owner Counter report: by cashier, by day, tuition vs seminar gross | Must |
| FR-C42 | Optional shift open/close with expected cash | Should |

### 4.6 Student portal (FEAT-039)

| ID | Requirement | Priority |
|---|---|---|
| FR-S01 | Single **Payments & receipts** hub: tuition + counter seminar purchases | Must |
| FR-S02 | Receipt detail matches counter receipt number | Must |
| FR-S03 | New enrolment appears under Learning / Classes without refresh hacks | Must |
| FR-S04 | Clear status: Paid / Partial / Awaiting slip | Must |

### 4.7 LMS & production polish (FEAT-040 / 041)

| ID | Requirement | Priority |
|---|---|---|
| FR-L01 | Multipart file upload for materials/submissions (size cap NFR-006) | Must |
| FR-L02 | Institute setting: block LMS access when tuition overdue | Should |
| FR-L03 | Seed/demo hygiene: no `XX` e2e titles in recommended feeds | Must |
| FR-P01 | G6 checklist: env secrets, API host, SMTP, backups, rollback, monitoring | Must |
| FR-P02 | Structured audit log for all counter money events | Must |
| FR-P03 | E2E for counter happy path + ACL denials | Must |

## 5. Non-functional (additions)

| ID | Target |
|---|---|
| NFR-010 | Counter sale p95 &lt; 2s (excluding mail) |
| NFR-011 | Receipt email queued &lt; 30s typical |
| NFR-012 | Every money mutation has `recordedByUserId` + immutable receipt number |
| NFR-013 | Tenant isolation tests include cashier of org A vs student of org B |

## 6. Explicit non-goals (Phase 10)

- Hardware cash drawer / ESC-POS printer drivers (browser print is enough).
- Full offline POS sync.
- Card terminal / PayHere at counter (until FEAT-014).
- Moodle/SCORM, multi-currency, automatic tutor payouts.
- Replacing Phase 9 mobile scope.

## 7. Success metrics (first 30 days after Counter ships)

- Time to “register + enrol + cash fee + receipt” &lt; 3 minutes in usability test.
- 0 cross-tenant counter posts in e2e + staging soak.
- ≥ 90% of counter sales show on student portal within 10s.
- Owner can answer “how much cash today?” without opening the database.

## 8. Dependency diagram

```mermaid
flowchart LR
  D[Discovery G1] --> P[PRD + catalog G2]
  P --> Plan[Plan G4]
  Plan --> M1[M1 Counter foundation]
  M1 --> M2[M2 Unified POS sell]
  M2 --> M3[M3 Student portal closure]
  M3 --> M4[M4 LMS + production polish]
  M4 --> G6[G6 release human]
  Plan -.-> M9[Phase 9 mobile gated]
  Plan -.-> PF[PayHere held]
```
