-- CreateTable
CREATE TABLE "call" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL,
    "request" JSONB NOT NULL,
    "phone" TEXT NOT NULL,
    "phoneLast4" TEXT NOT NULL,
    "plan" JSONB NOT NULL,
    "report" JSONB,
    "lines" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "call_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "usage_pkey" PRIMARY KEY ("userId","day","kind")
);

-- CreateIndex
CREATE INDEX "call_userId_createdAt_idx" ON "call"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "call_createdAt_idx" ON "call"("createdAt");

-- AddForeignKey
ALTER TABLE "call" ADD CONSTRAINT "call_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage" ADD CONSTRAINT "usage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
