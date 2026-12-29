-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN "dodoCustomerId" TEXT;
ALTER TABLE "Subscription" ADD COLUMN "dodoSubscriptionId" TEXT;

-- CreateTable
CREATE TABLE "ProcessedWebhook" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedWebhook_pkey" PRIMARY KEY ("id")
);
