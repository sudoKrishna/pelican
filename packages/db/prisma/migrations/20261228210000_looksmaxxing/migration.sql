-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('male', 'female', 'other');

-- CreateEnum
CREATE TYPE "Goal" AS ENUM ('lose', 'maintain', 'gain');

-- CreateEnum
CREATE TYPE "SkinType" AS ENUM ('oily', 'dry', 'combination', 'normal');

-- CreateEnum
CREATE TYPE "SkinConcern" AS ENUM ('acne', 'puffiness', 'dark_circles', 'texture', 'dullness');

-- CreateEnum
CREATE TYPE "FaceShape" AS ENUM ('oval', 'square', 'round', 'heart', 'oblong', 'diamond');

-- CreateEnum
CREATE TYPE "TimeOfDay" AS ENUM ('morning', 'daytime', 'night');

-- CreateEnum
CREATE TYPE "ProtocolPillar" AS ENUM ('skin', 'jaw_neck', 'hair_grooming', 'posture', 'leanness_debloat');

-- CreateEnum
CREATE TYPE "CoachRole" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "BloatRisk" AS ENUM ('low', 'moderate', 'high');

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT,
    "sessionToken" TEXT NOT NULL,
    "sex" "Sex",
    "age" INTEGER,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "targetWeightKg" DOUBLE PRECISION,
    "workoutFrequency" TEXT,
    "goal" "Goal",
    "birthDate" TEXT,
    "bmr" INTEGER,
    "tdee" INTEGER,
    "dailyCalories" INTEGER,
    "proteinGrams" INTEGER,
    "carbGrams" INTEGER,
    "fatGrams" INTEGER,
    "focusAreas" TEXT[],
    "skinType" "SkinType",
    "skinConcern" "SkinConcern",
    "sleepBaseline" DOUBLE PRECISION,
    "sleepBand" TEXT,
    "hydrationBaselineLiters" DOUBLE PRECISION,
    "waterBand" TEXT,
    "faceShape" "FaceShape",
    "onboardingCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaceScan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "frontPhotoUrl" TEXT,
    "sidePhotoUrl" TEXT,
    "frontMeta" JSONB,
    "sideMeta" JSONB,
    "overallScore" DOUBLE PRECISION NOT NULL,
    "potentialScore" DOUBLE PRECISION NOT NULL,
    "jawlineScore" DOUBLE PRECISION NOT NULL,
    "skinScore" DOUBLE PRECISION NOT NULL,
    "symmetryScore" DOUBLE PRECISION NOT NULL,
    "eyesScore" DOUBLE PRECISION NOT NULL,
    "hairScore" DOUBLE PRECISION NOT NULL,
    "harmonyScore" DOUBLE PRECISION NOT NULL,
    "topBottleneckTitle" TEXT NOT NULL,
    "topBottleneckAdvice" TEXT NOT NULL,
    "bottleneckKey" TEXT NOT NULL,
    "faceShape" "FaceShape" NOT NULL,
    "metricNotes" JSONB NOT NULL,
    "source" TEXT,
    "scoringMode" TEXT NOT NULL DEFAULT 'deterministic',
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaceScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtocolItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "timeOfDay" "TimeOfDay" NOT NULL,
    "pillar" "ProtocolPillar" NOT NULL,
    "drillId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "custom" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProtocolItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtocolCompletion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "protocolItemId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProtocolCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrillSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "drillId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "protocolItemId" TEXT,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrillSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyDebloatLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "hydrationLiters" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hydrationTargetLiters" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "sodiumMg" INTEGER NOT NULL DEFAULT 0,
    "calories" INTEGER NOT NULL DEFAULT 0,
    "proteinGrams" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "debloatScore" INTEGER NOT NULL DEFAULT 0,
    "debloatStatus" TEXT NOT NULL DEFAULT 'Needs water',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyDebloatLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "calories" INTEGER NOT NULL,
    "proteinGrams" DOUBLE PRECISION NOT NULL,
    "carbGrams" DOUBLE PRECISION NOT NULL,
    "fatGrams" DOUBLE PRECISION NOT NULL,
    "sodiumMg" INTEGER NOT NULL,
    "bloatRisk" "BloatRisk" NOT NULL,
    "bloatScore" INTEGER NOT NULL,
    "bloatTip" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachMessage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "CoachRole" NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_email_key" ON "UserProfile"("email");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_sessionToken_key" ON "UserProfile"("sessionToken");

-- CreateIndex
CREATE INDEX "FaceScan_userId_scannedAt_idx" ON "FaceScan"("userId", "scannedAt");

-- CreateIndex
CREATE INDEX "ProtocolItem_userId_timeOfDay_pillar_idx" ON "ProtocolItem"("userId", "timeOfDay", "pillar");

-- CreateIndex
CREATE INDEX "ProtocolCompletion_userId_date_idx" ON "ProtocolCompletion"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ProtocolCompletion_protocolItemId_date_key" ON "ProtocolCompletion"("protocolItemId", "date");

-- CreateIndex
CREATE INDEX "DrillSession_userId_completedAt_idx" ON "DrillSession"("userId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyDebloatLog_userId_date_key" ON "DailyDebloatLog"("userId", "date");

-- CreateIndex
CREATE INDEX "MealLog_userId_date_idx" ON "MealLog"("userId", "date");

-- CreateIndex
CREATE INDEX "CoachMessage_userId_createdAt_idx" ON "CoachMessage"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "FaceScan" ADD CONSTRAINT "FaceScan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolItem" ADD CONSTRAINT "ProtocolItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolCompletion" ADD CONSTRAINT "ProtocolCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtocolCompletion" ADD CONSTRAINT "ProtocolCompletion_protocolItemId_fkey" FOREIGN KEY ("protocolItemId") REFERENCES "ProtocolItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrillSession" ADD CONSTRAINT "DrillSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyDebloatLog" ADD CONSTRAINT "DailyDebloatLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealLog" ADD CONSTRAINT "MealLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachMessage" ADD CONSTRAINT "CoachMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
