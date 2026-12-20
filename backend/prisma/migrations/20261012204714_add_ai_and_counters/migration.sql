-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "checkingStatus" TEXT,
ADD COLUMN     "pendingExpiry" TIMESTAMP(3),
ADD COLUMN     "pendingIntent" TEXT,
ADD COLUMN     "topicCounters" JSONB;

-- AlterTable
ALTER TABLE "intents" ADD COLUMN     "handoverAfter" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "handoverResponse" TEXT,
ADD COLUMN     "isPending" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pendingResponse" TEXT,
ADD COLUMN     "responses" JSONB;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "aiApiKey" TEXT,
ADD COLUMN     "aiEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiMaxTokens" INTEGER NOT NULL DEFAULT 300,
ADD COLUMN     "aiModel" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
ADD COLUMN     "aiProvider" TEXT NOT NULL DEFAULT 'openai',
ADD COLUMN     "aiSystemPrompt" TEXT,
ADD COLUMN     "aiTemperature" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
ALTER COLUMN "retentionDays" SET DEFAULT 1;
