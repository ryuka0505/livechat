-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "extraData" JSONB;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "formConfig" JSONB NOT NULL DEFAULT '{}';
