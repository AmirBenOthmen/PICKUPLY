-- CreateEnum
CREATE TYPE "OrderChannel" AS ENUM ('APP', 'COUNTER');

-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_customerId_fkey";

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cashierId" UUID,
ADD COLUMN     "channel" "OrderChannel" NOT NULL DEFAULT 'APP',
ALTER COLUMN "customerId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Order_branchId_number_idx" ON "Order"("branchId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Order_cashierId_idempotencyKey_key" ON "Order"("cashierId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

