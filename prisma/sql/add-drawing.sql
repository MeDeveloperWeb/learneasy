-- Excalidraw drawing resources: new content type + scene JSON column.
-- Additive only; safe to run before deploying code that uses them.
ALTER TYPE "ContentType" ADD VALUE IF NOT EXISTS 'DRAWING';
ALTER TABLE "Resource" ADD COLUMN IF NOT EXISTS "drawingData" JSONB;
