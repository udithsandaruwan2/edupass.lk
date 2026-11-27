-- AlterEnum
ALTER TYPE "StaffRole" ADD VALUE 'MODERATOR';

-- CreateEnum
CREATE TYPE "BatchStaffRole" AS ENUM ('LECTURER', 'MODERATOR');

-- AlterTable
ALTER TABLE "Batch"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "joinCode" TEXT,
  ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Batch_joinCode_key" ON "Batch"("joinCode");

ALTER TABLE "CourseModule" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Material" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "BatchStaff" (
  "id" TEXT NOT NULL,
  "organisationId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "BatchStaffRole" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BatchStaff_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BatchStaff_batchId_userId_key" ON "BatchStaff"("batchId", "userId");
CREATE INDEX "BatchStaff_userId_idx" ON "BatchStaff"("userId");
CREATE INDEX "BatchStaff_organisationId_idx" ON "BatchStaff"("organisationId");
ALTER TABLE "BatchStaff" ADD CONSTRAINT "BatchStaff_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MaterialProgress" (
  "id" TEXT NOT NULL,
  "materialId" TEXT NOT NULL,
  "studentUserId" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MaterialProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MaterialProgress_materialId_studentUserId_key" ON "MaterialProgress"("materialId", "studentUserId");
CREATE INDEX "MaterialProgress_studentUserId_idx" ON "MaterialProgress"("studentUserId");
ALTER TABLE "MaterialProgress" ADD CONSTRAINT "MaterialProgress_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BatchAnnouncement" (
  "id" TEXT NOT NULL,
  "organisationId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "authorUserId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BatchAnnouncement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BatchAnnouncement_batchId_createdAt_idx" ON "BatchAnnouncement"("batchId", "createdAt");
ALTER TABLE "BatchAnnouncement" ADD CONSTRAINT "BatchAnnouncement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DiscussionThread" (
  "id" TEXT NOT NULL,
  "organisationId" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "authorUserId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "locked" BOOLEAN NOT NULL DEFAULT false,
  "hidden" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DiscussionThread_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DiscussionThread_batchId_createdAt_idx" ON "DiscussionThread"("batchId", "createdAt");
ALTER TABLE "DiscussionThread" ADD CONSTRAINT "DiscussionThread_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DiscussionPost" (
  "id" TEXT NOT NULL,
  "threadId" TEXT NOT NULL,
  "authorUserId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "hidden" BOOLEAN NOT NULL DEFAULT false,
  "isAnswer" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DiscussionPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DiscussionPost_threadId_createdAt_idx" ON "DiscussionPost"("threadId", "createdAt");
ALTER TABLE "DiscussionPost" ADD CONSTRAINT "DiscussionPost_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "DiscussionThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Quiz" (
  "id" TEXT NOT NULL,
  "moduleId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "timeLimitMin" INTEGER,
  "maxAttempts" INTEGER NOT NULL DEFAULT 1,
  "published" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "CourseModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "QuizQuestion" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "options" TEXT[],
  "correctIndex" INTEGER NOT NULL,
  "points" INTEGER NOT NULL DEFAULT 1,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "QuizAttempt" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "studentUserId" TEXT NOT NULL,
  "answers" JSONB NOT NULL,
  "score" INTEGER NOT NULL,
  "maxScore" INTEGER NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "QuizAttempt_quizId_studentUserId_idx" ON "QuizAttempt"("quizId", "studentUserId");
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: existing teachers keep access to every existing batch in their organisation.
INSERT INTO "BatchStaff" ("id", "organisationId", "batchId", "userId", "role")
SELECT 'bs_' || md5(b."id" || m."userId"), b."organisationId", b."id", m."userId", 'LECTURER'
FROM "Batch" b
JOIN "StaffMembership" m ON m."organisationId" = b."organisationId" AND m."role" = 'TEACHER';
