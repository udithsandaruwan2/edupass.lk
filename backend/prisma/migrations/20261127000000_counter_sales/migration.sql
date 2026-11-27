-- CreateEnum
CREATE TYPE "CounterSaleStatus" AS ENUM ('COMPLETED', 'PENDING', 'VOID');
CREATE TYPE "CounterTender" AS ENUM ('CASH', 'BANK_SLIP');
CREATE TYPE "CounterLineKind" AS ENUM ('TUITION', 'SEMINAR_TICKET');

-- CreateTable
CREATE TABLE "CounterSale" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "cashierUserId" TEXT NOT NULL,
    "status" "CounterSaleStatus" NOT NULL DEFAULT 'COMPLETED',
    "tender" "CounterTender" NOT NULL,
    "totalLkr" INTEGER NOT NULL,
    "paidLkr" INTEGER NOT NULL,
    "clientSaleId" TEXT NOT NULL,
    "slipReference" TEXT,
    "note" TEXT,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CounterSale_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CounterSaleLine" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "kind" "CounterLineKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "unitPriceLkr" INTEGER NOT NULL,
    "amountLkr" INTEGER NOT NULL,
    CONSTRAINT "CounterSaleLine_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CounterSale_organisationId_receiptNumber_key" ON "CounterSale"("organisationId", "receiptNumber");
CREATE UNIQUE INDEX "CounterSale_organisationId_clientSaleId_key" ON "CounterSale"("organisationId", "clientSaleId");
CREATE INDEX "CounterSale_organisationId_createdAt_idx" ON "CounterSale"("organisationId", "createdAt");
CREATE INDEX "CounterSale_studentUserId_idx" ON "CounterSale"("studentUserId");
CREATE INDEX "CounterSale_cashierUserId_idx" ON "CounterSale"("cashierUserId");
CREATE INDEX "CounterSaleLine_saleId_idx" ON "CounterSaleLine"("saleId");

ALTER TABLE "CounterSale" ADD CONSTRAINT "CounterSale_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CounterSaleLine" ADD CONSTRAINT "CounterSaleLine_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "CounterSale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
