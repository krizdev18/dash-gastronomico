-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "customerName" TEXT;

-- Los pedidos existentes toman el nombre actual de su cliente.
UPDATE "Order" o SET "customerName" = c."name" FROM "Customer" c WHERE o."customerId" = c."id";
