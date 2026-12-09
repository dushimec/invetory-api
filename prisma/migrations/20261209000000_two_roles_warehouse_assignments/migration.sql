CREATE TABLE "WarehouseAssignment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "membershipId" UUID NOT NULL,
    "warehouseId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WarehouseAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WarehouseAssignment_membershipId_warehouseId_key"
ON "WarehouseAssignment"("membershipId", "warehouseId");
CREATE INDEX "WarehouseAssignment_warehouseId_idx"
ON "WarehouseAssignment"("warehouseId");

ALTER TABLE "WarehouseAssignment"
ADD CONSTRAINT "WarehouseAssignment_membershipId_fkey"
FOREIGN KEY ("membershipId") REFERENCES "OrganizationMembership"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WarehouseAssignment"
ADD CONSTRAINT "WarehouseAssignment_warehouseId_fkey"
FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
