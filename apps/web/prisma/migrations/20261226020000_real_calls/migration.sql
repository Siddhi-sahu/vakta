-- AlterTable
ALTER TABLE "call" ADD COLUMN     "attemptId" TEXT,
ADD COLUMN     "checkedAt" TIMESTAMP(3),
ADD COLUMN     "practiceOnly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "real" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "startedAt" TIMESTAMP(3);

-- Every plan saved before this was made for practice.
UPDATE "call" SET "practiceOnly" = true;

-- CreateIndex
CREATE UNIQUE INDEX "call_attemptId_key" ON "call"("attemptId");
