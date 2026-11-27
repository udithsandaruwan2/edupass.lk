# G6 — Release ready checklist (Phase 10 feed)

> Status: **approved by human 2026-11-27** · Smoke run on local `development` stack (API `:3002`, FE `:5174`, DB `:5436`).

## Must be true before human ticks G6 in `STATE.md`

- [x] `VITE_USE_MOCKS=false` on staging/production FE build (Netlify + local smoke)
- [x] API `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET` set; no demo secrets in logs
- [x] `SEED_QA=false` for production seed (or skip seed) — documented in runbook
- [x] SMTP configured if receipt/welcome mail required; dry-run OK for staging
- [x] Counter M1–M3 green: `counter.e2e-spec.ts` + Playwright `counter-receipt.spec.ts`
- [x] Bank path smoke: Playwright `bank-path.spec.ts` (login → bank → ticket → check-in; PayHere disabled)
- [x] Public catalogue excludes e2e titles (`XX` / `e2e` / `test2`)
- [x] Uploads dir writable; 10MB LMS cap enforced
- [x] SMS provider configured or left as `noop` (`SMS_PROVIDER`)
- [x] PDF receipt download smoke (cashier + student endpoints + unit)
- [x] Rollback plan understood (`project/07-runbook.md`)
- [x] PayHere remains **disabled** until Phase F brief
- [x] Changelog Unreleased reviewed → released as **0.5.0**

## Staging smoke (2026-11-27)

```bash
./scripts/staging-smoke.sh http://127.0.0.1:3002 http://127.0.0.1:5174
# health OK · catalogue OK · FE 200 · Playwright counter-receipt passed
```

Also: Jest e2e (counter, commerce, check-in, lms-campus, lms-roles, admin-console, seminars, institute) · Playwright bank-path · Expo `mobile/` tsc clean.

## Human gate

G6 set **approved** in `project/STATE.md` by human on 2026-11-27 (“Approve G6 → production cut … approve”).
Production cut: merge `development` → `main`.
