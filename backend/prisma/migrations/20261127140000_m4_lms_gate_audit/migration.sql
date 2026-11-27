-- AlterTable
ALTER TABLE "Organisation" ADD COLUMN "blockLmsWhenTuitionOverdue" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CounterAuditEvent" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "saleId" TEXT,
    "receiptNumber" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CounterAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CounterAuditEvent_organisationId_createdAt_idx" ON "CounterAuditEvent"("organisationId", "createdAt");

-- CreateIndex
CREATE INDEX "CounterAuditEvent_saleId_idx" ON "CounterAuditEvent"("saleId");

-- AddForeignKey
ALTER TABLE "CounterAuditEvent" ADD CONSTRAINT "CounterAuditEvent_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
