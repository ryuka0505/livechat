-- AlterTable
ALTER TABLE "tenants" ALTER COLUMN "retentionDays" SET DEFAULT 30;

-- CreateIndex
CREATE INDEX "chat_messages_createdAt_idx" ON "chat_messages"("createdAt");

-- CreateIndex
CREATE INDEX "chat_sessions_tenantId_lastMessageAt_idx" ON "chat_sessions"("tenantId", "lastMessageAt");
