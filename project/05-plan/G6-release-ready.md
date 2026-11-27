# G6 — Release ready checklist (Phase 10 feed)

> Status: **draft for human approve** · Updated 2026-11-27 · Does not approve G6 by itself.

## Must be true before human ticks G6 in `STATE.md`

- [ ] `VITE_USE_MOCKS=false` on staging/production FE build
- [ ] API `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET` set; no demo secrets in logs
- [ ] `SEED_QA=false` for production seed (or skip seed)
- [ ] SMTP configured if receipt/welcome mail required; dry-run OK for staging
- [ ] Counter M1–M3 green: `counter.e2e-spec.ts` + Playwright `counter-receipt.spec.ts`
- [ ] Bank path smoke: Playwright `bank-path.spec.ts` or manual slip → ticket → check-in
- [ ] Public catalogue excludes e2e titles (`XX` / `e2e` / `test2`)
- [ ] Uploads dir writable; 10MB LMS cap enforced
- [ ] SMS provider configured or left as `noop` (`SMS_PROVIDER`)
- [ ] PDF receipt download smoke (cashier + student)
- [ ] Rollback plan understood (`project/07-runbook.md`)
- [ ] PayHere remains **disabled** until Phase F brief
- [ ] Changelog Unreleased reviewed

## Staging smoke

```bash
./scripts/staging-smoke.sh https://api.example.com https://app.example.com
```

## Human gate

Only a human sets `G6: approved` in `project/STATE.md` after the checklist above.
