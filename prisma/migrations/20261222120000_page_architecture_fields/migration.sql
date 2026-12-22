-- AlterTable
ALTER TABLE "ServiceCategory" ADD COLUMN "description" TEXT;

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN "description" TEXT;
ALTER TABLE "Unit" ADD COLUMN "classification" TEXT NOT NULL DEFAULT 'COUNT';
ALTER TABLE "Unit" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN "defaultApprovalPolicy" TEXT NOT NULL DEFAULT 'CUSTOMER';

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "code" TEXT;
ALTER TABLE "Category" ADD COLUMN "description" TEXT;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN "code" TEXT;
ALTER TABLE "Supplier" ADD COLUMN "contactPerson" TEXT;
ALTER TABLE "Supplier" ADD COLUMN "email" TEXT;
CREATE UNIQUE INDEX "Supplier_code_key" ON "Supplier"("code");

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN "supplierInvoice" TEXT;

-- AlterTable
ALTER TABLE "DesignJob" ADD COLUMN "priority" TEXT NOT NULL DEFAULT 'NORMAL';

-- AlterTable
ALTER TABLE "CustomerCommunication" ALTER COLUMN "orderId" DROP NOT NULL;
ALTER TABLE "CustomerCommunication" ADD COLUMN "leadId" TEXT;
CREATE INDEX "CustomerCommunication_leadId_idx" ON "CustomerCommunication"("leadId");
ALTER TABLE "CustomerCommunication" ADD CONSTRAINT "CustomerCommunication_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
