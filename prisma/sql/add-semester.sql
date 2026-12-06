-- Add Semester model and link every Paper to it.
-- Existing papers are all Semester II, so they are backfilled to it
-- before Paper.semesterId becomes NOT NULL. Runs as one transaction.

BEGIN;

CREATE TABLE "Semester" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Semester_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Semester_number_key" ON "Semester"("number");

INSERT INTO "Semester" ("id", "number", "title")
VALUES (gen_random_uuid()::text, 2, 'Semester II');

ALTER TABLE "Paper" ADD COLUMN "semesterId" TEXT;

UPDATE "Paper"
SET "semesterId" = (SELECT "id" FROM "Semester" WHERE "number" = 2)
WHERE "semesterId" IS NULL;

ALTER TABLE "Paper" ALTER COLUMN "semesterId" SET NOT NULL;

CREATE INDEX "Paper_semesterId_idx" ON "Paper"("semesterId");

ALTER TABLE "Paper"
    ADD CONSTRAINT "Paper_semesterId_fkey"
    FOREIGN KEY ("semesterId") REFERENCES "Semester"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
