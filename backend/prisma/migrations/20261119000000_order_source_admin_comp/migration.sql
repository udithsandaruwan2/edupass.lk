-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('CHECKOUT', 'ADMIN_COMP');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "source" "OrderSource" NOT NULL DEFAULT 'CHECKOUT';
ALTER TABLE "Order" ADD COLUMN "adminNote" TEXT;
ALTER TABLE "Order" ADD COLUMN "createdByAdminUserId" TEXT;

-- CreateIndex
CREATE INDEX "Order_source_idx" ON "Order"("source");
