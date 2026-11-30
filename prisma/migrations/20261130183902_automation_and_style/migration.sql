-- AlterTable
ALTER TABLE "public"."Assignment" ADD COLUMN     "auto" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "public"."VocabItem" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "lastUsedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."VocabSet" ADD COLUMN     "autoSync" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "public"."AutoRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "vocabSetId" TEXT NOT NULL,
    "classId" TEXT,
    "weekdays" INTEGER[],
    "wordCount" INTEGER NOT NULL DEFAULT 15,
    "types" TEXT[],
    "freshFirst" BOOLEAN NOT NULL DEFAULT true,
    "topic" TEXT,
    "dueDays" INTEGER NOT NULL DEFAULT 2,
    "timeLimitMin" INTEGER,
    "maxViolations" INTEGER NOT NULL DEFAULT 5,
    "lastRunAt" TIMESTAMP(3),
    "lastResult" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutoRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "public"."GradingSample" (
    "id" TEXT NOT NULL,
    "taskType" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "essay" TEXT NOT NULL,
    "tr" DOUBLE PRECISION NOT NULL,
    "cc" DOUBLE PRECISION NOT NULL,
    "lr" DOUBLE PRECISION NOT NULL,
    "gra" DOUBLE PRECISION NOT NULL,
    "overall" DOUBLE PRECISION NOT NULL,
    "feedback" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GradingSample_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."AutoRule" ADD CONSTRAINT "AutoRule_vocabSetId_fkey" FOREIGN KEY ("vocabSetId") REFERENCES "public"."VocabSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AutoRule" ADD CONSTRAINT "AutoRule_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
