-- CreateEnum
CREATE TYPE "QuizReview" AS ENUM ('APPROVED', 'PENDING_REVIEW');

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN "review" "QuizReview" NOT NULL DEFAULT 'APPROVED';
