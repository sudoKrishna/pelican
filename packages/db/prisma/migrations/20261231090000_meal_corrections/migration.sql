-- CreateTable
CREATE TABLE "MealCorrection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "descriptionKey" TEXT NOT NULL,
    "toFoodId" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MealCorrection_userId_idx" ON "MealCorrection"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MealCorrection_userId_descriptionKey_toFoodId_key" ON "MealCorrection"("userId", "descriptionKey", "toFoodId");

-- AddForeignKey
ALTER TABLE "MealCorrection" ADD CONSTRAINT "MealCorrection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
