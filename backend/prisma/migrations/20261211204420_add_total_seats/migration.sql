-- AlterTable
ALTER TABLE "Event" ADD COLUMN "totalSeats" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows from seatsAvailable
UPDATE "Event" SET "totalSeats" = "seatsAvailable";

-- Remove temporary default so totalSeats must be explicitly provided going forward
ALTER TABLE "Event" ALTER COLUMN "totalSeats" DROP DEFAULT;