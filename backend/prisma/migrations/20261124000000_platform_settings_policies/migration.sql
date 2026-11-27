-- AlterTable
ALTER TABLE "PlatformSettings"
  ADD COLUMN "platformName" TEXT NOT NULL DEFAULT 'EduPass',
  ADD COLUMN "supportEmail" TEXT NOT NULL DEFAULT 'support@edupass.lk',
  ADD COLUMN "maxTicketsPerOrder" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN "requireOrganiserApproval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "maintenanceMode" BOOLEAN NOT NULL DEFAULT false;
