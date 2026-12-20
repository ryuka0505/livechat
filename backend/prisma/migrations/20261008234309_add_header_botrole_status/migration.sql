-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "botRole" TEXT NOT NULL DEFAULT 'CS',
ADD COLUMN     "botStatus" TEXT NOT NULL DEFAULT 'Online',
ADD COLUMN     "headerTitle" TEXT NOT NULL DEFAULT 'Customer Service',
ALTER COLUMN "botName" SET DEFAULT 'Mona Pangestu';
