# FEAT-029 — Campus LMS (university-style roles, learning plan, quizzes, discussions)

- **Catalog:** CAP-007 · extends FEAT-017 · **Requested by:** human, 2026-11-24 (G2/G4 delta recorded in `project/STATE.md`)
- **Out of scope:** SCORM, video hosting, live-class hosting (join links only), multi-currency, Moodle parity beyond this spec.

## Roles (per institute; `StaffRole` + per-batch assignment)

| Capability | Owner / Admin (coordinator) | Teacher (lecturer) | Moderator (TA) | Student |
|---|---|---|---|---|
| See batches | all in org | assigned only | assigned only | enrolled only |
| Create/edit/delete modules, materials, assignments, quizzes, publish | yes | assigned batches | no | no |
| Grade submissions, view gradebook + roster progress | yes | assigned | assigned | own grades |
| Post announcements | yes | assigned | assigned | no |
| Moderate discussions (pin, lock, hide, mark answer) | yes | assigned | assigned | no |
| Assign staff to a batch, edit batch, join code | yes | no | no | no |
| Read content / submit / attempt quizzes / discuss / mark progress | — | — | — | enrolled |

Platform admins bypass. Existing teachers are auto-assigned to every existing batch in their org (migration). Teachers who create a batch are auto-assigned.

## Student journeys

1. **Learning plan** (`/student/learning`): course cards with progress %, totals (lessons / completed / pending), upcoming sessions + due work, latest announcements; "Join with code".
2. **Course** (`/student/learning/:batchId`): modules (published only) with materials (mark complete), assignments (status: not submitted / submitted / late / graded), quizzes (attempts left, best score), live sessions with join + recordings, announcements, discussions, people (lecturers), my grades.
3. **Assignment**: submit text/link, resubmit until graded; late flag from `dueAt`.
4. **Quiz**: MCQ auto-graded; correct answers revealed only in the attempt result; `maxAttempts` enforced; optional time limit recorded.
5. **Discussions**: start threads, reply; locked threads read-only; hidden items invisible to students.

## Staff journeys

1. **My courses** (`/organiser|lecturer/lms`): cards with students, pending grading, next session.
2. **Course workspace** (`…/lms/:batchId`): tabs Content · Students (roster, progress, last active) · Gradebook · Discussions · Announcements · Staff (coordinator only).
3. **Content editor**: module draft/published, reorder, materials, assignments, quizzes with questions.
4. **Grading queue** per assignment; moderators can grade.

## Acceptance (each mapped to `backend/test/lms-campus.e2e-spec.ts` or the Playwright smoke)

- [ ] Teacher not assigned to a batch gets 403 on its content/submissions; coordinator succeeds.
- [ ] Moderator can grade + moderate, gets 403 creating a module/assignment.
- [ ] Draft module hidden from students; published visible.
- [ ] Progress % reflects completed materials; idempotent toggle.
- [ ] Quiz: correct answers never in the student GET; attempts capped; score computed server-side.
- [ ] Late submissions flagged; resubmit blocked once graded.
- [ ] Locked thread rejects student replies; hidden post not returned to students.
- [ ] Join code enrols once, rejects archived/unknown codes.
- [ ] Gradebook totals = sum(scores)/sum(max) over graded items.
