-- AlterEnum
ALTER TYPE "QuizReview" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN "reviewReason" TEXT;
