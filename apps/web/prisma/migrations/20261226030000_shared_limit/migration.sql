-- CreateTable
CREATE TABLE "shared_usage" (
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "shared_usage_pkey" PRIMARY KEY ("day","kind")
);
