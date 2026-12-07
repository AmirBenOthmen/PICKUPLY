-- CreateEnum
CREATE TYPE "OrderItemStatus" AS ENUM ('PENDING', 'PREPARING', 'READY');

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "status" "OrderItemStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "statusChangedAt" TIMESTAMP(3);


-- Lines of orders that are already ready or picked up are ready too.
UPDATE "OrderItem" i SET "status" = 'READY', "statusChangedAt" = o."readyAt"
FROM "Order" o
WHERE i."orderId" = o.id AND o.status IN ('READY', 'COMPLETED');
