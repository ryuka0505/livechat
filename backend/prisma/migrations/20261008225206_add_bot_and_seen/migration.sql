-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "seenByAdmin" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "botAvatar" TEXT,
ADD COLUMN     "botName" TEXT NOT NULL DEFAULT 'Customer Service',
ADD COLUMN     "greetingTemplate" TEXT NOT NULL DEFAULT 'Halo {nama}! 👋 Ada yang bisa saya bantu?',
ADD COLUMN     "labelUsername" TEXT NOT NULL DEFAULT 'User';

-- CreateIndex
CREATE INDEX "chat_sessions_tenantId_status_seenByAdmin_idx" ON "chat_sessions"("tenantId", "status", "seenByAdmin");
