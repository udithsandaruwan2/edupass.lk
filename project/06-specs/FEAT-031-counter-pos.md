# FEAT-031…038 — Counter POS (cashier)

- **Capability:** CAP-011  
- **PRD:** `project/10-phase-production-prd.md`  
- **Discovery:** `project/10-phase-production-discovery.md`  
- **Out of scope:** offline sync, hardware drawers, PayHere terminal, SMS (FEAT-042), LMS authoring

## Role matrix

| Action | Cashier | Owner/Admin | Scanner | Teacher |
|---|---|---|---|---|
| Open `/cashier` | yes | yes | no | no |
| Find / create student | yes | yes | no | no |
| Enrol into batch | yes | yes | no | manage via LMS |
| Sell fee plan / seminar | yes | yes | no | no |
| Record cash / slip | yes | yes | no | tuition UI today (retain) |
| Void sale | no (Should: own same-day) | yes | no | no |
| View org counter report | limited (own) | full | no | no |
| Seminar gate scan | yes | yes | yes | optional |

## Core objects (proposed)

```
CounterSale
  id, organisationId, receiptNumber (unique per org),
  studentUserId, cashierUserId,
  status: COMPLETED | VOID,
  tender: CASH | BANK_SLIP,
  totalLkr, paidLkr,
  clientSaleId (unique per org) — idempotency,
  slipReference?, note?,
  createdAt, voidedAt?, voidReason?, voidedByUserId?

CounterSaleLine
  id, saleId,
  kind: TUITION | SEMINAR_TICKET,
  refId (invoiceId | ticketTypeId),
  description, qty, unitPriceLkr, amountLkr
```

Reuse existing `TuitionInvoice` / `TuitionPayment` / `Order`+`Ticket` rather than inventing a second ledger. `CounterSale` is the **receipt header** that points at the underlying money rows.

## Journeys

### J1 — New student + class fee (cash)

1. Cashier → Students → New.  
2. Enter name, email, phone → create (or link existing email).  
3. Assign batch “A/L Commerce 2027”.  
4. Sell → pick fee plan “Monthly Commerce” → cart.  
5. Tender cash → post → receipt + email.  
6. Student logs in → Learning shows course; Payments shows receipt.

### J2 — Existing student pays partial tuition

1. Search student → see open invoices.  
2. Add payment amount &lt; balance → cash.  
3. Invoice remains PARTIAL/OPEN; portal shows remainder.

### J3 — Walk-up seminar ticket (cash)

1. Sell → seminar card → ticket type ×1 → student.  
2. Cash → tickets VALID + QR email/receipt.  
3. Scan admits once.

### J4 — Bank slip at counter

1. Same as J1 but tender BANK_SLIP + reference.  
2. Sale recorded PENDING until owner/cashier marks paid **or** existing slip review path.  
   *Default proposal:* counter BANK_SLIP creates payment PENDING like today’s tuition slip; receipt says “Awaiting bank confirmation”.

## API sketch (prefix `/api/counter`)

All routes: JWT + OrgScope + `StaffRole ∈ {CASHIER, OWNER, ADMIN}`.

| Method | Path | Notes |
|---|---|---|
| GET | `/students?q=` | Search org-linked + platform email |
| POST | `/students` | Create or link |
| POST | `/students/:id/enrolments` | Batch enrol + limits |
| GET | `/catalog` | Fee plans + published seminars |
| POST | `/sales` | Create sale (idempotent) |
| GET | `/sales` | Activity list |
| GET | `/sales/:id` | Receipt payload |
| POST | `/sales/:id/void` | Owner/admin |
| GET | `/reports/daily` | Owner |

Seminar cash path may call into commerce services internally so commission snapshot stays one place.

## Acceptance (e2e)

- [x] Cashier of org A cannot sell for org B. *(M1)*  
- [x] Teacher gets 403 on `/counter/sales`. *(M1)*  
- [x] J1 happy path: enrolment + APPROVED tuition payment + receipt number + mail attempted. *(M1)*  
- [x] Retry with same `clientSaleId` returns same sale (no double charge). *(M1)*  
- [x] Seminar cash sale → ticket VALID (+ fee line). Check-in ADMITTED covered by existing gate path. *(M2)*  
- [x] Student portal lists the receipt within same org. *(M3)*  
- [x] Void hides sale as VOID (header); ticket ledger not auto-revoked in M2 Should. *(M2)*

## UI notes

- Large touch targets; keyboard search; receipt opens print dialog.  
- No organiser chrome; brand institute name on receipt.  
- Empty states: “No open invoices — sell a fee plan”.
