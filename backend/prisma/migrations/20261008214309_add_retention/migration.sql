-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "retentionDays" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "retentionEnabled" BOOLEAN NOT NULL DEFAULT true;
