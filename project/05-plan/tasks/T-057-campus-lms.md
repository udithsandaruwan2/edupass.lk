# T-057 — campus-lms

- **Milestone:** M4 (LMS depth)
- **Feature:** `FEAT-029` — spec `project/06-specs/FEAT-029-campus-lms.md`
- **Size:** XL (split: backend roles/data → student UI → staff UI → verify)
- **Risk:** medium
- **Depends on:** T-023…T-026
- **Status:** UI complete — browser smoke remaining (human-requested 2026-11-24 / resumed 2026-11-25)

## Goal

University-style LMS: batch-level roles (coordinator / lecturer / moderator), draft/publish, progress, quizzes,
discussions, announcements, gradebook, join codes, student learning plan.

## Acceptance

- [x] Role matrix enforced server-side (`backend/test/lms-roles.e2e-spec.ts`)
- [x] Migration backfills existing teachers onto existing batches
- [x] Student UI: dashboard, course (content, live, discussions, grades), quiz runner
- [x] Staff UI: courses, workspace (content, students, gradebook, discussions, announcements, live, settings)
- [ ] Browser smoke of each role (coordinator, lecturer, moderator, student)

## Verification

```bash
npm run test --workspace=backend && npm run test:e2e --workspace=backend
npx tsc --noEmit -p frontend/tsconfig.app.json && npm run test --workspace=frontend
```
