-- CreateEnum
CREATE TYPE "TokenPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- AlterTable: existing tokens are confirmation links (D-027).
ALTER TABLE "EmailToken" ADD COLUMN "purpose" "TokenPurpose" NOT NULL DEFAULT 'VERIFY_EMAIL';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
