# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com), versioning follows [SemVer](https://semver.org).

## [Unreleased]

### Fixed

- Persist counter student phone on `StudentProfile` and prefill SMS receipt field when selecting a student.
- Hide counter walk-up / e2e leftover seminars from the public catalogue (title + slug hygiene).
- Remove unused institute placeholder page.

### Added

- (none yet)

## [0.5.0] — 2026-11-27

### Added

- Phase 10 Counter POS (T-060…T-082): cashier sell, enrol, cash/slip tuition, seminar walk-up tickets, Activity + daily report, student Payments & receipts, LMS multipart uploads (10MB), unpaid-tuition LMS gate, counter audit log, SMS adapter (`noop|log|http`), PDF receipts, G6 checklist + `scripts/staging-smoke.sh`.
- Phase 8 carry-forward on `development`: campus LMS depth, calendar, admin CMS console, seat maps, Expo companion (`mobile/`).
- NestJS 11 + Fastify API (`/api`) with Prisma/Postgres tenancy through institute tuition and bank slips (T-001…T-010 lineage).

### Changed

- Checkout: bank transfer live; card / PayHere remain **disabled** (Phase F hold).
- Product default is API mode (`VITE_USE_MOCKS=false`); mock dataset offline-only.
- Seed QA users/seminars optional via `SEED_QA` (plans/bank/categories always).

### Security

- Tenant isolation on org-scoped routes; institute routes require `INSTITUTE` entitlement.
- Counter ACL via `StaffRoleGuard` (cashier/owner/admin); audit events on sale create/void.

## [0.1.0] — 2026-11-10

### Added

- Agent Project Framework (DevOpt) scaffolding and product documentation under `docs/product/`.
