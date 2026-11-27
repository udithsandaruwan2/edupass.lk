# Counter desk — ops runbook

## Money trail

Every completed or voided counter sale writes `CounterAuditEvent` (`SALE_CREATED` / `SALE_VOIDED`) with actor, receipt number, and tender/total payload.

Owner/admin: `GET /api/counter/audit?organisationId=…`

## Daily totals

`GET /api/counter/reports/daily?organisationId=…&day=YYYY-MM-DD` (cashiers may call; see own Activity with `mine=1`).

## Void policy (M2)

Owner/admin void sets sale status `VOID` (hidden from student Payments). Tuition/ticket ledger rows are **not** auto-reversed — reconcile manually if needed.

## LMS gate

`Organisation.blockLmsWhenTuitionOverdue` (Class fees settings). When on, students with OPEN tuition invoices cannot open that org’s Learning courses.

## SMS e-receipt (optional)

`SMS_PROVIDER=noop|log|http` (default `noop`). With `http`, set `SMS_WEBHOOK_URL` (+ optional `SMS_WEBHOOK_TOKEN`). Cashier may pass `smsTo` on `POST /counter/sales`; failures never roll back the sale.

## PDF receipt

Staff: `GET /api/counter/sales/:id/receipt.pdf?organisationId=…`  
Student: `GET /api/student/receipts/:id/pdf`
