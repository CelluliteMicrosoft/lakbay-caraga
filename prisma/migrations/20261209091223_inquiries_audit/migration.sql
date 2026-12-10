-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "inquiry_topic" ADD VALUE 'Trip planning';
ALTER TYPE "inquiry_topic" ADD VALUE 'Group rates';
ALTER TYPE "inquiry_topic" ADD VALUE 'Accessibility';
ALTER TYPE "inquiry_topic" ADD VALUE 'General inquiry';

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "details" JSONB;

-- AlterTable
ALTER TABLE "inquiries" ADD COLUMN     "responded_at" TIMESTAMPTZ,
ADD COLUMN     "responded_by_id" INTEGER,
ALTER COLUMN "destination_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "inquiries_responded_by_id_idx" ON "inquiries"("responded_by_id");

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_responded_by_id_fkey" FOREIGN KEY ("responded_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
