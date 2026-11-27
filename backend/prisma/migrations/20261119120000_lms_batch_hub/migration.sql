-- CreateEnum
CREATE TYPE "MaterialKind" AS ENUM ('LINK', 'DOCUMENT', 'RECORDING');

-- AlterTable
ALTER TABLE "ClassSession" ADD COLUMN IF NOT EXISTS "joinUrl" TEXT;
ALTER TABLE "ClassSession" ADD COLUMN IF NOT EXISTS "recordingUrl" TEXT;

-- AlterTable
ALTER TABLE "Material" ADD COLUMN IF NOT EXISTS "kind" "MaterialKind" NOT NULL DEFAULT 'LINK';
